-- D-19: la fecha capturada se almacena en fecha_inicio; se conserva fecha_fin histórica.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.validar_apoyo_previo_confirmado() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ficha bigint; estado_ficha text; recibio boolean;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN ficha := NEW.id_ficha_atencion;
  ELSE ficha := NEW.ficha_atencion_id; END IF;
  SELECT estado,recibio_apoyo_previo INTO estado_ficha,recibio
    FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha;
  IF estado_ficha='CONFIRMADA' AND recibio IS TRUE AND NOT EXISTS (
    SELECT 1 FROM new_horizons.apoyo_previo_ficha a WHERE a.ficha_atencion_id=ficha
      AND NULLIF(btrim(a.lugar),'') IS NOT NULL AND NULLIF(btrim(a.tipo_apoyo),'') IS NOT NULL
      AND a.fecha_inicio IS NOT NULL AND a.trae_denuncia IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'El apoyo previo requiere lugar, tipo, fecha y respuesta sobre denuncia' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
COMMENT ON COLUMN new_horizons.apoyo_previo_ficha.fecha_inicio IS 'Fecha única declarada del apoyo previo; el nombre histórico de columna se conserva.';
COMMENT ON COLUMN new_horizons.apoyo_previo_ficha.fecha_fin IS 'Columna histórica conservada; la captura actual no la requiere ni sobrescribe.';
COMMIT;
