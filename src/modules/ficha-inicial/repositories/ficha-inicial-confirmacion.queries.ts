import { EntityManager } from "typeorm";

interface DatosReporteria {
  estadoCivilId: string | null;
  etniaId: string | null;
  ocupacionId: string | null;
  nivelEstudioId: string | null;
  nacionalidadPaisId: string | null;
  fechaNacimiento: string | null;
  etnia: string | null;
  nivel: string | null;
  ocupacion: string | null;
  otraOcupacion: string | null;
  otraEtnia: string | null;
  otroNivelEscolaridad: string | null;
}

/** Identifica campos normalizados pendientes antes de confirmar la ficha. */
export async function obtenerCamposReporteriaIncompletos(
  manager: EntityManager,
  id: string,
) {
  const [datos] = await manager.query<DatosReporteria[]>(
    `SELECT b.estado_civil_id::text AS "estadoCivilId",b.etnia_id::text AS "etniaId",
            b.ocupacion_id::text AS "ocupacionId",b.nivel_estudio_id::text AS "nivelEstudioId",
            b.nacionalidad_pais_id::text AS "nacionalidadPaisId",b.fecha_nac::text AS "fechaNacimiento",et.nombre AS etnia,
            ne.nombre AS nivel,o.nombre AS ocupacion,
            foto.ocupacion_otra AS "otraOcupacion",foto.etnia_otra AS "otraEtnia",
            foto.nivel_estudio_otro AS "otroNivelEscolaridad"
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente ex ON ex.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=ex.beneficiaria_id
     LEFT JOIN new_horizons.etnia et ON et.etnia_id=b.etnia_id
     LEFT JOIN new_horizons.nivel_estudio ne ON ne.nivel_estudio_id=b.nivel_estudio_id
     LEFT JOIN new_horizons.ocupacion o ON o.ocupacion_id=b.ocupacion_id
     LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto
       ON foto.ficha_atencion_id=f.id_ficha_atencion
     WHERE f.id_ficha_atencion=$1::bigint`,
    [id],
  );
  return [
    ...(!datos?.estadoCivilId ? ["datos-generales.estadoCivilId"] : []),
    ...(!datos?.etniaId ? ["datos-generales.etniaId"] : []),
    ...(!datos?.ocupacionId ? ["datos-generales.ocupacionId"] : []),
    ...(datos?.ocupacion === "Otra" &&
    !(typeof datos.otraOcupacion === "string" && datos.otraOcupacion.trim())
      ? ["datos-generales.otraOcupacion"]
      : []),
    ...(!datos?.nivelEstudioId ? ["datos-generales.nivelEstudioId"] : []),
    ...(!datos?.nacionalidadPaisId
      ? ["identificacion.nacionalidadPaisId"]
      : []),
    ...(!datos?.fechaNacimiento ? ["identificacion.fechaNacimiento"] : []),
    ...(datos?.etnia === "Otra" &&
    !(typeof datos.otraEtnia === "string" && datos.otraEtnia.trim())
      ? ["datos-generales.otraEtnia"]
      : []),
    ...(datos?.nivel === "Otros" &&
    !(
      typeof datos.otroNivelEscolaridad === "string" &&
      datos.otroNivelEscolaridad.trim()
    )
      ? ["datos-generales.otroNivelEscolaridad"]
      : []),
  ];
}

