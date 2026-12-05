import { DataSource, Repository } from "typeorm";

import { ListarFichasDto } from "../dto/listar-fichas.dto";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { FichaSeccionEntity } from "../entities/ficha-seccion.entity";
import { NinoEntity } from "../../ninos/entities/nino.entity";

/** Construye el listado paginado sin incluir fichas de seguimiento. */
export function listarFichasIniciales(
  fichas: Repository<FichaInicialEntity>,
  filtro: ListarFichasDto,
) {
  const query = fichas
    .createQueryBuilder("ficha")
    .where("ficha.tipo = :tipo", { tipo: "INICIAL" })
    .orderBy("ficha.id_ficha_atencion", "ASC")
    .take(filtro.limite + 1);
  if (filtro.cursor)
    query.andWhere("ficha.id_ficha_atencion > :cursor", {
      cursor: filtro.cursor,
    });
  if (filtro.estado)
    query.andWhere("ficha.estado = :estado", { estado: filtro.estado });
  return query.getMany();
}

/** Reconstruye las secciones visibles combinando JSON y columnas normalizadas. */
export async function obtenerFichaInicial(
  fichas: Repository<FichaInicialEntity>,
  dataSource: DataSource,
  id: string,
) {
  const ficha = await fichas.findOne({ where: { id, tipo: "INICIAL" } });
  if (!ficha) return null;
  const seccionesGuardadas = await dataSource
    .getRepository(FichaSeccionEntity)
    .find({ where: { fichaInicialId: id }, order: { seccion: "ASC" } });
  const [datos] = await dataSource.query<Array<Record<string, unknown>>>(
    `SELECT b.nombre AS "nombreCompleto",
            b.fecha_nac AS "fechaNacimiento",
            documento.tipo_documento AS "tipoDocumento",
            documento.numero AS "numeroDocumento",
            documento.otro_tipo_documento AS "otroTipoDocumento",
            documento.pais_emisor_id::text AS "paisEmisionId",
            go.pais_id::text AS "paisOrigenId",
            go.departamento_id::text AS "departamentoOrigenId",
            go.municipio_id::text AS "municipioOrigenId",
            b.ocupacion_id::text AS "ocupacionId",
            b.estado_civil_id::text AS "estadoCivilId",
            b.nivel_estudio_id::text AS "nivelEstudioId",
            b.etnia_id::text AS "etniaId",
            b.nacionalidad_pais_id::text AS "nacionalidadPaisId",
            b.estudia_actualmente AS "estudiaActualmente",
            b.alfabetismo,
            b.enfermedad_permanente AS "enfermedadPermanente",
            b.nombre_enfermedad AS "nombreEnfermedad",
            b.tipo_tratamiento AS "tipoTratamiento",
            b.otros_padecimientos AS "otrosPadecimientos",
            CASE WHEN f.en_gestacion IS TRUE THEN 'GESTACION'
                 WHEN f.en_lactancia IS TRUE THEN 'LACTANCIA'
                 WHEN f.en_gestacion IS FALSE AND f.en_lactancia IS FALSE THEN 'NINGUNA'
            END AS "condicionMaterna",
            gr.pais_id::text AS "paisResidenciaId",
            gr.departamento_id::text AS "departamentoResidenciaId",
            gr.municipio_id::text AS "municipioResidenciaId",
            r.direccion_actual AS "direccionActual",
            r.num_celular AS "telefonoCelular",
            r.direccion_alternativa AS "direccionAlternativa",
            r.persona_enlace AS "personaEnlace",
            r.relacion_persona_enlace AS "relacionPersonaEnlace",
            r.telefono_casa AS "telefonoCasa",
            r.telefono_persona_enlace AS "telefonoPersonaEnlace",
            r.celular_persona_enlace AS "celularPersonaEnlace",
            CASE WHEN r.urbano IS TRUE THEN 'URBANA'
                 WHEN r.urbano IS FALSE THEN 'RURAL' END AS "areaResidencial",
            lo.nombre AS "lugarTrabajoOEstudio",
            lo.direccion AS "direccionTrabajoOEstudio",
            lo.telefono AS "telefonoTrabajoOEstudio",
            lo.persona_contacto AS "personaContactoTrabajoOEstudio",
            lo.cargo_persona_contacto AS "cargoPersonaContacto",
            acompanante.nombre AS "personaAcompanante",
            acompanante.parentesco_codigo AS "parentescoAcompanante",
            acompanante.otro_parentesco AS "otroParentescoAcompanante",
            acompanante.dpi AS "cuiAcompanante",
            f.consideracion_edad AS "consideracionEdad",
            categorias.colonia AS "coloniaBarrio",
            categorias.asentamiento AS "asentamientoZona",
            categorias.aldea,categorias.caserio,categorias.canton,
            categorias.otro AS "otroDetalleResidencial"
     FROM new_horizons.expediente e
     JOIN new_horizons.ficha_atencion f ON f.expediente_id=e.id_expediente AND f.id_ficha_atencion=$2::bigint
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
     LEFT JOIN LATERAL (
       SELECT tipo_documento,numero,otro_tipo_documento,pais_emisor_id
       FROM new_horizons.v_documentos_beneficiaria_priorizados
       WHERE beneficiaria_id=b.id_beneficiaria ORDER BY prioridad,id LIMIT 1
     ) documento ON true
     CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id) go
     CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id) gr
     LEFT JOIN new_horizons.lugar_ocupacion lo ON lo.lugar_ocupacion_id=b.lugar_ocupacion_id
     LEFT JOIN new_horizons.acompanante_ficha_inicial acompanante
       ON acompanante.ficha_atencion_id=f.id_ficha_atencion
     LEFT JOIN LATERAL (
       SELECT max(detalle) FILTER (WHERE categoria_codigo IN ('COLONIA','BARRIO_POPULAR')) AS colonia,
              max(detalle) FILTER (WHERE categoria_codigo IN ('ASENTAMIENTO','ZONA')) AS asentamiento,
              max(detalle) FILTER (WHERE categoria_codigo='ALDEA') AS aldea,
              max(detalle) FILTER (WHERE categoria_codigo='CASERIO') AS caserio,
              max(detalle) FILTER (WHERE categoria_codigo='CANTON') AS canton,
              max(detalle) FILTER (WHERE categoria_codigo='OTRO') AS otro
       FROM new_horizons.area_residencial_categoria
       WHERE residencia_id=r.id_residencia AND activo
     ) categorias ON true
     WHERE e.id_expediente=$1::bigint`,
    [ficha.expedienteId, id],
  );
  const hijos = await dataSource.getRepository(NinoEntity).find({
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
        tipoDocumento: datos.tipoDocumento,
        cui:
          datos.tipoDocumento === "DPI_CUI" ? datos.numeroDocumento : undefined,
        documentoAlternativo:
          datos.tipoDocumento !== "DPI_CUI" ? datos.numeroDocumento : undefined,
        otroTipoDocumento: datos.otroTipoDocumento,
        fechaNacimiento: datos.fechaNacimiento,
        paisEmisionId: datos.paisEmisionId,
        paisOrigenId: datos.paisOrigenId,
        nacionalidadPaisId: datos.nacionalidadPaisId,
        departamentoOrigenId: datos.departamentoOrigenId,
        municipioOrigenId: datos.municipioOrigenId,
        personaAcompanante: datos.personaAcompanante,
        parentescoAcompanante: datos.parentescoAcompanante,
        otroParentescoAcompanante: datos.otroParentescoAcompanante,
        cuiAcompanante: datos.cuiAcompanante,
        consideracionEdad: datos.consideracionEdad,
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
        telefonoCasa: datos.telefonoCasa,
        telefonoPersonaEnlace: datos.telefonoPersonaEnlace,
        celularPersonaEnlace: datos.celularPersonaEnlace,
        areaResidencial: datos.areaResidencial,
        coloniaBarrio: datos.coloniaBarrio,
        asentamientoZona: datos.asentamientoZona,
        aldea: datos.aldea,
        caserio: datos.caserio,
        canton: datos.canton,
        otroDetalleResidencial: datos.otroDetalleResidencial,
      }),
    );
    contenidos.set(
      "datos-generales",
      mezclar("datos-generales", {
        ocupacionId: datos.ocupacionId,
        estadoCivilId: datos.estadoCivilId,
        nivelEstudioId: datos.nivelEstudioId,
        etniaId: datos.etniaId,
        estudiaActualmente:
          datos.estudiaActualmente === true
            ? "SI"
            : datos.estudiaActualmente === false
              ? "NO"
              : undefined,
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
        enGestacion: datos.condicionMaterna,
      }),
    );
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
