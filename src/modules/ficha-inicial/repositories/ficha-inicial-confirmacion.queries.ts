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
  detalle: Record<string, unknown>;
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
            ne.nombre AS nivel,o.nombre AS ocupacion,coalesce(s.contenido,'{}'::jsonb) AS detalle
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente ex ON ex.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=ex.beneficiaria_id
     LEFT JOIN new_horizons.etnia et ON et.etnia_id=b.etnia_id
     LEFT JOIN new_horizons.nivel_estudio ne ON ne.nivel_estudio_id=b.nivel_estudio_id
     LEFT JOIN new_horizons.ocupacion o ON o.ocupacion_id=b.ocupacion_id
     LEFT JOIN new_horizons.ficha_atencion_seccion s
       ON s.ficha_atencion_id=f.id_ficha_atencion AND s.seccion='datos-generales'
     WHERE f.id_ficha_atencion=$1::bigint`,
    [id],
  );
  return [
    ...(!datos?.estadoCivilId ? ["datos-generales.estadoCivilId"] : []),
    ...(!datos?.etniaId ? ["datos-generales.etniaId"] : []),
    ...(!datos?.ocupacionId ? ["datos-generales.ocupacionId"] : []),
    ...(datos?.ocupacion === "Otra" &&
    !(
      typeof datos.detalle.otraOcupacion === "string" &&
      datos.detalle.otraOcupacion.trim()
    )
      ? ["datos-generales.otraOcupacion"]
      : []),
    ...(!datos?.nivelEstudioId ? ["datos-generales.nivelEstudioId"] : []),
    ...(!datos?.nacionalidadPaisId
      ? ["identificacion.nacionalidadPaisId"]
      : []),
    ...(!datos?.fechaNacimiento ? ["identificacion.fechaNacimiento"] : []),
    ...(datos?.etnia === "Otra" &&
    !(
      typeof datos.detalle.otraEtnia === "string" &&
      datos.detalle.otraEtnia.trim()
    )
      ? ["datos-generales.otraEtnia"]
      : []),
    ...(datos?.nivel === "Otros" &&
    !(
      typeof datos.detalle.otroNivelEscolaridad === "string" &&
      datos.detalle.otroNivelEscolaridad.trim()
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
       pais_residencia_id,departamento_residencia_id,municipio_residencia_id
     )
     SELECT f.id_ficha_atencion,b.fecha_nac,b.estado_civil_id,b.nivel_estudio_id,
            b.alfabetismo,b.ocupacion_id,CASE WHEN o.nombre='Otra' THEN s.contenido->>'otraOcupacion' END,b.etnia_id,b.nacionalidad_pais_id,
            b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id,
            r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     LEFT JOIN new_horizons.ocupacion o ON o.ocupacion_id=b.ocupacion_id
     LEFT JOIN new_horizons.ficha_atencion_seccion s ON s.ficha_atencion_id=f.id_ficha_atencion AND s.seccion='datos-generales'
     LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
     WHERE f.id_ficha_atencion=$1::bigint AND f.tipo='INICIAL'
     RETURNING id::text`,
    [id],
  );
  if (creadas.length !== 1)
    throw new Error(
      "No se pudo capturar la fotografía demográfica de la ficha.",
    );
  await manager.query(
    `INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle)
     SELECT $2::bigint,c.categoria_codigo,c.detalle
     FROM new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
     JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
     JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
     JOIN new_horizons.area_residencial_categoria c ON c.residencia_id=r.id_residencia
     WHERE f.id_ficha_atencion=$1::bigint AND c.activo`,
    [id, creadas[0].id],
  );
}
