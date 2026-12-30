BEGIN;

-- Una fila vacía conserva la auditoría de un acompañante retirado.
CREATE OR REPLACE FUNCTION new_horizons.validar_acompanante_al_confirmar() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE fid bigint; f new_horizons.ficha_atencion%ROWTYPE; a new_horizons.acompanante_ficha_inicial%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NULL; END IF;
    fid:=NEW.id_ficha_atencion;
  ELSE fid:=NEW.ficha_atencion_id; END IF;
  SELECT * INTO f FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=fid;
  IF NOT FOUND OR f.tipo<>'INICIAL' OR f.estado<>'CONFIRMADA' THEN RETURN NULL; END IF;
  SELECT * INTO a FROM new_horizons.acompanante_ficha_inicial WHERE ficha_atencion_id=fid;
  IF COALESCE(a.nombre, a.dpi, a.parentesco_codigo, a.otro_parentesco, a.persona_relacionada_id::text) IS NULL THEN
    RETURN NULL;
  END IF;
  IF a.nombre IS NULL OR a.parentesco_codigo IS NULL THEN
    RAISE EXCEPTION 'El acompañante requiere nombre y parentesco' USING ERRCODE='23514';
  END IF;
  IF a.parentesco_codigo='OTRO' AND a.otro_parentesco IS NULL THEN
    RAISE EXCEPTION 'Especifique el parentesco del acompañante' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE OR REPLACE VIEW new_horizons.v_aviso_dpi_acompanante WITH (security_invoker=true) AS
  SELECT ficha_atencion_id, (dpi IS NULL) AS falta_dpi
  FROM new_horizons.acompanante_ficha_inicial
  WHERE COALESCE(nombre, dpi, parentesco_codigo, otro_parentesco, persona_relacionada_id::text) IS NOT NULL;

CREATE OR REPLACE VIEW new_horizons.v_revision_edad_ficha_inicial WITH (security_invoker=true) AS
  SELECT f.id_ficha_atencion,f.consideracion_edad,
    CASE WHEN f.fecha IS NOT NULL AND coalesce(foto.fecha_nacimiento,b.fecha_nac) IS NOT NULL THEN
      (f.fecha AT TIME ZONE 'America/Guatemala')::date >= (coalesce(foto.fecha_nacimiento,b.fecha_nac)+interval '18 years')::date
      AND (f.fecha AT TIME ZONE 'America/Guatemala')::date < (coalesce(foto.fecha_nacimiento,b.fecha_nac)+interval '19 years')::date
    END AS verificar_informacion_gracia,
    CASE WHEN a.id IS NOT NULL THEN a.dpi IS NULL END AS falta_dpi_acompanante
  FROM new_horizons.ficha_atencion f JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
    JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
    LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
    LEFT JOIN new_horizons.acompanante_ficha_inicial a ON a.ficha_atencion_id=f.id_ficha_atencion
      AND COALESCE(a.nombre, a.dpi, a.parentesco_codigo, a.otro_parentesco, a.persona_relacionada_id::text) IS NOT NULL
  WHERE f.tipo='INICIAL';

COMMIT;
