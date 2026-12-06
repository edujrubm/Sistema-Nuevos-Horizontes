import { EntityManager } from "typeorm";

import { FichaInicialEntity } from "../entities/ficha-inicial.entity";

const comoLista = (valor: unknown): string[] =>
  Array.isArray(valor)
    ? valor.filter((item): item is string => typeof item === "string")
    : [];

const comoBooleano = (valor: unknown): boolean | null => {
  if (valor === true || valor === "true" || valor === "SI") return true;
  if (valor === false || valor === "false" || valor === "NO") return false;
  return null;
};

/** Activa la selección vigente e inactiva relaciones retiradas sin borrar historia. */
async function sincronizarCatalogo(
  manager: EntityManager,
  fichaId: string,
  tablaRelacion: string,
  columnaRelacion: string,
  tablaCatalogo: string,
  columnaId: string,
  columnaNombre: string,
  seleccion: string[],
) {
  await manager.query(
    `UPDATE new_horizons.${tablaRelacion} SET activo=false
     WHERE ficha_atencion_id=$1::bigint AND activo`,
    [fichaId],
  );
  if (!seleccion.length) return;
  const nombres = seleccion.map((item) =>
    item.trim().toLocaleLowerCase("es-GT"),
  );
  await manager.query(
    `UPDATE new_horizons.${tablaRelacion} r SET activo=true
     FROM new_horizons.${tablaCatalogo} c
     WHERE r.ficha_atencion_id=$1::bigint AND r.${columnaRelacion}=c.${columnaId}
       AND lower(btrim(c.${columnaNombre}))=ANY($2::text[])`,
    [fichaId, nombres],
  );
  await manager.query(
    `INSERT INTO new_horizons.${tablaRelacion}
       (ficha_atencion_id,${columnaRelacion},activo)
     SELECT $1::bigint,c.${columnaId},true
     FROM new_horizons.${tablaCatalogo} c
     WHERE lower(btrim(c.${columnaNombre}))=ANY($2::text[])
       AND NOT EXISTS (
         SELECT 1 FROM new_horizons.${tablaRelacion} r
         WHERE r.ficha_atencion_id=$1::bigint AND r.${columnaRelacion}=c.${columnaId}
       )`,
    [fichaId, nombres],
  );
}

