import { DataSource } from "typeorm";
import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { FichaSeccionEntity } from "../entities/ficha-seccion.entity";
import { NinoEntity } from "../../ninos/entities/nino.entity";
import { leerRiesgoFicha } from "./riesgo-ficha.repository";
import { leerCategoriasFicha } from "./identificacion-categorias.repository";
import { leerAgresoresReferencias } from "./agresores-referencias.repository";
import { leerMotivosConsulta } from "./motivo-consulta.repository";
import { leerRelacionesSociales } from "./relaciones-sociales.repository";
import { leerSeleccionesFicha } from "./selecciones-ficha.repository";

/** Reconstruye el contrato público desde narrativas y relaciones estructuradas. */
export async function obtenerFichaInicial(dataSource: DataSource, id: string) {
  const ficha = await dataSource
    .getRepository(FichaInicialEntity)
    .createQueryBuilder("ficha")
    .addSelect("ficha.sinReferenciaExterna")
    .where({ id, tipo: "INICIAL" })
    .getOne();
  if (!ficha) return null;
  const seccionesGuardadas = await dataSource
    .getRepository(FichaSeccionEntity)
    .find({ where: { fichaInicialId: id }, order: { seccion: "ASC" } });
  const [datos] = await dataSource.query<Array<Record<string, unknown>>>(
    `SELECT CASE WHEN f.estado='CONFIRMADA' THEN foto.nombre_atencion ELSE b.nombre END AS "nombreCompleto",
              CASE WHEN f.estado='CONFIRMADA' THEN CASE WHEN foto.tipo_documento_atencion='DPI_CUI' THEN foto.documento_identificacion_atencion END ELSE d.numero END AS cui,
              CASE WHEN f.estado='CONFIRMADA' THEN foto.fecha_nacimiento ELSE b.fecha_nac END AS "fechaNacimiento",
              CASE WHEN f.estado='BORRADOR' AND d.id IS NOT NULL THEN 'DPI_CUI' ELSE foto.tipo_documento_atencion END AS "tipoDocumento",
              CASE WHEN foto.tipo_documento_atencion IN ('PASAPORTE','OTRO') AND (f.estado='CONFIRMADA' OR d.id IS NULL) THEN foto.documento_identificacion_atencion END AS "documentoAlternativo",
              f.acciones_iniciales[1] AS "accionesIniciales", f.otra_accion_inicial AS "otraAccionInicial",
              foto.otro_tipo_documento_atencion AS "otroTipoDocumento",
              COALESCE(d.pais_emisor_id, alternativo.pais_emisor_id)::text AS "paisEmisionId",
              origen.pais_id::text AS "paisOrigenId",
              origen.departamento_id::text AS "departamentoOrigenId",
              origen.municipio_id::text AS "municipioOrigenId",
              (CASE WHEN f.estado='CONFIRMADA' THEN foto.ocupacion_id ELSE b.ocupacion_id END)::text AS "ocupacionId",
              (CASE WHEN f.estado='CONFIRMADA' THEN foto.estado_civil_id ELSE b.estado_civil_id END)::text AS "estadoCivilId",
              (CASE WHEN f.estado='CONFIRMADA' THEN foto.nivel_estudio_id ELSE b.nivel_estudio_id END)::text AS "nivelEstudioId",
              foto.etnia_id::text AS "etniaId",
              civil.nombre AS "estadoCivilDeclarado", etnia.nombre AS "etniaDeclarada",
              ocupacion.nombre AS "ocupacionDeclarada", escolaridad.nombre AS "nivelEscolaridadDeclarado",
              foto.etnia_otra AS "otraEtnia", foto.ocupacion_otra AS "otraOcupacion",
              foto.nivel_estudio_otro AS "otroNivelEscolaridad",
              entrevistadora.nombre_entrevistadora AS entrevistador,
              b.estudia_actualmente AS "estudiaActualmente",
              b.sexo_declarado AS "sexoDeclarado",
              CASE WHEN f.estado='CONFIRMADA' THEN foto.nacionalidad_declarada ELSE b.nacionalidad_declarada END AS "nacionalidadDeclarada",
              (CASE WHEN f.estado='CONFIRMADA' THEN foto.nacionalidad_pais_id ELSE coalesce(foto.nacionalidad_pais_id,b.nacionalidad_pais_id) END)::text AS "nacionalidadPaisId",
              idioma.nombre AS "idiomaAtencion", migracion.nombre AS "estadoMigratorio",
              CASE WHEN f.estado='CONFIRMADA' THEN foto.alfabetismo ELSE b.alfabetismo END AS alfabetismo,
              f.agrede_otros_familiares AS "agredeOtrosFamiliares",
              f.en_gestacion AS "enGestacion", f.en_lactancia AS "enLactancia",
              f.familiares_agredidos AS "familiaresAgredidos",
              f.forma_agresion_familiares AS "formaAgresionFamiliares",
              f.recibio_apoyo_previo AS "recibioApoyo",
              apoyo.lugar AS "apoyoLugar", apoyo.tipo_apoyo AS "apoyoTipo",
              apoyo.fecha_inicio::text AS "apoyoFecha", apoyo.trae_denuncia AS "traeDenuncia",
              b.enfermedad_permanente AS "enfermedadPermanente",
              f.sin_discapacidad AS "sinDiscapacidad",
              b.nombre_enfermedad AS "nombreEnfermedad",
              b.tipo_tratamiento AS "tipoTratamiento",
              b.otros_padecimientos AS "otrosPadecimientos",
              residencia.pais_id::text AS "paisResidenciaId",
              residencia.departamento_id::text AS "departamentoResidenciaId",
              residencia.municipio_id::text AS "municipioResidenciaId",
              r.direccion_actual AS "direccionActual",
              r.telefono_casa AS "telefonoCasa",
              r.num_celular AS "telefonoCelular",
              r.direccion_alternativa AS "direccionAlternativa",
              r.persona_enlace AS "personaEnlace",
              r.relacion_persona_enlace AS "relacionPersonaEnlace",
              r.otra_relacion_persona_enlace AS "otraRelacionPersonaEnlace",
              r.telefono_persona_enlace AS "telefonoPersonaEnlace",
              r.celular_persona_enlace AS "celularPersonaEnlace",
              CASE WHEN r.urbano IS TRUE THEN 'URBANA'
                   WHEN r.urbano IS FALSE THEN 'RURAL' END AS "areaResidencial",
              lo.nombre AS "lugarTrabajoOEstudio",
              lo.direccion AS "direccionTrabajoOEstudio",
              lo.telefono AS "telefonoTrabajoOEstudio",
              lo.persona_contacto AS "personaContactoTrabajoOEstudio",
              lo.cargo_persona_contacto AS "cargoPersonaContacto"
       FROM new_horizons.expediente e
       JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
       JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=$2::bigint AND f.expediente_id=e.id_expediente AND f.tipo='INICIAL'
       LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
       LEFT JOIN new_horizons.estado_civil civil ON civil.estado_civil_id=CASE WHEN f.estado='CONFIRMADA' THEN foto.estado_civil_id ELSE b.estado_civil_id END
       LEFT JOIN new_horizons.etnia etnia ON etnia.etnia_id=foto.etnia_id
       LEFT JOIN new_horizons.ocupacion ocupacion ON ocupacion.ocupacion_id=CASE WHEN f.estado='CONFIRMADA' THEN foto.ocupacion_id ELSE b.ocupacion_id END
       LEFT JOIN new_horizons.nivel_estudio escolaridad ON escolaridad.nivel_estudio_id=CASE WHEN f.estado='CONFIRMADA' THEN foto.nivel_estudio_id ELSE b.nivel_estudio_id END
       LEFT JOIN new_horizons.ficha_inicial_entrevistadora entrevistadora ON entrevistadora.ficha_atencion_id=f.id_ficha_atencion
       LEFT JOIN new_horizons.idioma_atencion idioma ON idioma.idioma_atencion_id=f.idioma_atencion_id
       LEFT JOIN new_horizons.estado_migratorio migracion ON migracion.estado_migratorio_id=f.estado_migratorio_id
       LEFT JOIN new_horizons.apoyo_previo_ficha apoyo ON apoyo.ficha_atencion_id=f.id_ficha_atencion
       LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
       LEFT JOIN new_horizons.lugar_ocupacion lo ON lo.lugar_ocupacion_id=b.lugar_ocupacion_id
       LEFT JOIN new_horizons.documento_identificacion_beneficiaria d
         ON d.beneficiaria_id=b.id_beneficiaria AND d.tipo_documento='DPI_CUI'
       LEFT JOIN LATERAL (SELECT pais_emisor_id FROM new_horizons.documento_identificacion_beneficiaria
         WHERE beneficiaria_id=b.id_beneficiaria AND tipo_documento=foto.tipo_documento_atencion
           AND numero=foto.documento_identificacion_atencion ORDER BY id LIMIT 1) alternativo ON true
       CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(
         CASE WHEN f.estado='CONFIRMADA' THEN foto.pais_origen_id ELSE b.pais_origen_id END,
         CASE WHEN f.estado='CONFIRMADA' THEN foto.departamento_origen_id ELSE b.departamento_origen_id END,
         CASE WHEN f.estado='CONFIRMADA' THEN foto.municipio_origen_id ELSE b.municipio_origen_id END) origen
       CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(
         CASE WHEN f.estado='CONFIRMADA' THEN foto.pais_residencia_id ELSE r.pais_residencia_id END,
         CASE WHEN f.estado='CONFIRMADA' THEN foto.departamento_residencia_id ELSE r.departamento_residencia_id END,
         CASE WHEN f.estado='CONFIRMADA' THEN foto.municipio_residencia_id ELSE r.municipio_residencia_id END) residencia
       WHERE e.id_expediente=$1::bigint`,
    [ficha.expedienteId, ficha.id],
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
    for (const [seccion, contenido] of Object.entries(
      await leerAgresoresReferencias(dataSource.manager, ficha.id),
    ))
      contenidos.set(seccion, mezclar(seccion, contenido));
    for (const [seccion, contenido] of Object.entries(
      await leerRelacionesSociales(dataSource.manager, ficha.id),
    ))
      contenidos.set(seccion, mezclar(seccion, contenido));
    for (const [seccion, contenido] of Object.entries(
      await leerSeleccionesFicha(dataSource.manager, ficha.id),
    ))
      contenidos.set(seccion, mezclar(seccion, contenido));
    const motivos = await leerMotivosConsulta(dataSource.manager, ficha.id);
    contenidos.set(
      "motivo-consulta",
      mezclar("motivo-consulta", motivos),
    );
    contenidos.set(
      "apoyo-recibido",
      mezclar("apoyo-recibido", {
        recibioApoyo:
          datos.recibioApoyo === true
            ? "SI"
            : datos.recibioApoyo === false
              ? "NO"
              : undefined,
        lugar: datos.apoyoLugar,
        tipo: datos.apoyoTipo,
        fecha: datos.apoyoFecha,
        traeDenuncia:
          datos.traeDenuncia === true
            ? "SI"
            : datos.traeDenuncia === false
              ? "NO"
              : undefined,
      }),
    );
    contenidos.set(
      "situaciones-riesgo",
      mezclar("situaciones-riesgo", {
        ...(await leerRiesgoFicha(dataSource.manager, ficha.id)),
        agredeOtrosFamiliares:
          datos.agredeOtrosFamiliares === true
            ? "SI"
            : datos.agredeOtrosFamiliares === false
              ? "NO"
              : undefined,
        familiaresAgredidos: datos.familiaresAgredidos,
        formaAgresionFamiliares: datos.formaAgresionFamiliares,
      }),
    );
    contenidos.set(
      "identificacion",
      mezclar("identificacion", {
        nombreCompleto: datos.nombreCompleto,
        tipoDocumento: datos.tipoDocumento,
        documentoAlternativo: datos.documentoAlternativo,
        otroTipoDocumento: datos.otroTipoDocumento,
        cui: datos.cui,
        fechaNacimiento: datos.fechaNacimiento,
        paisEmisionId: datos.paisEmisionId,
        paisOrigenId: datos.paisOrigenId,
        departamentoOrigenId: datos.departamentoOrigenId,
        municipioOrigenId: datos.municipioOrigenId,
        sexoDeclarado: datos.sexoDeclarado,
        nacionalidadDeclarada: datos.nacionalidadDeclarada,
        nacionalidadPaisId: datos.nacionalidadPaisId,
        idiomaAtencion: datos.idiomaAtencion,
        estadoMigratorio: datos.estadoMigratorio,
      }),
    );
    contenidos.set(
      "residencia",
      mezclar("residencia", {
        ...(await leerCategoriasFicha(dataSource.manager, ficha.id)),
        paisResidenciaId: datos.paisResidenciaId,
        departamentoResidenciaId: datos.departamentoResidenciaId,
        municipioResidenciaId: datos.municipioResidenciaId,
        direccionActual: datos.direccionActual,
        telefonoCasa: datos.telefonoCasa,
        telefonoCelular: datos.telefonoCelular,
        direccionAlternativa: datos.direccionAlternativa,
        personaEnlace: datos.personaEnlace,
        relacionPersonaEnlace: datos.relacionPersonaEnlace,
        otraRelacionPersonaEnlace: datos.otraRelacionPersonaEnlace,
        telefonoPersonaEnlace: datos.telefonoPersonaEnlace,
        celularPersonaEnlace: datos.celularPersonaEnlace,
        areaResidencial: datos.areaResidencial,
      }),
    );
    contenidos.set(
      "datos-generales",
      mezclar("datos-generales", {
        estadoCivilDeclarado: datos.estadoCivilDeclarado,
        etniaDeclarada: datos.etniaDeclarada,
        ocupacionDeclarada: datos.ocupacionDeclarada,
        nivelEscolaridadDeclarado: datos.nivelEscolaridadDeclarado,
        etniaId: datos.etniaId,
        otraEtnia: datos.otraEtnia,
        otraOcupacion: datos.otraOcupacion,
        otroNivelEscolaridad: datos.otroNivelEscolaridad,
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
        enGestacion:
          datos.enGestacion === true
            ? "GESTACION"
            : datos.enLactancia === true
              ? "LACTANCIA"
              : datos.enGestacion === false && datos.enLactancia === false
                ? "NINGUNA"
                : undefined,
        enfermedadPermanente: datos.enfermedadPermanente,
        tiposDiscapacidad: datos.sinDiscapacidad === true ? ["Ninguna"] : undefined,
        nombreEnfermedad: datos.nombreEnfermedad,
        tipoTratamiento: datos.tipoTratamiento,
        otrosPadecimientos: datos.otrosPadecimientos,
      }),
    );
    contenidos.set(
      "observaciones",
      mezclar("observaciones", { entrevistador: datos.entrevistador }),
    );
  }
  if (datos) contenidos.set("seguimiento", mezclar("seguimiento", { accionesIniciales: datos.accionesIniciales, otraAccionInicial: datos.otraAccionInicial }));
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
