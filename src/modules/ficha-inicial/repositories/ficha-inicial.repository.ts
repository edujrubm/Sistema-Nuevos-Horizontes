import { obtenerFichaInicial } from "./lectura-ficha.repository";
import { PAGINAS_FICHA } from "../ficha-inicial.constants";
import { ConflictException, ForbiddenException, Injectable } from "@nestjs/common";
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
import { FotoIdentificacionFicha } from "../entities/identificacion-ficha.entity";
import { BeneficiariaEntity } from "../../beneficiarias/entities/beneficiaria.entity";
import { ErrorPublicoException } from "../../../common/errors/error-publico.exception";
import { ExpedienteEntity } from "../../beneficiarias/entities/expediente.entity";
import { NinoEntity } from "../../ninos/entities/nino.entity";
import { CASO_REFERIDO_Y_ASIGNADO_SQL, ROLES_VIGENTES_CASO_SQL } from "../../../common/database/autorizacion-caso-referido";
import { establecerActorAutenticado } from "../../../common/database/actor-autenticado";
import { ErrorApi } from "../../../common/errors/error-api";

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
  ) {}

  private consultarInicialesActivas() {
    return this.fichas.createQueryBuilder("ficha")
      .innerJoin(ExpedienteEntity, "expediente", "expediente.id_expediente=ficha.expediente_id AND expediente.activo")
      .where("ficha.tipo='INICIAL'");
  }

  async listar(filtro: ListarFichasDto, actorId: string) {
    const confirmadas = filtro.estado === "CONFIRMADA";
    const query = this.consultarInicialesActivas()
      .andWhere(
        confirmadas
          ? "ficha.estado='CONFIRMADA' AND ficha.firmado_por_usuario_id=:actorId"
          : "ficha.estado='BORRADOR' AND ficha.creado_por_usuario_id=:actorId",
        { actorId },
      )
      .orderBy("ficha.id_ficha_atencion", "ASC")
      .limit(filtro.limite + 1);
    if (filtro.cursor) {
      query.andWhere("ficha.id_ficha_atencion > :cursor", { cursor: filtro.cursor });
    }
    query.innerJoin(BeneficiariaEntity, "beneficiaria", "beneficiaria.id_beneficiaria=expediente.beneficiaria_id");
    if (confirmadas) {
      // La identificación de una ficha firmada corresponde a la atención que se confirmó.
      query.leftJoin(
        FotoIdentificacionFicha.options.name,
        "foto",
        "foto.ficha_atencion_id=ficha.id_ficha_atencion",
      )
        .addSelect("COALESCE(NULLIF(BTRIM(foto.nombre_atencion), ''), beneficiaria.nombre)", "nombre_beneficiaria")
        .addSelect("foto.tipo_documento_atencion", "tipo_documento")
        .addSelect("foto.documento_identificacion_atencion", "numero_documento");
    } else {
      query.addSelect("beneficiaria.nombre", "nombre_beneficiaria");
    }
    const { entities, raw } = await query
      .addSelect("ficha.id_ficha_atencion::text", "id_listado")
      .getRawAndEntities<{
        id_listado: string;
        nombre_beneficiaria: string;
        tipo_documento?: string | null;
        numero_documento?: string | null;
      }>();
    const identificaciones = new Map(raw.map((fila) => [fila.id_listado, fila]));
    return entities.map((ficha) => {
      const identificacion = identificaciones.get(ficha.id);
      if (!confirmadas) return { ...ficha, nombreBeneficiaria: identificacion?.nombre_beneficiaria };
      const tipo = identificacion?.tipo_documento;
      const numero = identificacion?.numero_documento?.trim();
      const documentoIdentificacion =
        (tipo === "DPI_CUI" || tipo === "PASAPORTE" || tipo === "OTRO") && numero
          ? { tipo, numero }
          : null;
      return { ...ficha, nombreBeneficiaria: identificacion?.nombre_beneficiaria, documentoIdentificacion };
    });
  }

  private consultarInicialesPropias(actorId: string) {
    // En una ficha confirmada, la firma identifica a quien realizó la confirmación.
    return this.consultarInicialesActivas().andWhere(
      `((ficha.estado='BORRADOR' AND ficha.creado_por_usuario_id=:actorId)
        OR (ficha.estado='CONFIRMADA' AND ficha.firmado_por_usuario_id=:actorId))`,
      { actorId },
    );
  }

  async obtener(id: string, actorId: string) {
    const ficha = await this.consultarInicialesPropias(actorId)
      .andWhere("ficha.id_ficha_atencion=:id", { id })
      .getOne();
    if (!ficha) return null;
    return obtenerFichaInicial(this.dataSource, id);
  }

  buscarResumenPorBeneficiaria(beneficiariaId: string, actorId: string) {
    return this.consultarInicialesPropias(actorId)
      .andWhere("expediente.beneficiaria_id=:beneficiariaId", { beneficiariaId })
      .select(["ficha.id", "ficha.estado", "ficha.correlativo", "ficha.fecha", "ficha.lugar"])
      .orderBy("(ficha.estado='BORRADOR')", "DESC")
      .addOrderBy("ficha.id_ficha_atencion", "DESC")
      .limit(1)
      .getOne();
  }

  /** Solo proyecta narrativas de la ficha confirmada del expediente autorizado. */
  async consultarNarrativas(beneficiariaId: string, actorId: string) {
    const [resultado] = await this.dataSource.query<Array<{
      secciones: Array<{ seccion: string; contenido: Record<string, unknown> }>;
    }>>(
      `WITH roles AS (${ROLES_VIGENTES_CASO_SQL.replaceAll(":actorId", "$2::bigint")})
       SELECT coalesce((
         SELECT jsonb_agg(jsonb_build_object('seccion',s.seccion,'contenido',s.contenido) ORDER BY s.seccion)
         FROM new_horizons.ficha_atencion_seccion s
         WHERE s.ficha_atencion_id=f.id_ficha_atencion
           AND s.seccion IN ('motivo-consulta','entrevista-inicial','analisis-riesgo','plan-seguridad','observaciones')
       ),'[]'::jsonb) AS secciones
       FROM new_horizons.ficha_atencion f
       JOIN new_horizons.expediente expediente ON expediente.id_expediente=f.expediente_id
       WHERE expediente.beneficiaria_id=$1::bigint AND f.tipo='INICIAL' AND f.estado='CONFIRMADA'
         AND EXISTS (
           SELECT 1 FROM roles
           JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=roles.rol_id
           JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
           JOIN new_horizons.recursos rec ON rec.id_recursos=rp.id_recursos
           WHERE p.tipo_permisos='consultar'
             AND (rec.tipo_recursos='expediente_completo' OR (
               expediente.activo AND rec.tipo_recursos='perfil_compartido'
               AND ${CASO_REFERIDO_Y_ASIGNADO_SQL}
             ))
         )`,
      [beneficiariaId, actorId],
    );
    return resultado?.secciones ?? null;
  }

  async guardarSeccion(
    id: string,
    seccion: string,
    contenido: Record<string, unknown>,
    version: number,
    motivo: string,
    actorId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await establecerActorAutenticado(manager, actorId, motivo);
      const fichas = manager.getRepository(FichaInicialEntity);
      const ficha = await fichas.findOne({
        where: { id, tipo: "INICIAL" },
        lock: { mode: "pessimistic_write" },
      });
      if (!ficha) return { estado: "NO_ENCONTRADA" as const };
      await this.comprobarAutorYExpediente(manager, ficha, actorId);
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
        ficha: await fichas.findOneByOrFail({ id, tipo: "INICIAL" }),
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
    actorId: string,
  ) {
    return this.dataSource
      .transaction(async (manager) => {
        await establecerActorAutenticado(manager, actorId, motivo);
        const fichas = manager.getRepository(FichaInicialEntity);
        const ficha = await fichas.findOne({
          where: { id, tipo: "INICIAL" },
          lock: { mode: "pessimistic_write" },
        });
        if (!ficha) return { estado: "NO_ENCONTRADA" as const };
        await this.comprobarAutorYExpediente(manager, ficha, actorId);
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
          ficha: await fichas.findOneByOrFail({ id, tipo: "INICIAL" }),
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

  /** Comprueba la autoría y mantiene estable el estado del expediente durante la escritura. */
  private async comprobarAutorYExpediente(
    manager: EntityManager,
    ficha: FichaInicialEntity,
    actorId: string,
  ): Promise<void> {
    if (ficha.creadoPorUsuarioId !== actorId) {
      throw new ForbiddenException("Solo la persona creadora puede modificar este borrador.");
    }
    const expediente = await manager.getRepository(ExpedienteEntity).findOne({
      where: { id: ficha.expedienteId },
      lock: { mode: "pessimistic_write" },
    });
    if (!expediente?.activo) {
      throw new ConflictException({
        code: "STATE_CONFLICT",
        message: "El expediente no está activo.",
      });
    }
  }

  async confirmar(
    id: string,
    version: number,
    motivo: string,
    seccionesRequeridas: readonly string[],
    actorId: string,
  ) {
    return this.dataSource.transaction(async (manager) => {
      await establecerActorAutenticado(manager, actorId, motivo);
      const repository = manager.getRepository(FichaInicialEntity);
      const ficha = await repository.findOne({
        where: { id, tipo: "INICIAL" },
        lock: { mode: "pessimistic_write" },
      });
      if (!ficha) return { estado: "NO_ENCONTRADA" as const };
      await this.comprobarAutorYExpediente(manager, ficha, actorId);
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
      if (seccionesRequeridas.includes("salud")) {
        const [salud] = await manager.query<Array<{
          enGestacion: boolean | null; enfermedadPermanente: boolean | null; tiposDiscapacidad: boolean;
        }>>(
          `SELECT (f.en_gestacion OR f.en_lactancia) AS "enGestacion",
                  b.enfermedad_permanente AS "enfermedadPermanente",
                  (f.sin_discapacidad IS TRUE OR EXISTS (
                    SELECT 1 FROM new_horizons.foto_discapacidad d
                    JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.id=d.foto_demografica_id
                    WHERE foto.ficha_atencion_id=f.id_ficha_atencion AND d.activo
                  )) AS "tiposDiscapacidad"
             FROM new_horizons.ficha_atencion f JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
             JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
            WHERE f.id_ficha_atencion=$1`,
          [id],
        );
        const faltanRespuestas = [
          ...(salud.enGestacion === null ? ["enGestacion"] : []),
          ...(salud.enfermedadPermanente === null ? ["enfermedadPermanente"] : []),
          ...(!salud.tiposDiscapacidad ? ["tiposDiscapacidad"] : []),
        ];
        if (faltanRespuestas.length)
          throw new ErrorPublicoException(400, "SOLICITUD_INCOMPLETA", "Completa las respuestas de Salud.",
            faltanRespuestas.map((campo) => ({ campo: `salud.${campo}`, mensaje: "Este campo es obligatorio." })),
          );
      }
      const [demografia] = await manager.query<Array<{ alfabetismo: boolean | null }>>(
        `WITH actualizada AS (
         UPDATE new_horizons.ficha_atencion_foto_demografica foto SET
           nombre_atencion=coalesce(b.nombre,foto.nombre_atencion),
           fecha_nacimiento=coalesce(b.fecha_nac,foto.fecha_nacimiento),
           estado_civil_id=coalesce(b.estado_civil_id,foto.estado_civil_id),
           nivel_estudio_id=coalesce(b.nivel_estudio_id,foto.nivel_estudio_id),
           alfabetismo=coalesce(b.alfabetismo,foto.alfabetismo),
           ocupacion_id=coalesce(b.ocupacion_id,foto.ocupacion_id),
           pais_origen_id=CASE WHEN num_nonnulls(b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id)=0 THEN foto.pais_origen_id
             WHEN b.departamento_origen_id IS NULL AND b.municipio_origen_id IS NULL THEN b.pais_origen_id END,
           departamento_origen_id=CASE WHEN b.municipio_origen_id IS NULL THEN b.departamento_origen_id END,
           municipio_origen_id=b.municipio_origen_id,
           pais_residencia_id=CASE WHEN r.id_residencia IS NULL THEN foto.pais_residencia_id
             WHEN r.departamento_residencia_id IS NULL AND r.municipio_residencia_id IS NULL THEN r.pais_residencia_id END,
           departamento_residencia_id=CASE WHEN r.id_residencia IS NULL THEN foto.departamento_residencia_id
             WHEN r.municipio_residencia_id IS NULL THEN r.departamento_residencia_id END,
           municipio_residencia_id=CASE WHEN r.id_residencia IS NULL THEN foto.municipio_residencia_id ELSE r.municipio_residencia_id END
         FROM new_horizons.expediente e
         JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
         LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
         WHERE foto.ficha_atencion_id=$1::bigint AND e.id_expediente=$2::bigint
         RETURNING foto.alfabetismo
        ) SELECT alfabetismo FROM actualizada`,
        [id, ficha.expedienteId],
      );
      if (demografia?.alfabetismo === null) {
        throw new ErrorPublicoException(
          400, "SOLICITUD_INCOMPLETA", "Falta una respuesta en Datos y salud.",
          [{
            campo: "datos-generales.alfabetismo",
            mensaje: "Responde «¿Sabe leer y escribir?» y guarda el paso 3, Datos y salud.",
          }],
        );
      }
      ficha.estado = "CONFIRMADA";
      ficha.confirmadaEn = new Date();
      await repository.save(ficha);
      return {
        estado: "CONFIRMADA" as const,
        ficha: await repository.findOneByOrFail({ id, tipo: "INICIAL" }),
      };
    }).catch((error: unknown) => {
      if (error instanceof QueryFailedError && error.driverError?.code === "23514") {
        // El trigger no proporciona un nombre de restricción. Identificar su función
        // y sus dos mensajes conocidos evita publicar detalles de otros CHECK.
        const causa = error.driverError;
        if (causa.where?.includes("PL/pgSQL function new_horizons.validar_geografia_ficha_confirmada()")) {
          if (causa.message === "El origen en Quetzaltenango requiere municipio al confirmar") {
            throw new ErrorApi("ESTADO_NO_PERMITIDO", [{
              campo: "identificacion.municipioOrigenId",
              mensaje: "Falta el municipio de origen en Quetzaltenango. Revisa Identificación.",
            }]);
          }
          if (causa.message === "La residencia en Guatemala requiere municipio al confirmar") {
            throw new ErrorApi("ESTADO_NO_PERMITIDO", [{
              campo: "residencia.municipioResidenciaId",
              mensaje: "Falta el municipio de residencia en Guatemala. Revisa Residencia y contacto.",
            }]);
          }
        }
        throw new ConflictException({
          code: "STATE_CONFLICT",
          message: "La ficha no cumple los requisitos de confirmación.",
        });
      }
      throw error;
    });
  }

  async descartar(id: string, version: number, motivo: string, actorId: string) {
    return this.dataSource.transaction(async (manager) => {
      await establecerActorAutenticado(manager, actorId, motivo);
      const repository = manager.getRepository(FichaInicialEntity);
      const ficha = await repository.findOne({
        where: { id, tipo: "INICIAL" },
        lock: { mode: "pessimistic_write" },
      });
      if (!ficha) return { estado: "NO_ENCONTRADA" as const };
      await this.comprobarAutorYExpediente(manager, ficha, actorId);
      if (ficha.estado !== "BORRADOR")
        return { estado: "NO_ES_BORRADOR" as const };
      if (ficha.version !== version)
        return { estado: "CONFLICTO_VERSION" as const };
      await repository.update({ id, tipo: "INICIAL" }, { estado: "DESCARTADA" });
      return {
        estado: "DESCARTADA" as const,
        // La transición elimina el borrador conforme a D-16.
        ficha: { id, estado: "DESCARTADA" as const },
      };
    });
  }
}