/** Persiste familia, violencia, riesgo, referencias y cierre fuera de JSONB. */
export async function aplicarRelacionesComplementarias(
  manager: EntityManager,
  ficha: FichaInicialEntity,
  pagina: string,
  resultado: Record<string, Record<string, unknown>>,
) {
  if (pagina === "familia") {
    const contenido = resultado.agresores ?? {};
    const {
      nombre,
      edad,
      tipoDocumento,
      cuiPasaporte,
      otroTipoDocumento,
      ocupacion,
      ingresoMensual,
      lugarTrabajo,
      horarioInicio,
      horarioFin,
      telefono,
      direccion,
      conocimientoViolenciaSexual,
      relacionParentesco,
      ...exclusivo
    } = contenido;
    if (typeof nombre === "string" && nombre.trim()) {
      const documento =
        typeof cuiPasaporte === "string"
          ? tipoDocumento === "DPI_CUI"
            ? cuiPasaporte.replace(/\D/g, "")
            : cuiPasaporte.trim()
          : null;
      const [existente] = await manager.query<
        Array<{ agresorId: string; personaId: string }>
      >(
        `SELECT a.agresor_id::text AS "agresorId",a.persona_id::text AS "personaId"
         FROM new_horizons.agresores_ficha_atencion af
         JOIN new_horizons.agresor a ON a.agresor_id=af.id_agresor
         WHERE af.ficha_atencion_id=$1::bigint AND af.activo
         ORDER BY a.agresor_id LIMIT 1`,
        [ficha.id],
      );
      let personaId = existente?.personaId;
      let agresorId = existente?.agresorId;
      if (!personaId && documento) {
        const [identidad] = await manager.query<Array<{ id: string }>>(
          `SELECT id::text FROM new_horizons.persona_relacionada
           WHERE tipo_documento=$1 AND cui=$2 ORDER BY id LIMIT 1`,
          [tipoDocumento ?? null, documento],
        );
        personaId = identidad?.id;
      }
      if (!personaId) {
        const [identidad] = await manager.query<Array<{ id: string }>>(
          `INSERT INTO new_horizons.persona_relacionada
            (nombre,cui,tipo_documento,otro_tipo_documento,telefono,direccion)
           VALUES($1,$2,$3,$4,$5,$6) RETURNING id::text`,
          [
            nombre.trim(),
            documento,
            documento ? (tipoDocumento ?? null) : null,
            tipoDocumento === "OTRO" ? (otroTipoDocumento ?? null) : null,
            telefono ?? null,
            direccion ?? null,
          ],
        );
        personaId = identidad.id;
      }
      if (!agresorId) {
        const [agresor] = await manager.query<Array<{ id: string }>>(
          `INSERT INTO new_horizons.agresor(persona_id)
           VALUES($1::bigint) ON CONFLICT (persona_id) DO UPDATE SET persona_id=EXCLUDED.persona_id
           RETURNING agresor_id::text AS id`,
          [personaId],
        );
        agresorId = agresor.id;
      }
      await manager.query(
        `INSERT INTO new_horizons.agresores_ficha_atencion
          (id_agresor,ficha_atencion_id,relacion_agresor_id,detalle_otra_relacion,
           nombre_atencion,tipo_documento_atencion,documento_atencion,otro_tipo_documento_atencion,
           edad_atencion,ocupacion_atencion,lugar_trabajo_atencion,ingreso_mensual_atencion,
           conocimiento_violencia_sexual_atencion,horario_inicio_atencion,horario_fin_atencion,
           telefono_atencion,direccion_atencion,activo)
         VALUES($1::bigint,$2::bigint,
           COALESCE((SELECT relacion_agresor_id FROM new_horizons.relacion_agresor
             WHERE lower(nombre)=lower($3) OR lower(codigo)=lower($3) LIMIT 1),
             (SELECT relacion_agresor_id FROM new_horizons.relacion_agresor WHERE codigo='OTRA')),
           CASE WHEN NOT EXISTS(SELECT 1 FROM new_horizons.relacion_agresor
             WHERE lower(nombre)=lower($3) OR lower(codigo)=lower($3)) THEN $3 END,
           $4,$5,$6,$7,$8::smallint,$9,$10,$11::numeric,$12,$13::time,$14::time,$15,$16,true)
         ON CONFLICT (id_agresor,ficha_atencion_id) DO UPDATE SET
           relacion_agresor_id=EXCLUDED.relacion_agresor_id,
           detalle_otra_relacion=EXCLUDED.detalle_otra_relacion,nombre_atencion=EXCLUDED.nombre_atencion,
           tipo_documento_atencion=EXCLUDED.tipo_documento_atencion,documento_atencion=EXCLUDED.documento_atencion,
           otro_tipo_documento_atencion=EXCLUDED.otro_tipo_documento_atencion,edad_atencion=EXCLUDED.edad_atencion,
           ocupacion_atencion=EXCLUDED.ocupacion_atencion,lugar_trabajo_atencion=EXCLUDED.lugar_trabajo_atencion,
           ingreso_mensual_atencion=EXCLUDED.ingreso_mensual_atencion,
           conocimiento_violencia_sexual_atencion=EXCLUDED.conocimiento_violencia_sexual_atencion,
           horario_inicio_atencion=EXCLUDED.horario_inicio_atencion,horario_fin_atencion=EXCLUDED.horario_fin_atencion,
           telefono_atencion=EXCLUDED.telefono_atencion,direccion_atencion=EXCLUDED.direccion_atencion,activo=true`,
        [
          agresorId,
          ficha.id,
          relacionParentesco ?? "OTRA",
          nombre.trim(),
          documento ? (tipoDocumento ?? null) : null,
          documento,
          tipoDocumento === "OTRO" ? (otroTipoDocumento ?? null) : null,
          edad ?? null,
          ocupacion ?? null,
          lugarTrabajo ?? null,
          ingresoMensual ?? null,
          conocimientoViolenciaSexual ?? null,
          horarioInicio ?? null,
          horarioFin ?? null,
          telefono ?? null,
          direccion ?? null,
        ],
      );
    }
    resultado.agresores = exclusivo;
  }

  if (pagina === "violencia") {
    const motivo = resultado["motivo-consulta"] ?? {};
    const violencia = resultado["tipos-violencia"] ?? {};
    const objetos = resultado["objetos-agresion"] ?? {};
    const { seleccion: motivos, ...motivoNarrativo } = motivo;
    const { seleccion: violencias, otra: otraViolencia } = violencia;
    const { seleccion: objetosSeleccionados, otra: otroObjeto } = objetos;
    await sincronizarCatalogo(
      manager,
      ficha.id,
      "ficha_atencion_motivo_consulta",
      "motivo_consulta_id",
      "motivo_consulta",
      "motivo_consulta_id",
      "nombre",
      comoLista(motivos),
    );
    await sincronizarCatalogo(
      manager,
      ficha.id,
      "ficha_atencion_tipo_violencia",
      "tipo_violencia_id",
      "tipo_violencia",
      "tipo_violencia_id",
      "tipo",
      comoLista(violencias),
    );
    await sincronizarCatalogo(
      manager,
      ficha.id,
      "ficha_atencion_objeto_agresion",
      "objeto_agresor_id",
      "objeto_agresor",
      "objeto_agresor_id",
      "nombre",
      comoLista(objetosSeleccionados),
    );
    await manager.query(
      `UPDATE new_horizons.ficha_violencia_otra SET activo=false WHERE ficha_atencion_id=$1::bigint AND activo`,
      [ficha.id],
    );
    await manager.query(
      `UPDATE new_horizons.ficha_objeto_otro SET activo=false WHERE ficha_atencion_id=$1::bigint AND activo`,
      [ficha.id],
    );
    if (typeof otraViolencia === "string" && otraViolencia.trim()) {
      await manager.query(
        `INSERT INTO new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion)
         SELECT $1::bigint,tipo_violencia_id,$2 FROM new_horizons.tipo_violencia WHERE es_otro`,
        [ficha.id, otraViolencia.trim()],
      );
    }
    if (typeof otroObjeto === "string" && otroObjeto.trim()) {
      await manager.query(
        `INSERT INTO new_horizons.ficha_objeto_otro(ficha_atencion_id,objeto_agresor_id,descripcion)
         SELECT $1::bigint,objeto_agresor_id,$2 FROM new_horizons.objeto_agresor WHERE es_otro`,
        [ficha.id, otroObjeto.trim()],
      );
    }
    resultado["motivo-consulta"] = motivoNarrativo;
    resultado["tipos-violencia"] = {};
    resultado["objetos-agresion"] = {};
  }

  if (pagina === "riesgo") {
    const contenido = resultado["situaciones-riesgo"] ?? {};
    const {
      factores,
      otraSituacion,
      tiempoEmbarazo: _tiempoEmbarazo,
      tiempoAgresion,
      otroPeriodo,
      vinculosAgresores: _vinculosAgresores,
      otroVinculoAgresor: _otroVinculoAgresor,
      agredeOtrosFamiliares,
      familiaresAgredidos,
      formaAgresionFamiliares,
      ...exclusivo
    } = contenido;
    await sincronizarCatalogo(
      manager,
      ficha.id,
      "ficha_atencion_sit_riesgo",
      "situacion_riesgo_id",
      "situacion_riesgo",
      "situacion_riesgo_id",
      "nombre",
      comoLista(factores),
    );
    await manager.query(
      `UPDATE new_horizons.ficha_atencion SET
         duracion_agresion_id=(SELECT duracion_agresion_id FROM new_horizons.duracion_agresion
           WHERE lower(nombre)=lower($2) LIMIT 1),
         detalle_otra_duracion_agresion=CASE WHEN lower($2)='otro' THEN NULLIF(btrim($3),'') END,
         agrede_otros_familiares=$4::boolean,familiares_agredidos=$5,forma_agresion_familiares=$6
       WHERE id_ficha_atencion=$1::bigint`,
      [
        ficha.id,
        tiempoAgresion ?? null,
        otroPeriodo ?? null,
        comoBooleano(agredeOtrosFamiliares),
        familiaresAgredidos ?? null,
        formaAgresionFamiliares ?? null,
      ],
    );
    await manager.query(
      `UPDATE new_horizons.ficha_riesgo_otro SET activo=false WHERE ficha_atencion_id=$1::bigint AND activo`,
      [ficha.id],
    );
    if (typeof otraSituacion === "string" && otraSituacion.trim()) {
      await manager.query(
        `INSERT INTO new_horizons.ficha_riesgo_otro(ficha_atencion_id,situacion_riesgo_id,descripcion)
         SELECT $1::bigint,situacion_riesgo_id,$2 FROM new_horizons.situacion_riesgo WHERE es_otro`,
        [ficha.id, otraSituacion.trim()],
      );
    }
    resultado["situaciones-riesgo"] = exclusivo;
  }

  if (pagina === "referencias") {
    const referencias = resultado.referencias ?? {};
    const apoyo = resultado["apoyo-recibido"] ?? {};
    const { origen, referenciasInternas, ...referenciaExclusiva } = referencias;
    const {
      recibioApoyo,
      lugar,
      tipo,
      fecha,
      fechaFin,
      traeDenuncia,
      externas,
      ...apoyoExclusivo
    } = apoyo;
    await manager.query(
      `UPDATE new_horizons.ficha_atencion SET
         origen_referencia_id=(SELECT origen_referencia_id FROM new_horizons.origen_referencia
           WHERE lower(nombre)=lower($2) LIMIT 1),
         recibio_apoyo_previo=$3::boolean,
         sin_referencia_externa=$4::boolean
       WHERE id_ficha_atencion=$1::bigint`,
      [
        ficha.id,
        origen ?? null,
        comoBooleano(recibioApoyo),
        comoLista(externas).includes("Ninguna")
          ? true
          : Array.isArray(externas)
            ? false
            : null,
      ],
    );
    if (recibioApoyo !== undefined) {
      await manager.query(
        `INSERT INTO new_horizons.apoyo_previo_ficha
          (ficha_atencion_id,lugar,tipo_apoyo,fecha_inicio,fecha_fin,trae_denuncia)
         VALUES($1::bigint,$2,$3,$4::date,COALESCE($5::date,$4::date),$6::boolean)
         ON CONFLICT (ficha_atencion_id) DO UPDATE SET lugar=EXCLUDED.lugar,
           tipo_apoyo=EXCLUDED.tipo_apoyo,fecha_inicio=EXCLUDED.fecha_inicio,
           fecha_fin=EXCLUDED.fecha_fin,trae_denuncia=EXCLUDED.trae_denuncia`,
        [
          ficha.id,
          lugar ?? null,
          tipo ?? null,
          fecha ?? null,
          fechaFin ?? null,
          comoBooleano(traeDenuncia),
        ],
      );
    }
    await manager.query(
      `UPDATE new_horizons.ficha_referencia_recomendada SET activo=false
       WHERE ficha_atencion_id=$1::bigint AND activo`,
      [ficha.id],
    );
    const internas = comoLista(referenciasInternas).map((nombre) =>
      nombre === "Psicología"
        ? "Área Psicológica"
        : nombre === "Trabajo Social"
          ? "Área Social"
          : nombre,
    );
    for (const destino of internas) {
      await manager.query(
        `UPDATE new_horizons.ficha_referencia_recomendada r SET activo=true
         FROM new_horizons.referencia_interna c
         WHERE r.ficha_atencion_id=$1::bigint AND r.referencia_interna_id=c.referencia_interna_id
           AND lower(c.tipo)=lower($2)`,
        [ficha.id, destino],
      );
      await manager.query(
        `INSERT INTO new_horizons.ficha_referencia_recomendada
           (ficha_atencion_id,tipo,referencia_interna_id,destino_atencion)
         SELECT $1::bigint,'INTERNA',referencia_interna_id,tipo
         FROM new_horizons.referencia_interna c WHERE lower(tipo)=lower($2)
           AND NOT EXISTS(SELECT 1 FROM new_horizons.ficha_referencia_recomendada r
             WHERE r.ficha_atencion_id=$1::bigint AND r.referencia_interna_id=c.referencia_interna_id)`,
        [ficha.id, destino],
      );
    }
    for (const destino of comoLista(externas).filter(
      (item) => item !== "Ninguna",
    )) {
      await manager.query(
        `UPDATE new_horizons.ficha_referencia_recomendada r SET activo=true
         FROM new_horizons.referencia_externa c
         WHERE r.ficha_atencion_id=$1::bigint AND r.referencia_externa_id=c.referencia_externa_id
           AND lower(c.tipo)=lower($2)`,
        [ficha.id, destino],
      );
      await manager.query(
        `INSERT INTO new_horizons.ficha_referencia_recomendada
           (ficha_atencion_id,tipo,referencia_externa_id,destino_atencion)
         SELECT $1::bigint,'EXTERNA',referencia_externa_id,tipo
         FROM new_horizons.referencia_externa c WHERE lower(tipo)=lower($2)
           AND NOT EXISTS(SELECT 1 FROM new_horizons.ficha_referencia_recomendada r
             WHERE r.ficha_atencion_id=$1::bigint AND r.referencia_externa_id=c.referencia_externa_id)`,
        [ficha.id, destino],
      );
    }
    resultado.referencias = referenciaExclusiva;
    resultado["apoyo-recibido"] = apoyoExclusivo;
  }

  if (pagina === "entrevista-cierre") {
    resultado["episodio-reciente"] = {};
    resultado.evaluacion = {};
    const observaciones = resultado.observaciones ?? {};
    const { entrevistador: _entrevistador, ...narrativa } = observaciones;
    resultado.observaciones = narrativa;
  }
}
