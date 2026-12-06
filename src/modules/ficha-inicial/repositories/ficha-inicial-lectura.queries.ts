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
            documento.pais_emisor_id::text AS "paisEmisorId",
            go.pais_id::text AS "paisOrigenId",
            go.departamento_id::text AS "departamentoOrigenId",
            go.municipio_id::text AS "municipioOrigenId",
            b.ocupacion_id::text AS "ocupacionId",
            b.estado_civil_id::text AS "estadoCivilId",
            b.nivel_estudio_id::text AS "nivelEstudioId",
            b.etnia_id::text AS "etniaId",
            b.nacionalidad_pais_id::text AS "nacionalidadPaisId",
            b.sexo_declarado AS "sexoDeclarado",
            b.nacionalidad_declarada AS "nacionalidadDeclarada",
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
            idioma.nombre AS "idiomaAtencion",
            migracion.nombre AS "estadoMigratorio",
            categorias.colonia AS "coloniaBarrio",
            categorias.asentamiento AS "asentamientoZona",
            categorias.aldea,categorias.caserio,categorias.canton,
            categorias.municipio AS "municipioDetalleResidencial",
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
     LEFT JOIN new_horizons.idioma_atencion idioma ON idioma.idioma_atencion_id=f.idioma_atencion_id
     LEFT JOIN new_horizons.estado_migratorio migracion ON migracion.estado_migratorio_id=f.estado_migratorio_id
     LEFT JOIN new_horizons.acompanante_ficha_inicial acompanante
       ON acompanante.ficha_atencion_id=f.id_ficha_atencion
     LEFT JOIN LATERAL (
       SELECT max(detalle) FILTER (WHERE categoria_codigo IN ('COLONIA','BARRIO_POPULAR')) AS colonia,
              max(detalle) FILTER (WHERE categoria_codigo IN ('ASENTAMIENTO','ZONA')) AS asentamiento,
              max(detalle) FILTER (WHERE categoria_codigo='ALDEA') AS aldea,
              max(detalle) FILTER (WHERE categoria_codigo='CASERIO') AS caserio,
              max(detalle) FILTER (WHERE categoria_codigo='CANTON') AS canton,
              max(detalle) FILTER (WHERE categoria_codigo='MUNICIPIO') AS municipio,
              max(detalle) FILTER (WHERE categoria_codigo='OTRO') AS otro
       FROM new_horizons.area_residencial_categoria
       WHERE residencia_id=r.id_residencia AND activo
     ) categorias ON true
     WHERE e.id_expediente=$1::bigint`,
    [ficha.expedienteId, id],
  );
  const [relaciones] = await dataSource.query<Array<Record<string, unknown>>>(
    `SELECT
       foto.ocupacion_otra AS "otraOcupacion",foto.etnia_otra AS "otraEtnia",
       foto.nivel_estudio_otro AS "otroNivelEscolaridad",
       origen.nombre AS "origenReferencia",duracion.nombre AS "tiempoAgresion",
       f.detalle_otra_duracion_agresion AS "otroPeriodo",
       f.agrede_otros_familiares AS "agredeOtrosFamiliares",
       f.familiares_agredidos AS "familiaresAgredidos",
       f.forma_agresion_familiares AS "formaAgresionFamiliares",
       f.recibio_apoyo_previo AS "recibioApoyo",
       f.sin_referencia_externa AS "sinReferenciaExterna",
       apoyo.lugar AS "apoyoLugar",apoyo.tipo_apoyo AS "apoyoTipo",
       apoyo.fecha_inicio::text AS "apoyoFecha",apoyo.fecha_fin::text AS "apoyoFechaFin",
       apoyo.trae_denuncia AS "traeDenuncia",
       entrevistadora.nombre AS "entrevistador",
       COALESCE((SELECT array_agg(s.nombre ORDER BY s.orden)
         FROM new_horizons.ficha_atencion_situacion_socioeconomica fs
         JOIN new_horizons.situacion_socioeconomica s USING(situacion_socioeconomica_id)
         WHERE fs.ficha_atencion_id=f.id_ficha_atencion AND fs.activo),'{}') AS "situacionSocioeconomica",
       COALESCE((SELECT array_agg(d.nombre ORDER BY d.orden)
         FROM new_horizons.expediente e
         JOIN new_horizons.beneficiaria_discapacidad bd ON bd.beneficiaria_id=e.beneficiaria_id AND bd.activo
         JOIN new_horizons.tipo_discapacidad d USING(tipo_discapacidad_id)
         WHERE e.id_expediente=f.expediente_id),'{}') AS "tiposDiscapacidad",
       (SELECT bd.detalle_otra FROM new_horizons.expediente e
         JOIN new_horizons.beneficiaria_discapacidad bd ON bd.beneficiaria_id=e.beneficiaria_id AND bd.activo
         JOIN new_horizons.tipo_discapacidad d USING(tipo_discapacidad_id)
         WHERE e.id_expediente=f.expediente_id AND d.codigo='OTRA' LIMIT 1) AS "otraDiscapacidad",
       COALESCE((SELECT array_agg(m.nombre ORDER BY m.orden)
         FROM new_horizons.ficha_atencion_motivo_consulta fm
         JOIN new_horizons.motivo_consulta m USING(motivo_consulta_id)
         WHERE fm.ficha_atencion_id=f.id_ficha_atencion AND fm.activo),'{}') AS motivos,
       COALESCE((SELECT array_agg(v.tipo ORDER BY v.tipo_violencia_id)
         FROM new_horizons.ficha_atencion_tipo_violencia fv
         JOIN new_horizons.tipo_violencia v USING(tipo_violencia_id)
         WHERE fv.ficha_atencion_id=f.id_ficha_atencion AND fv.activo),'{}') AS violencias,
       (SELECT string_agg(descripcion,E'\n' ORDER BY id) FROM new_horizons.ficha_violencia_otra
         WHERE ficha_atencion_id=f.id_ficha_atencion AND activo) AS "otraViolencia",
       COALESCE((SELECT array_agg(o.nombre ORDER BY o.objeto_agresor_id)
         FROM new_horizons.ficha_atencion_objeto_agresion fo
         JOIN new_horizons.objeto_agresor o USING(objeto_agresor_id)
         WHERE fo.ficha_atencion_id=f.id_ficha_atencion AND fo.activo),'{}') AS objetos,
       (SELECT string_agg(descripcion,E'\n' ORDER BY id) FROM new_horizons.ficha_objeto_otro
         WHERE ficha_atencion_id=f.id_ficha_atencion AND activo) AS "otroObjeto",
       COALESCE((SELECT array_agg(r.nombre ORDER BY r.situacion_riesgo_id)
         FROM new_horizons.ficha_atencion_sit_riesgo fr
         JOIN new_horizons.situacion_riesgo r USING(situacion_riesgo_id)
         WHERE fr.ficha_atencion_id=f.id_ficha_atencion AND fr.activo),'{}') AS riesgos,
       (SELECT string_agg(descripcion,E'\n' ORDER BY id) FROM new_horizons.ficha_riesgo_otro
         WHERE ficha_atencion_id=f.id_ficha_atencion AND activo) AS "otraSituacion",
       COALESCE((SELECT array_agg(destino_atencion ORDER BY id)
         FROM new_horizons.ficha_referencia_recomendada
         WHERE ficha_atencion_id=f.id_ficha_atencion AND tipo='INTERNA' AND activo),'{}') AS "referenciasInternas",
       COALESCE((SELECT array_agg(destino_atencion ORDER BY id)
         FROM new_horizons.ficha_referencia_recomendada
         WHERE ficha_atencion_id=f.id_ficha_atencion AND tipo='EXTERNA' AND activo),'{}') AS "referenciasExternas",
       agresor.datos AS agresor
     FROM new_horizons.ficha_atencion f
     LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
     LEFT JOIN new_horizons.origen_referencia origen ON origen.origen_referencia_id=f.origen_referencia_id
     LEFT JOIN new_horizons.duracion_agresion duracion ON duracion.duracion_agresion_id=f.duracion_agresion_id
     LEFT JOIN new_horizons.apoyo_previo_ficha apoyo ON apoyo.ficha_atencion_id=f.id_ficha_atencion
     LEFT JOIN new_horizons.usuario u ON u.id_usuario=f.creado_por_usuario_id
     LEFT JOIN new_horizons.empleado entrevistadora ON entrevistadora.id_empleado=u.id_empleado
     LEFT JOIN LATERAL (
       SELECT jsonb_build_object(
         'nombre',af.nombre_atencion,'edad',af.edad_atencion,
         'tipoDocumento',af.tipo_documento_atencion,'cuiPasaporte',af.documento_atencion,
         'otroTipoDocumento',af.otro_tipo_documento_atencion,'ocupacion',af.ocupacion_atencion,
         'ingresoMensual',af.ingreso_mensual_atencion,'lugarTrabajo',af.lugar_trabajo_atencion,
         'horarioInicio',af.horario_inicio_atencion,'horarioFin',af.horario_fin_atencion,
         'telefono',af.telefono_atencion,'direccion',af.direccion_atencion,
         'conocimientoViolenciaSexual',af.conocimiento_violencia_sexual_atencion,
         'relacionParentesco',COALESCE(af.detalle_otra_relacion,ra.nombre)) AS datos
       FROM new_horizons.agresores_ficha_atencion af
       LEFT JOIN new_horizons.relacion_agresor ra ON ra.relacion_agresor_id=af.relacion_agresor_id
       WHERE af.ficha_atencion_id=f.id_ficha_atencion AND af.activo
       ORDER BY af.id_agresor LIMIT 1
     ) agresor ON true
     WHERE f.id_ficha_atencion=$1::bigint`,
    [id],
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
        paisEmisorId: datos.paisEmisorId,
        paisOrigenId: datos.paisOrigenId,
        nacionalidadPaisId: datos.nacionalidadPaisId,
        departamentoOrigenId: datos.departamentoOrigenId,
        municipioOrigenId: datos.municipioOrigenId,
        personaAcompanante: datos.personaAcompanante,
        parentescoAcompanante: datos.parentescoAcompanante,
        otroParentescoAcompanante: datos.otroParentescoAcompanante,
        cuiAcompanante: datos.cuiAcompanante,
        consideracionEdad: datos.consideracionEdad,
        sexoDeclarado: datos.sexoDeclarado,
        idiomaAtencion: datos.idiomaAtencion,
        estadoMigratorio: datos.estadoMigratorio,
        nacionalidadDeclarada: datos.nacionalidadDeclarada,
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
        municipioDetalleResidencial: datos.municipioDetalleResidencial,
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
        otraEtnia: relaciones?.otraEtnia,
        otraOcupacion: relaciones?.otraOcupacion,
        otroNivelEscolaridad: relaciones?.otroNivelEscolaridad,
        situacionSocioeconomica: relaciones?.situacionSocioeconomica,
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
        tiposDiscapacidad: relaciones?.tiposDiscapacidad,
        otraDiscapacidad: relaciones?.otraDiscapacidad,
      }),
    );
  }
  if (relaciones) {
    contenidos.set(
      "agresores",
      mezclar(
        "agresores",
        (relaciones.agresor as Record<string, unknown> | null) ?? {},
      ),
    );
    contenidos.set(
      "motivo-consulta",
      mezclar("motivo-consulta", { seleccion: relaciones.motivos }),
    );
    contenidos.set(
      "tipos-violencia",
      mezclar("tipos-violencia", {
        seleccion: relaciones.violencias,
        otra: relaciones.otraViolencia,
      }),
    );
    contenidos.set(
      "objetos-agresion",
      mezclar("objetos-agresion", {
        seleccion: relaciones.objetos,
        otra: relaciones.otroObjeto,
      }),
    );
    contenidos.set(
      "situaciones-riesgo",
      mezclar("situaciones-riesgo", {
        factores: relaciones.riesgos,
        otraSituacion: relaciones.otraSituacion,
        tiempoAgresion: relaciones.tiempoAgresion,
        otroPeriodo: relaciones.otroPeriodo,
        agredeOtrosFamiliares:
          relaciones.agredeOtrosFamiliares === true
            ? "SI"
            : relaciones.agredeOtrosFamiliares === false
              ? "NO"
              : undefined,
        familiaresAgredidos: relaciones.familiaresAgredidos,
        formaAgresionFamiliares: relaciones.formaAgresionFamiliares,
      }),
    );
    contenidos.set(
      "referencias",
      mezclar("referencias", {
        origen: relaciones.origenReferencia,
        referenciasInternas: relaciones.referenciasInternas,
      }),
    );
    contenidos.set(
      "apoyo-recibido",
      mezclar("apoyo-recibido", {
        recibioApoyo:
          relaciones.recibioApoyo === true
            ? "SI"
            : relaciones.recibioApoyo === false
              ? "NO"
              : undefined,
        lugar: relaciones.apoyoLugar,
        tipo: relaciones.apoyoTipo,
        fecha: relaciones.apoyoFecha,
        fechaFin: relaciones.apoyoFechaFin,
        traeDenuncia:
          relaciones.traeDenuncia === true
            ? "SI"
            : relaciones.traeDenuncia === false
              ? "NO"
              : undefined,
        externas:
          relaciones.sinReferenciaExterna === true
            ? ["Ninguna"]
            : relaciones.referenciasExternas,
      }),
    );
    contenidos.set(
      "observaciones",
      mezclar("observaciones", { entrevistador: relaciones.entrevistador }),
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
