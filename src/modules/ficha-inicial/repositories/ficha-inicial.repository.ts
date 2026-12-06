import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import {
  DataSource,
  EntityManager,
  QueryFailedError,
  Repository,
} from "typeorm";

import { GuardarHijoPaginaDto } from "../dto/actualizar-pagina.dto";
import { ListarFichasDto } from "../dto/listar-fichas.dto";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { PAGINAS_FICHA } from "../ficha-inicial.constants";
import { NinoEntity } from "../../ninos/entities/nino.entity";
import {
  crearFotoDemografica,
  obtenerCamposReporteriaIncompletos,
} from "./ficha-inicial-confirmacion.queries";
import { aplicarDatosEstructurados } from "./ficha-inicial-estructura.queries";
import { guardarHijosPagina } from "./ficha-inicial-hijos.queries";
import {
  listarFichasIniciales,
  obtenerFichaInicial,
} from "./ficha-inicial-lectura.queries";

/** Orquesta la persistencia transaccional de las fichas iniciales. */
@Injectable()
export class FichaInicialRepository {
  constructor(
    @InjectRepository(FichaInicialEntity)
    private readonly fichas: Repository<FichaInicialEntity>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

  /** Configura actor y motivo dentro de la conexión transaccional vigente. */
  private async auditoria(manager: EntityManager, motivo: string) {
    const username = this.config.get<string>(
      "AUDIT_ACTOR_USERNAME",
      "actor_pruebas_persona1",
    );
    const rows = await manager.query<Array<{ id: string }>>(
      `SELECT id_usuario::text AS id FROM new_horizons.usuario WHERE nombre_usuario=$1`,
      [username],
    );
    if (!rows[0])
      throw new Error("No existe el actor técnico de auditoría configurado.");
    await manager.query("SELECT set_config('new_horizons.actor_id',$1,true)", [
      rows[0].id,
    ]);
    await manager.query("SELECT set_config('new_horizons.motivo',$1,true)", [
      motivo,
    ]);
  }

  /** Lista exclusivamente fichas iniciales con paginación por cursor. */
  async listar(filtro: ListarFichasDto) {
    return listarFichasIniciales(this.fichas, filtro);
  }

  /** Recupera la ficha con sus secciones e hijos en la representación vigente. */
  async obtener(id: string) {
    return obtenerFichaInicial(this.fichas, this.dataSource, id);
  }

  /** Actualiza una sección y sus campos normalizados como una sola operación. */
  async guardarSeccion(
    id: string,
    seccion: string,
    contenido: Record<string, unknown>,
    version: number,
    motivo: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await this.auditoria(manager, motivo);
      const fichas = manager.getRepository(FichaInicialEntity);
      const ficha = await fichas.findOne({
        where: { id, tipo: "INICIAL" },
        lock: { mode: "pessimistic_write" },
      });
      if (!ficha) return { estado: "NO_ENCONTRADA" as const };
      if (ficha.estado !== "BORRADOR") return { estado: "CONFIRMADA" as const };
      if (ficha.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      const pagina =
        Object.entries(PAGINAS_FICHA).find(([, secciones]) =>
          (secciones as readonly string[]).includes(seccion),
        )?.[0] ?? "";
      const contenidoEstructurado = await aplicarDatosEstructurados(
        manager,
        ficha,
        pagina,
        { [seccion]: contenido },
      );
      await manager.query(
        `INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
         VALUES ($1::bigint,$2,$3::jsonb)
         ON CONFLICT (ficha_atencion_id,seccion) DO UPDATE SET contenido=EXCLUDED.contenido`,
        [id, seccion, JSON.stringify(contenidoEstructurado[seccion])],
      );
      await fichas.update({ id }, { actualizadoEn: new Date() });
      return {
        estado: "ACTUALIZADA" as const,
        ficha: await fichas.findOneByOrFail({ id }),
      };
    });
  }

