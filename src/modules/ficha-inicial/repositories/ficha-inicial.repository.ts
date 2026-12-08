import { obtenerFichaInicial } from "./lectura-ficha.repository";
import { Injectable } from "@nestjs/common";
import { PAGINAS_FICHA } from "../ficha-inicial.constants";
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
import { NinoEntity } from "../../ninos/entities/nino.entity";
import { aplicarDatosEstructurados } from "./datos-estructurados.repository";

// Los conflictos detectados después de una escritura deben revertir la página completa.
class ConflictoPagina extends Error {
  constructor(
    readonly estado:
      | "HIJO_NO_ENCONTRADO"
      | "HIJO_OTRO_EXPEDIENTE"
      | "CONFLICTO_VERSION_HIJO"
      | "CUI_DUPLICADO",
  ) {
    super(estado);
  }
}

@Injectable()
export class FichaInicialRepository {
  constructor(
    @InjectRepository(FichaInicialEntity)
    private readonly fichas: Repository<FichaInicialEntity>,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
  ) {}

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

  async listar(filtro: ListarFichasDto) {
    const query = this.fichas
      .createQueryBuilder("ficha")
      .where("ficha.tipo = :tipo", { tipo: "INICIAL" })
      .orderBy("ficha.id", "ASC")
      .take(filtro.limite + 1);
    if (filtro.cursor)
      query.andWhere("ficha.id > :cursor", {
        cursor: filtro.cursor,
      });
    if (filtro.estado)
      query.andWhere("ficha.estado = :estado", { estado: filtro.estado });
    return query.getMany();
  }

  obtener(id: string) {
    return obtenerFichaInicial(this.dataSource, id);
  }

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
      const pagina = Object.entries(PAGINAS_FICHA).find(([, secciones]) =>
        (secciones as readonly string[]).includes(seccion),
      )?.[0];
      if (!pagina)
        throw new Error("Sección no reconocida en la ficha inicial.");
      const narrativas = await aplicarDatosEstructurados(
        manager,
        ficha,
        pagina,
        { [seccion]: contenido },
      );
      for (const [nombre, narrativa] of Object.entries(narrativas))
        await manager.query(
          `INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
         VALUES ($1::bigint,$2,$3::jsonb)
         ON CONFLICT (ficha_atencion_id,seccion) DO UPDATE SET contenido=ficha_atencion_seccion.contenido || EXCLUDED.contenido`,
          [id, nombre, JSON.stringify(narrativa)],
        );
      await fichas.update({ id }, { actualizadoEn: new Date() });
      return {
        estado: "ACTUALIZADA" as const,
        ficha: await fichas.findOneByOrFail({ id }),
      };
    });
  }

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
        const ninos = manager.getRepository(NinoEntity);
        const hijosGuardados: NinoEntity[] = [];
        for (const entrada of hijos) {
          if (entrada.id) {
            const nino = await ninos.findOne({
              where: { id: entrada.id },
              lock: { mode: "pessimistic_write" },
            });
            if (!nino) throw new ConflictoPagina("HIJO_NO_ENCONTRADO");
            if (nino.expedienteId !== ficha.expedienteId)
              throw new ConflictoPagina("HIJO_OTRO_EXPEDIENTE");
            if (nino.version !== entrada.version)
              throw new ConflictoPagina("CONFLICTO_VERSION_HIJO");
            if (entrada.cui && entrada.cui !== nino.cui) {
              const duplicado = await ninos.findOne({
                where: { cui: entrada.cui },
              });
              if (duplicado) throw new ConflictoPagina("CUI_DUPLICADO");
            }
            Object.assign(nino, {
              ...(entrada.nombre !== undefined && {
                nombre: entrada.nombre.trim(),
              }),
              ...(entrada.cui !== undefined && { cui: entrada.cui.trim() }),
              ...(entrada.fechaNacimiento !== undefined && {
                fechaNacimiento: entrada.fechaNacimiento,
              }),
              ...(entrada.reconocido !== undefined && {
                reconocido: entrada.reconocido,
              }),
              ...(entrada.genero !== undefined && { genero: entrada.genero }),
            });
            hijosGuardados.push(await ninos.save(nino));
            continue;
          }
          if (entrada.cui) {
            const duplicado = await ninos.findOne({
              where: { cui: entrada.cui },
            });
            if (duplicado) throw new ConflictoPagina("CUI_DUPLICADO");
          }
          hijosGuardados.push(
            await ninos.save(
              ninos.create({
                expedienteId: ficha.expedienteId,
                nombre: entrada.nombre!.trim(),
                cui: entrada.cui?.trim() ?? null,
                fechaNacimiento: entrada.fechaNacimiento ?? null,
                reconocido: entrada.reconocido ?? null,
                genero: entrada.genero ?? null,
              }),
            ),
          );
        }

        for (const [seccion, contenido] of Object.entries(
          seccionesSinDuplicados,
        )) {
          await manager.query(
            `INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
           VALUES ($1::bigint,$2,$3::jsonb)
           ON CONFLICT (ficha_atencion_id,seccion) DO UPDATE SET contenido=ficha_atencion_seccion.contenido || EXCLUDED.contenido`,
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
        if (error instanceof ConflictoPagina) {
          switch (error.estado) {
            case "HIJO_NO_ENCONTRADO":
              return { estado: "HIJO_NO_ENCONTRADO" as const };
            case "HIJO_OTRO_EXPEDIENTE":
              return { estado: "HIJO_OTRO_EXPEDIENTE" as const };
            case "CONFLICTO_VERSION_HIJO":
              return { estado: "CONFLICTO_VERSION_HIJO" as const };
            case "CUI_DUPLICADO":
              return { estado: "CUI_DUPLICADO" as const };
          }
        }
        if (error instanceof QueryFailedError) {
          const codigo = (error.driverError as { code?: string }).code;
          if (codigo === "23505") return { estado: "CUI_DUPLICADO" as const };
          if (codigo === "23503" || codigo === "23514")
            return { estado: "RELACION_INCOMPATIBLE" as const };
        }
        throw error;
      });
  }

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
      ficha.estado = "CONFIRMADA";
      ficha.confirmadaEn = new Date();
      await repository.save(ficha);
      return {
        estado: "CONFIRMADA" as const,
        ficha: await repository.findOneByOrFail({ id }),
      };
    });
  }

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
        // La migración 046 elimina el borrador durante la transición; ya no
        // existe una fila que pueda consultarse después del guardado.
        ficha,
      };
    });
  }
}
