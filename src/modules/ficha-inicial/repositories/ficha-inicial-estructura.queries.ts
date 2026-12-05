import { EntityManager } from "typeorm";

import { FichaInicialEntity } from "../entities/ficha-inicial.entity";

/** Traslada a columnas normalizadas los campos estructurados de una página. */
export async function aplicarDatosEstructurados(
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
      tipoDocumento,
      documentoAlternativo,
      otroTipoDocumento,
      fechaNacimiento,
      paisEmisionId,
      paisOrigenId,
      departamentoOrigenId,
      municipioOrigenId,
      nacionalidadPaisId,
      personaAcompanante,
      parentescoAcompanante,
      otroParentescoAcompanante,
      cuiAcompanante,
      consideracionEdad,
      ...exclusivo
    } = contenido;
    const paisGuardado =
      municipioOrigenId || departamentoOrigenId ? null : (paisOrigenId ?? null);
    const departamentoGuardado = municipioOrigenId
      ? null
      : (departamentoOrigenId ?? null);
    await manager.query(
      `UPDATE new_horizons.beneficiaria SET nombre=COALESCE($2,nombre),
       fecha_nac=COALESCE($3::date,fecha_nac),pais_origen_id=$4::bigint,
       departamento_origen_id=$5::bigint,municipio_origen_id=$6::bigint,
       nacionalidad_pais_id=COALESCE($7::bigint,nacionalidad_pais_id)
       WHERE id_beneficiaria=$1::bigint`,
      [
        beneficiariaId,
        nombreCompleto ?? null,
        fechaNacimiento ?? null,
        paisGuardado,
        departamentoGuardado,
        municipioOrigenId ?? null,
        nacionalidadPaisId ?? null,
      ],
    );
    const numeroDocumento =
      tipoDocumento === "DPI_CUI" ? cui : documentoAlternativo;
    if (
      ["DPI_CUI", "PASAPORTE", "OTRO"].includes(String(tipoDocumento)) &&
      typeof numeroDocumento === "string" &&
      numeroDocumento.trim()
    ) {
      await manager.query(
        `INSERT INTO new_horizons.documento_identificacion_beneficiaria
          (beneficiaria_id,tipo_documento,numero,otro_tipo_documento,pais_emisor_id)
         VALUES ($1::bigint,$2,$3,$4,$5::bigint)
         ON CONFLICT (beneficiaria_id,tipo_documento,numero) DO UPDATE SET
           otro_tipo_documento=EXCLUDED.otro_tipo_documento,
           pais_emisor_id=EXCLUDED.pais_emisor_id`,
        [
          beneficiariaId,
          tipoDocumento,
          tipoDocumento === "DPI_CUI"
            ? numeroDocumento.replace(/\D/g, "")
            : numeroDocumento.trim(),
          tipoDocumento === "OTRO" ? (otroTipoDocumento ?? null) : null,
          paisEmisionId ?? null,
        ],
      );
    }
    if (
      personaAcompanante !== undefined ||
      parentescoAcompanante !== undefined ||
      cuiAcompanante !== undefined ||
      otroParentescoAcompanante !== undefined
    ) {
      await manager.query(
        `INSERT INTO new_horizons.acompanante_ficha_inicial
          (ficha_atencion_id,nombre,dpi,parentesco_codigo,otro_parentesco)
         VALUES ($1::bigint,$2,$3,$4,$5)
         ON CONFLICT (ficha_atencion_id) DO UPDATE SET
           nombre=EXCLUDED.nombre,dpi=EXCLUDED.dpi,
           parentesco_codigo=EXCLUDED.parentesco_codigo,
           otro_parentesco=EXCLUDED.otro_parentesco`,
        [
          ficha.id,
          personaAcompanante || null,
          typeof cuiAcompanante === "string"
            ? cuiAcompanante.replace(/\D/g, "") || null
            : null,
          parentescoAcompanante || null,
          parentescoAcompanante === "OTRO"
            ? otroParentescoAcompanante || null
            : null,
        ],
      );
    }
    if (consideracionEdad === "MENOR" || consideracionEdad === "MAYOR") {
      await manager
        .getRepository(FichaInicialEntity)
        .update({ id: ficha.id }, { consideracionEdad });
    }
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
      relacionPersonaEnlace,
      telefonoCasa,
      telefonoPersonaEnlace,
      celularPersonaEnlace,
      coloniaBarrio,
      asentamientoZona,
      aldea,
      caserio,
      canton,
      otroDetalleResidencial,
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
      `UPDATE new_horizons.residencia SET direccion_actual=COALESCE($2,direccion_actual),num_celular=COALESCE($3,num_celular),direccion_alternativa=COALESCE($4,direccion_alternativa),persona_enlace=COALESCE($5,persona_enlace),relacion_persona_enlace=COALESCE($6,relacion_persona_enlace),urbano=COALESCE($7,urbano),pais_residencia_id=$8::bigint,departamento_residencia_id=$9::bigint,municipio_residencia_id=$10::bigint,telefono_casa=COALESCE($11,telefono_casa),telefono_persona_enlace=COALESCE($12,telefono_persona_enlace),celular_persona_enlace=COALESCE($13,celular_persona_enlace) WHERE id_residencia=$1::bigint`,
      [
        residenciaId,
        direccionActual ?? null,
        telefonoCelular ?? null,
        direccionAlternativa ?? null,
        persona.nombreCompleto ?? personaEnlace ?? null,
        persona.relacion ?? relacionPersonaEnlace ?? null,
        areaResidencial === "URBANA"
          ? true
          : areaResidencial === "RURAL"
            ? false
            : null,
        municipioResidenciaId || departamentoResidenciaId
          ? null
          : (paisResidenciaId ?? null),
        municipioResidenciaId ? null : (departamentoResidenciaId ?? null),
        municipioResidenciaId ?? null,
        telefonoCasa ?? null,
        telefonoPersonaEnlace ?? null,
        celularPersonaEnlace ?? null,
      ],
    );
    const categorias = [
      ["COLONIA", coloniaBarrio],
      ["ASENTAMIENTO", asentamientoZona],
      ["ALDEA", aldea],
      ["CASERIO", caserio],
      ["CANTON", canton],
      ["OTRO", otroDetalleResidencial],
    ] as const;
    for (const [codigo, detalle] of categorias) {
      if (detalle === undefined) continue;
      if (typeof detalle !== "string" || !detalle.trim()) {
        await manager.query(
          `UPDATE new_horizons.area_residencial_categoria SET activo=false
           WHERE residencia_id=$1::bigint AND categoria_codigo=$2 AND activo`,
          [residenciaId, codigo],
        );
      } else {
        await manager.query(
          `INSERT INTO new_horizons.area_residencial_categoria
            (residencia_id,categoria_codigo,detalle)
           VALUES ($1::bigint,$2,$3)
           ON CONFLICT (residencia_id,categoria_codigo) DO UPDATE SET
             detalle=EXCLUDED.detalle,activo=true`,
          [residenciaId, codigo, detalle.trim()],
        );
      }
    }
    resultado.residencia = exclusivo;
  }

  if (pagina === "datos-salud") {
    const datos = resultado["datos-generales"] ?? {};
    const salud = resultado.salud ?? {};
    const {
      ocupacionId,
      estadoCivilId,
      nivelEstudioId,
      etniaId,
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
      enGestacion,
      enfermedadPermanente,
      nombreEnfermedad,
      tipoTratamiento,
      otrosPadecimientos,
      ...saludExclusiva
    } = salud;
    if (typeof enGestacion === "string" && enGestacion !== "") {
      await manager.query(
        `UPDATE new_horizons.ficha_atencion SET en_gestacion=$2,en_lactancia=$3
         WHERE id_ficha_atencion=$1::bigint`,
        [ficha.id, enGestacion === "GESTACION", enGestacion === "LACTANCIA"],
      );
    }
    await manager.query(
      `UPDATE new_horizons.beneficiaria SET ocupacion_id=COALESCE($2::bigint,ocupacion_id),estado_civil_id=COALESCE($3::bigint,estado_civil_id),nivel_estudio_id=COALESCE($4::bigint,nivel_estudio_id),estudia_actualmente=COALESCE($5::boolean,estudia_actualmente),alfabetismo=COALESCE($6::boolean,alfabetismo),enfermedad_permanente=COALESCE($7::boolean,enfermedad_permanente),nombre_enfermedad=COALESCE($8,nombre_enfermedad),tipo_tratamiento=COALESCE($9,tipo_tratamiento),otros_padecimientos=COALESCE($10,otros_padecimientos),etnia_id=COALESCE($11::bigint,etnia_id) WHERE id_beneficiaria=$1::bigint`,
      [
        beneficiariaId,
        ocupacionId ?? null,
        estadoCivilId ?? null,
        nivelEstudioId ?? null,
        estudiaActualmente === "SI"
          ? true
          : estudiaActualmente === "NO"
            ? false
            : typeof estudiaActualmente === "boolean"
              ? estudiaActualmente
              : null,
        typeof alfabetismo === "boolean" ? alfabetismo : null,
        typeof enfermedadPermanente === "boolean" ? enfermedadPermanente : null,
        nombreEnfermedad ?? null,
        tipoTratamiento ?? null,
        otrosPadecimientos ?? null,
        etniaId ?? null,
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
    resultado["datos-generales"] = datosExclusivos;
    resultado.salud = saludExclusiva;
  }
  return resultado;
}