  /** Conserva cabecera, secciones e hijos dentro de una sola transacción. */
  async guardarPagina(
    id: string,
    pagina: string,
    secciones: Record<string, Record<string, unknown>>,
    hijos: GuardarHijoPaginaDto[],
    version: number,
    motivo: string,
  ) {
    return this.dataSource
      .transaction(async (manager) => {
        await this.auditoria(manager, motivo);
        const fichas = manager.getRepository(FichaInicialEntity);
        const ficha = await fichas.findOne({
          where: { id, tipo: "INICIAL" },
          lock: { mode: "pessimistic_write" },
        });
        if (!ficha) return { estado: "NO_ENCONTRADA" as const };
        if (ficha.estado !== "BORRADOR")
          return { estado: "CONFIRMADA" as const };
        if (ficha.version !== version)
          return { estado: "CONFLICTO_VERSION" as const };

        const seccionesSinDuplicados = await aplicarDatosEstructurados(
          manager,
          ficha,
          pagina,
          secciones,
        );
        const resultadoHijos = await guardarHijosPagina(manager, ficha, hijos);
        if ("estado" in resultadoHijos) return resultadoHijos;
        const hijosGuardados = resultadoHijos.hijos;
        const ninos = manager.getRepository(NinoEntity);

        for (const [seccion, contenido] of Object.entries(
          seccionesSinDuplicados,
        )) {
          await manager.query(
            `INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
             VALUES ($1::bigint,$2,$3::jsonb)
             ON CONFLICT (ficha_atencion_id,seccion) DO UPDATE SET contenido=EXCLUDED.contenido`,
            [id, seccion, JSON.stringify(contenido)],
          );
        }
        await fichas.update({ id }, { actualizadoEn: new Date() });
        const hijosActualizados = await Promise.all(
          hijosGuardados.map((nino) => ninos.findOneByOrFail({ id: nino.id })),
        );
        return {
          estado: "ACTUALIZADA" as const,
          ficha: await fichas.findOneByOrFail({ id }),
          hijos: hijosActualizados.map((nino) => ({
            id: nino.id,
            nombre: nino.nombre,
            fechaNacimiento: nino.fechaNacimiento,
            reconocido: nino.reconocido,
            genero: nino.genero,
            activo: nino.activo,
            version: nino.version,
          })),
        };
      })
      .catch((error: unknown) => {
        if (error instanceof QueryFailedError) {
          const codigo = (error.driverError as { code?: string }).code;
          if (codigo === "23505") return { estado: "CUI_DUPLICADO" as const };
          if (codigo === "23503" || codigo === "23514")
            return { estado: "RELACION_INCOMPATIBLE" as const };
        }
        throw error;
      });
  }

  /** Confirma una ficha sólo después de validar completitud y reportería. */
  async confirmar(
    id: string,
    version: number,
    motivo: string,
    seccionesRequeridas: readonly string[],
  ) {
    return this.dataSource.transaction(async (manager) => {
      await this.auditoria(manager, motivo);
      const repository = manager.getRepository(FichaInicialEntity);
      const ficha = await repository.findOne({
        where: { id, tipo: "INICIAL" },
        lock: { mode: "pessimistic_write" },
      });
      if (!ficha) return { estado: "NO_ENCONTRADA" as const };
      if (ficha.estado !== "BORRADOR")
        return { estado: "YA_CONFIRMADA" as const };
      if (ficha.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      const rows = await manager.query<Array<{ seccion: string }>>(
        `SELECT seccion FROM new_horizons.ficha_atencion_seccion
         WHERE ficha_atencion_id=$1::bigint`,
        [id],
      );
      const presentes = new Set(rows.map((row) => row.seccion));
      const faltantes = seccionesRequeridas.filter(
        (seccion) => !presentes.has(seccion),
      );
      if (faltantes.length) return { estado: "INCOMPLETA" as const, faltantes };
      const campos = await obtenerCamposReporteriaIncompletos(manager, id);
      if (campos.length)
        return { estado: "DATOS_REPORTERIA_INCOMPLETOS" as const, campos };
      await crearFotoDemografica(manager, id);
      ficha.estado = "CONFIRMADA";
      ficha.confirmadaEn = new Date();
      await repository.save(ficha);
      return {
        estado: "CONFIRMADA" as const,
        ficha: await repository.findOneByOrFail({ id }),
      };
    });
  }

  /** Descarta lógicamente un borrador conservando auditoría y versión. */
  async descartar(id: string, version: number, motivo: string) {
    return this.dataSource.transaction(async (manager) => {
      await this.auditoria(manager, motivo);
      const repository = manager.getRepository(FichaInicialEntity);
      const ficha = await repository.findOne({
        where: { id, tipo: "INICIAL" },
        lock: { mode: "pessimistic_write" },
      });
      if (!ficha) return { estado: "NO_ENCONTRADA" as const };
      if (ficha.estado !== "BORRADOR")
        return { estado: "NO_ES_BORRADOR" as const };
      if (ficha.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      ficha.estado = "DESCARTADA";
      await repository.save(ficha);
      return {
        estado: "DESCARTADA" as const,
        ficha: await repository.findOneByOrFail({ id }),
      };
    });
  }
}