/** Captura el perfil en la misma transacción que confirma la ficha. */
export async function crearFotoDemografica(manager: EntityManager, id: string) {
  const creadas = await manager.query<Array<{ id: string }>>(
    `INSERT INTO new_horizons.ficha_atencion_foto_demografica (
       ficha_atencion_id,fecha_nacimiento,estado_civil_id,nivel_estudio_id,
       alfabetismo,ocupacion_id,ocupacion_otra,etnia_id,nacionalidad_pais_id,
       pais_origen_id,departamento_origen_id,municipio_origen_id,
       pais_residencia_id,departamento_residencia_id,municipio_residencia_id,
       nombre_atencion,nacionalidad_declarada,tipo_documento_atencion,
       documento_identificacion_atencion,otro_tipo_documento_atencion
     )
     SELECT f.id_ficha_atencion,b.fecha_nac,b.estado_civil_id,b.nivel_estudio_id,
            b.alfabetismo,b.ocupacion_id,foto.ocupacion_otra,b.etnia_id,b.nacionalidad_pais_id,
            b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id,
            r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id,
            b.nombre,b.nacionalidad_declarada,documento.tipo_documento,documento.numero,
            documento.otro_tipo_documento
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
     LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
     LEFT JOIN LATERAL (
       SELECT tipo_documento,numero,otro_tipo_documento
       FROM new_horizons.v_documentos_beneficiaria_priorizados
       WHERE beneficiaria_id=b.id_beneficiaria ORDER BY prioridad,id LIMIT 1
     ) documento ON true
     WHERE f.id_ficha_atencion=$1::bigint AND f.tipo='INICIAL'
     ON CONFLICT (ficha_atencion_id) DO UPDATE SET
       fecha_nacimiento=EXCLUDED.fecha_nacimiento,estado_civil_id=EXCLUDED.estado_civil_id,
       nivel_estudio_id=EXCLUDED.nivel_estudio_id,alfabetismo=EXCLUDED.alfabetismo,
       ocupacion_id=EXCLUDED.ocupacion_id,etnia_id=EXCLUDED.etnia_id,
       nacionalidad_pais_id=EXCLUDED.nacionalidad_pais_id,
       pais_origen_id=EXCLUDED.pais_origen_id,departamento_origen_id=EXCLUDED.departamento_origen_id,
       municipio_origen_id=EXCLUDED.municipio_origen_id,pais_residencia_id=EXCLUDED.pais_residencia_id,
       departamento_residencia_id=EXCLUDED.departamento_residencia_id,
       municipio_residencia_id=EXCLUDED.municipio_residencia_id,
       nombre_atencion=EXCLUDED.nombre_atencion,nacionalidad_declarada=EXCLUDED.nacionalidad_declarada,
       tipo_documento_atencion=EXCLUDED.tipo_documento_atencion,
       documento_identificacion_atencion=EXCLUDED.documento_identificacion_atencion,
       otro_tipo_documento_atencion=EXCLUDED.otro_tipo_documento_atencion
     RETURNING id::text`,
    [id],
  );
  if (creadas.length !== 1)
    throw new Error(
      "No se pudo capturar la fotografía demográfica de la ficha.",
    );
  await manager.query(
    `UPDATE new_horizons.foto_categoria_residencial SET activo=false
     WHERE foto_demografica_id=$1::bigint AND activo`,
    [creadas[0].id],
  );
  await manager.query(
    `INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle)
     SELECT $2::bigint,c.categoria_codigo,c.detalle
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
     JOIN new_horizons.area_residencial_categoria c ON c.residencia_id=r.id_residencia
     WHERE f.id_ficha_atencion=$1::bigint AND c.activo
     ON CONFLICT (foto_demografica_id,categoria_codigo) DO UPDATE SET
       detalle=EXCLUDED.detalle,activo=true`,
    [id, creadas[0].id],
  );
  await manager.query(
    `UPDATE new_horizons.foto_discapacidad SET activo=false
     WHERE foto_demografica_id=$1::bigint AND activo`,
    [creadas[0].id],
  );
  await manager.query(
    `INSERT INTO new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id,detalle_otra)
     SELECT $2::bigint,d.tipo_discapacidad_id,d.detalle_otra
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria_discapacidad d ON d.beneficiaria_id=e.beneficiaria_id
     WHERE f.id_ficha_atencion=$1::bigint AND d.activo
       AND NOT EXISTS(SELECT 1 FROM new_horizons.foto_discapacidad fd
         WHERE fd.foto_demografica_id=$2::bigint AND fd.tipo_discapacidad_id=d.tipo_discapacidad_id)`,
    [id, creadas[0].id],
  );
  await manager.query(
    `UPDATE new_horizons.foto_discapacidad fd SET activo=true,detalle_otra=d.detalle_otra
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria_discapacidad d ON d.beneficiaria_id=e.beneficiaria_id AND d.activo
     WHERE f.id_ficha_atencion=$1::bigint AND fd.foto_demografica_id=$2::bigint
       AND fd.tipo_discapacidad_id=d.tipo_discapacidad_id`,
    [id, creadas[0].id],
  );
}
