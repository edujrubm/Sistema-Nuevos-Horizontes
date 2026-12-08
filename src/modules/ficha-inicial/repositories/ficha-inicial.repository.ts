import { guardarSeccionesCatalogadas, leerSeccionesCatalogadas } from "./secciones-catalogadas";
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
import { FichaSeccionEntity } from "../entities/ficha-seccion.entity";
import { ExpedienteEntity } from "../../beneficiarias/entities/expediente.entity";
import { NinoEntity } from "../../ninos/entities/nino.entity";
import { CASO_REFERIDO_Y_ASIGNADO_SQL, ROLES_VIGENTES_CASO_SQL } from "../../../common/database/autorizacion-caso-referido";
import { establecerActorAutenticado } from "../../../common/database/actor-autenticado";

type RechazoPagina =
  | "HIJO_NO_ENCONTRADO"
  | "HIJO_OTRO_EXPEDIENTE"
  | "CONFLICTO_VERSION_HIJO"
  | "CUI_DUPLICADO";

class GuardadoPaginaRechazado extends Error {
  constructor(readonly estado: RechazoPagina) {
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

  private consultarBorradoresPropios(actorId: string) {
    return this.fichas.createQueryBuilder("ficha")
      .innerJoin(ExpedienteEntity, "expediente", "expediente.id_expediente=ficha.expediente_id AND expediente.activo")
      .where("ficha.tipo='INICIAL' AND ficha.estado='BORRADOR'")
      .andWhere("ficha.creado_por_usuario_id=:actorId", { actorId });
  }

  async listar(filtro: ListarFichasDto, actorId: string) {
    const query = this.consultarBorradoresPropios(actorId)
      .orderBy("ficha.id_ficha_atencion", "ASC")
      .limit(filtro.limite + 1);
    if (filtro.cursor) {
      query.andWhere("ficha.id_ficha_atencion > :cursor", { cursor: filtro.cursor });
    }
    return query.getMany();
  }

  async obtener(id: string, actorId: string) {
    const ficha = await this.consultarBorradoresPropios(actorId)
      .andWhere("ficha.id_ficha_atencion=:id", { id })
      .getOne();
    if (!ficha) return null;
    const seccionesGuardadas = await this.dataSource
      .getRepository(FichaSeccionEntity)
      .find({ where: { fichaInicialId: id }, order: { seccion: "ASC" } });
    const [datos] = await this.dataSource.query<Array<Record<string, unknown>>>(
      `SELECT b.nombre AS "nombreCompleto", d.numero AS cui,
              b.fecha_nac::text AS "fechaNacimiento",
              foto.nacionalidad_pais_id::text AS "nacionalidadPaisId",
              foto.nacionalidad_declarada AS "nacionalidadDeclarada",
              b.sexo_declarado AS "sexoDeclarado",
              d.pais_emisor_id::text AS "paisEmisionId",
              b.pais_origen_id::text AS "paisOrigenId",
              b.departamento_origen_id::text AS "departamentoOrigenId",
              b.municipio_origen_id::text AS "municipioOrigenId",
              b.ocupacion_id::text AS "ocupacionId",
              b.estado_civil_id::text AS "estadoCivilId",
              b.nivel_estudio_id::text AS "nivelEstudioId",
              b.estudia_actualmente AS "estudiaActualmente",
              b.alfabetismo,
              b.enfermedad_permanente AS "enfermedadPermanente",
              b.nombre_enfermedad AS "nombreEnfermedad",
              b.tipo_tratamiento AS "tipoTratamiento",
              b.otros_padecimientos AS "otrosPadecimientos",
              r.pais_residencia_id::text AS "paisResidenciaId",
              r.departamento_residencia_id::text AS "departamentoResidenciaId",
              r.municipio_residencia_id::text AS "municipioResidenciaId",
              r.direccion_actual AS "direccionActual",
              r.num_celular AS "telefonoCelular",
              r.direccion_alternativa AS "direccionAlternativa",
              r.persona_enlace AS "personaEnlace",
              r.relacion_persona_enlace AS "relacionPersonaEnlace",
              CASE WHEN r.urbano IS TRUE THEN 'URBANA'
                   WHEN r.urbano IS FALSE THEN 'RURAL' END AS "areaResidencial",
              lo.nombre AS "lugarTrabajoOEstudio",
              lo.direccion AS "direccionTrabajoOEstudio",
              lo.telefono AS "telefonoTrabajoOEstudio",
              lo.persona_contacto AS "personaContactoTrabajoOEstudio",
              lo.cargo_persona_contacto AS "cargoPersonaContacto"
       FROM new_horizons.expediente e
       JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
       LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=$2::bigint
       LEFT JOIN LATERAL (
         SELECT numero, pais_emisor_id FROM new_horizons.documento_identificacion_beneficiaria
         WHERE beneficiaria_id=b.id_beneficiaria AND tipo_documento='DPI_CUI'
         ORDER BY id LIMIT 1
       ) d ON TRUE
       LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
       LEFT JOIN new_horizons.lugar_ocupacion lo ON lo.lugar_ocupacion_id=b.lugar_ocupacion_id
       WHERE e.id_expediente=$1::bigint`,
      [ficha.expedienteId, id],
    );
    const hijos = await this.dataSource.getRepository(NinoEntity).find({
      where: { expedienteId: ficha.expedienteId, activo: true },
      order: { id: "ASC" },
    });

    const sinNulos = (entrada: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(entrada).filter(
          ([, valor]) => valor !== null && valor !== undefined,
        ),
      );
    const contenidos = new Map(
      seccionesGuardadas.map((seccion) => [seccion.seccion, seccion.contenido]),
    );
    const mezclar = (
      seccion: string,
      estructurados: Record<string, unknown>,
    ) => ({
      ...(contenidos.get(seccion) ?? {}),
      ...sinNulos(estructurados),
    });
    if (datos) {
      contenidos.set(
        "identificacion",
        mezclar("identificacion", {
          nombreCompleto: datos.nombreCompleto,
          cui: datos.cui,
          fechaNacimiento: datos.fechaNacimiento,
          nacionalidadPaisId: datos.nacionalidadPaisId,
          nacionalidadDeclarada: datos.nacionalidadDeclarada,
          sexoDeclarado: datos.sexoDeclarado,
          paisEmisionId: datos.paisEmisionId,
          paisOrigenId: datos.paisOrigenId,
          departamentoOrigenId: datos.departamentoOrigenId,
          municipioOrigenId: datos.municipioOrigenId,
        }),
      );
      contenidos.set(
        "residencia",
        mezclar("residencia", {
          paisResidenciaId: datos.paisResidenciaId,
          departamentoResidenciaId: datos.departamentoResidenciaId,
          municipioResidenciaId: datos.municipioResidenciaId,
          direccionActual: datos.direccionActual,
          telefonoCelular: datos.telefonoCelular,
          direccionAlternativa: datos.direccionAlternativa,
          personaEnlace: datos.personaEnlace,
          relacionPersonaEnlace: datos.relacionPersonaEnlace,
          areaResidencial: datos.areaResidencial,
        }),
      );
      contenidos.set(
        "datos-generales",
        mezclar("datos-generales", {
          ocupacionId: datos.ocupacionId,
          estadoCivilId: datos.estadoCivilId,
          nivelEstudioId: datos.nivelEstudioId,
          estudiaActualmente: datos.estudiaActualmente,
          alfabetismo: datos.alfabetismo,
          lugarTrabajoOEstudio: datos.lugarTrabajoOEstudio,
          direccionTrabajoOEstudio: datos.direccionTrabajoOEstudio,
          telefonoTrabajoOEstudio: datos.telefonoTrabajoOEstudio,
          personaContactoTrabajoOEstudio: datos.personaContactoTrabajoOEstudio,
          cargoPersonaContacto: datos.cargoPersonaContacto,
        }),
      );
      contenidos.set(
        "salud",
        mezclar("salud", {
          enfermedadPermanente: datos.enfermedadPermanente,
          nombreEnfermedad: datos.nombreEnfermedad,
          tipoTratamiento: datos.tipoTratamiento,
          otrosPadecimientos: datos.otrosPadecimientos,
        }),
      );
    }
    const catalogadas = await leerSeccionesCatalogadas(this.dataSource.manager, id);
    for (const [seccion, campos] of Object.entries(catalogadas)) {
      contenidos.set(seccion, mezclar(seccion, campos));
    }
    const secciones = [...contenidos.entries()].map(([seccion, contenido]) => {
      const guardada = seccionesGuardadas.find(
        (item) => item.seccion === seccion,
      );
      return guardada ? { ...guardada, contenido } : { seccion, contenido };
    });
    return {
      ficha,
      secciones,
      hijos: hijos.map((nino) => ({
        id: nino.id,
        nombre: nino.nombre,
        cui: nino.cui,
        fechaNacimiento: nino.fechaNacimiento,
        reconocido: nino.reconocido,
        genero: nino.genero,
        version: nino.version,
      })),
    };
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
      await manager.query(
        `INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
         VALUES ($1::bigint,$2,$3::jsonb)
         ON CONFLICT (ficha_atencion_id,seccion) DO UPDATE SET contenido=EXCLUDED.contenido`,
        [id, seccion, JSON.stringify(contenido)],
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

        const seccionesSinDuplicados = await this.aplicarDatosEstructurados(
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
            if (!nino) throw new GuardadoPaginaRechazado("HIJO_NO_ENCONTRADO");
            if (nino.expedienteId !== ficha.expedienteId)
              throw new GuardadoPaginaRechazado("HIJO_OTRO_EXPEDIENTE");
            if (nino.version !== entrada.version)
              throw new GuardadoPaginaRechazado("CONFLICTO_VERSION_HIJO");
            if (entrada.cui && entrada.cui !== nino.cui) {
              const duplicado = await ninos.findOne({
                where: { cui: entrada.cui },
              });
              if (duplicado) throw new GuardadoPaginaRechazado("CUI_DUPLICADO");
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
            if (duplicado) throw new GuardadoPaginaRechazado("CUI_DUPLICADO");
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
        if (error instanceof GuardadoPaginaRechazado) return { estado: error.estado };
        if (error instanceof QueryFailedError) {
          const codigo = (error.driverError as { code?: string }).code;
          if (codigo === "23505") return { estado: "CUI_DUPLICADO" as const };
          if (codigo === "23503" || codigo === "23514")
            return { estado: "RELACION_INCOMPATIBLE" as const };
        }
        throw error;
      });
  }

  private async aplicarDatosEstructurados(
    manager: EntityManager,
    ficha: FichaInicialEntity,
    pagina: string,
    secciones: Record<string, Record<string, unknown>>,
  ) {
    const resultado = structuredClone(secciones);
    const [expediente] = await manager.query<Array<{ beneficiariaId: string }>>(
      `SELECT beneficiaria_id::text AS "beneficiariaId" FROM new_horizons.expediente WHERE id_expediente=$1::bigint`,
      [ficha.expedienteId],
    );
    if (!expediente) return resultado;
    const beneficiariaId = expediente.beneficiariaId;

    if (pagina === "identificacion") {
      const contenido = resultado.identificacion ?? {};
      const {
        nombreCompleto,
        cui,
        fechaNacimiento,
        paisEmisionId,
        paisOrigenId,
        departamentoOrigenId,
        municipioOrigenId,
        ...exclusivo
      } = contenido;
      await manager.query(
        `UPDATE new_horizons.beneficiaria SET nombre=COALESCE($2,nombre),fecha_nac=COALESCE($3::date,fecha_nac),pais_origen_id=COALESCE($4::bigint,pais_origen_id),departamento_origen_id=COALESCE($5::bigint,departamento_origen_id),municipio_origen_id=COALESCE($6::bigint,municipio_origen_id) WHERE id_beneficiaria=$1::bigint`,
        [
          beneficiariaId,
          nombreCompleto ?? null,
          fechaNacimiento ?? null,
          paisOrigenId ?? null,
          departamentoOrigenId ?? null,
          municipioOrigenId ?? null,
        ],
      );
      const [documento] = await manager.query<Array<{ id: string }>>(
        `SELECT id::text FROM new_horizons.documento_identificacion_beneficiaria
         WHERE beneficiaria_id=$1::bigint AND tipo_documento='DPI_CUI'
         ORDER BY id LIMIT 1 FOR UPDATE`,
        [beneficiariaId],
      );
      if (documento) {
        await manager.query(
          `UPDATE new_horizons.documento_identificacion_beneficiaria
           SET numero=COALESCE($2,numero), pais_emisor_id=COALESCE($3::bigint,pais_emisor_id)
           WHERE id=$1::bigint`,
          [documento.id, cui ?? null, paisEmisionId ?? null],
        );
      } else if (typeof cui === "string" && cui.length > 0) {
        await manager.query(
          `INSERT INTO new_horizons.documento_identificacion_beneficiaria
           (beneficiaria_id,tipo_documento,numero,pais_emisor_id)
           VALUES ($1::bigint,'DPI_CUI',$2,$3::bigint)`,
          [beneficiariaId, cui, paisEmisionId ?? null],
        );
      }
      if (contenido.nacionalidadPaisId != null || contenido.nacionalidadDeclarada != null) {
        await manager.query(
          `INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,nacionalidad_pais_id,nacionalidad_declarada)
           VALUES ($1::bigint,$2::bigint,$3) ON CONFLICT (ficha_atencion_id)
           DO UPDATE SET nacionalidad_pais_id=coalesce(EXCLUDED.nacionalidad_pais_id,ficha_atencion_foto_demografica.nacionalidad_pais_id),
             nacionalidad_declarada=coalesce(EXCLUDED.nacionalidad_declarada,ficha_atencion_foto_demografica.nacionalidad_declarada)`,
          [ficha.id, contenido.nacionalidadPaisId ?? null, contenido.nacionalidadDeclarada ?? null],
        );
      }
      delete exclusivo.nacionalidadPaisId;
      delete exclusivo.nacionalidadDeclarada;
      if (typeof contenido.sexoDeclarado === "string") {
        await manager.query("UPDATE new_horizons.beneficiaria SET sexo_declarado=$2 WHERE id_beneficiaria=$1::bigint",
          [beneficiariaId, contenido.sexoDeclarado]);
      }
      delete exclusivo.sexoDeclarado;
      resultado.identificacion = exclusivo;
    }

    if (pagina === "residencia") {
      const contenido = resultado.residencia ?? {};
      const persona =
        typeof contenido.personaEnlace === "object"
          ? ((contenido.personaEnlace ?? {}) as Record<string, unknown>)
          : {};
      const {
        paisResidenciaId,
        departamentoResidenciaId,
        municipioResidenciaId,
        direccionActual,
        telefonoCelular,
        direccionAlternativa,
        areaResidencial,
        personaEnlace,
        ...exclusivo
      } = contenido;
      const [actual] = await manager.query<Array<{ id: string | null }>>(
        `SELECT residencia_id::text AS id FROM new_horizons.beneficiaria WHERE id_beneficiaria=$1::bigint`,
        [beneficiariaId],
      );
      let residenciaId = actual?.id;
      if (!residenciaId) {
        const [creada] = await manager.query<Array<{ id: string }>>(
          `INSERT INTO new_horizons.residencia DEFAULT VALUES RETURNING id_residencia::text AS id`,
        );
        residenciaId = creada.id;
        await manager.query(
          `UPDATE new_horizons.beneficiaria SET residencia_id=$2::bigint WHERE id_beneficiaria=$1::bigint`,
          [beneficiariaId, residenciaId],
        );
      }
      await manager.query(
        `UPDATE new_horizons.residencia SET direccion_actual=COALESCE($2,direccion_actual),num_celular=COALESCE($3,num_celular),direccion_alternativa=COALESCE($4,direccion_alternativa),persona_enlace=COALESCE($5,persona_enlace),relacion_persona_enlace=COALESCE($6,relacion_persona_enlace),urbano=COALESCE($7,urbano),pais_residencia_id=COALESCE($8::bigint,pais_residencia_id),departamento_residencia_id=COALESCE($9::bigint,departamento_residencia_id),municipio_residencia_id=COALESCE($10::bigint,municipio_residencia_id) WHERE id_residencia=$1::bigint`,
        [
          residenciaId,
          direccionActual ?? null,
          telefonoCelular ?? null,
          direccionAlternativa ?? null,
          persona.nombreCompleto ?? personaEnlace ?? null,
          persona.relacion ?? contenido.relacionPersonaEnlace ?? null,
          areaResidencial === "URBANA"
            ? true
            : areaResidencial === "RURAL"
              ? false
              : null,
          paisResidenciaId ?? null,
          departamentoResidenciaId ?? null,
          municipioResidenciaId ?? null,
        ],
      );
      resultado.residencia = exclusivo;
    }

    if (pagina === "datos-salud") {
      const datos = resultado["datos-generales"] ?? {};
      const salud = resultado.salud ?? {};
      const {
        ocupacionId,
        estadoCivilId,
        nivelEstudioId,
        estudiaActualmente,
        alfabetismo,
        lugarTrabajoOEstudio,
        direccionTrabajoOEstudio,
        telefonoTrabajoOEstudio,
        contactoTrabajoOEstudio,
        personaContactoTrabajoOEstudio,
        cargoPersonaContacto,
        ...datosExclusivos
      } = datos;
      const {
        enfermedadPermanente,
        nombreEnfermedad,
        tipoTratamiento,
        otrosPadecimientos,
        ...saludExclusiva
      } = salud;
      await manager.query(
        `UPDATE new_horizons.beneficiaria SET ocupacion_id=COALESCE($2::bigint,ocupacion_id),estado_civil_id=COALESCE($3::bigint,estado_civil_id),nivel_estudio_id=COALESCE($4::bigint,nivel_estudio_id),estudia_actualmente=COALESCE($5::boolean,estudia_actualmente),alfabetismo=COALESCE($6::boolean,alfabetismo),enfermedad_permanente=COALESCE($7::boolean,enfermedad_permanente),nombre_enfermedad=COALESCE($8,nombre_enfermedad),tipo_tratamiento=COALESCE($9,tipo_tratamiento),otros_padecimientos=COALESCE($10,otros_padecimientos) WHERE id_beneficiaria=$1::bigint`,
        [
          beneficiariaId,
          ocupacionId ?? null,
          estadoCivilId ?? null,
          nivelEstudioId ?? null,
          estudiaActualmente === "SI" ? true : estudiaActualmente === "NO" ? false :
            typeof estudiaActualmente === "boolean" ? estudiaActualmente : null,
          alfabetismo === "true" ? true : alfabetismo === "false" ? false :
            typeof alfabetismo === "boolean" ? alfabetismo : null,
          typeof enfermedadPermanente === "boolean"
            ? enfermedadPermanente
            : null,
          nombreEnfermedad ?? null,
          tipoTratamiento ?? null,
          otrosPadecimientos ?? null,
        ],
      );
      if (lugarTrabajoOEstudio) {
        const contacto = (contactoTrabajoOEstudio ?? {}) as Record<
          string,
          unknown
        >;
        const [actual] = await manager.query<Array<{ id: string | null }>>(
          `SELECT lugar_ocupacion_id::text AS id FROM new_horizons.beneficiaria WHERE id_beneficiaria=$1::bigint`,
          [beneficiariaId],
        );
        const valores = [
          lugarTrabajoOEstudio,
          direccionTrabajoOEstudio ?? null,
          telefonoTrabajoOEstudio ?? null,
          contacto.nombreCompleto ?? personaContactoTrabajoOEstudio ?? null,
          contacto.cargo ?? cargoPersonaContacto ?? null,
        ];
        if (actual?.id) {
          await manager.query(
            `UPDATE new_horizons.lugar_ocupacion SET nombre=$2,direccion=$3,telefono=$4,persona_contacto=$5,cargo_persona_contacto=$6 WHERE lugar_ocupacion_id=$1::bigint`,
            [actual.id, ...valores],
          );
        } else {
          const [lugar] = await manager.query<Array<{ id: string }>>(
            `INSERT INTO new_horizons.lugar_ocupacion(nombre,direccion,telefono,persona_contacto,cargo_persona_contacto) VALUES($1,$2,$3,$4,$5) RETURNING lugar_ocupacion_id::text AS id`,
            valores,
          );
          await manager.query(
            `UPDATE new_horizons.beneficiaria SET lugar_ocupacion_id=$2::bigint WHERE id_beneficiaria=$1::bigint`,
            [beneficiariaId, lugar.id],
          );
        }
      }
      // El formulario captura etiquetas del catálogo. La fotografía conserva las claves canónicas.
      await manager.query(
        `UPDATE new_horizons.beneficiaria b SET
           estado_civil_id=coalesce($2::bigint,(SELECT min(estado_civil_id) FROM new_horizons.estado_civil WHERE nombre=$3),b.estado_civil_id),
           nivel_estudio_id=coalesce($4::bigint,(SELECT min(nivel_estudio_id) FROM new_horizons.nivel_estudio WHERE nombre=$5),b.nivel_estudio_id),
           ocupacion_id=coalesce($6::bigint,(SELECT min(ocupacion_id) FROM new_horizons.ocupacion WHERE lower(nombre)=lower(CASE $7::text
             WHEN 'Inspectora de microbús' THEN 'Inspectora Microbus'
             WHEN 'Costurera o modista' THEN 'Costurería / modista'
             WHEN 'Profesional con maestría' THEN 'Profesional en Maestría'
             WHEN 'Procuradora jurídica' THEN 'Procuradora juridica' ELSE $7::text END)),b.ocupacion_id)
         WHERE b.id_beneficiaria=$1::bigint`,
        [beneficiariaId, estadoCivilId ?? null, datos.estadoCivilDeclarado ?? null, nivelEstudioId ?? null,
          datos.nivelEscolaridadDeclarado ?? null, ocupacionId ?? null, datos.ocupacionDeclarada ?? null],
      );
      await manager.query(
        `INSERT INTO new_horizons.ficha_atencion_foto_demografica
           (ficha_atencion_id,etnia_id,etnia_otra,nivel_estudio_otro,ocupacion_otra)
         VALUES ($1::bigint,(SELECT min(etnia_id) FROM new_horizons.etnia WHERE nombre=$2),$3,$4,$5)
         ON CONFLICT (ficha_atencion_id) DO UPDATE SET
           etnia_id=coalesce(EXCLUDED.etnia_id,ficha_atencion_foto_demografica.etnia_id),
           etnia_otra=EXCLUDED.etnia_otra,nivel_estudio_otro=EXCLUDED.nivel_estudio_otro,
           ocupacion_otra=EXCLUDED.ocupacion_otra`,
        [ficha.id, datos.etniaDeclarada ?? null, datos.otraEtnia ?? null,
          datos.otroNivelEscolaridad ?? null, datos.otraOcupacion ?? null],
      );
      resultado["datos-generales"] = datosExclusivos;
      resultado.salud = saludExclusiva;
    }
    await guardarSeccionesCatalogadas(manager, ficha.id, resultado);
    return resultado;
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
      await manager.query(
        `UPDATE new_horizons.ficha_atencion_foto_demografica foto SET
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
         WHERE foto.ficha_atencion_id=$1::bigint AND e.id_expediente=$2::bigint`,
        [id, ficha.expedienteId],
      );
      ficha.estado = "CONFIRMADA";
      ficha.confirmadaEn = new Date();
      await repository.save(ficha);
      return {
        estado: "CONFIRMADA" as const,
        ficha: await repository.findOneByOrFail({ id, tipo: "INICIAL" }),
      };
    }).catch((error: unknown) => {
      if (error instanceof QueryFailedError && error.driverError?.code === "23514") {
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
        ficha: { id, estado: "DESCARTADA" as const },
      };
    });
  }
}
