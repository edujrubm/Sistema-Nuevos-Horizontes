BEGIN;

INSERT INTO new_horizons.motivo_consulta(codigo,nombre,orden)
VALUES ('OTRO','Otro',14) ON CONFLICT(codigo) DO NOTHING;
INSERT INTO new_horizons.origen_referencia(codigo,nombre,categoria,orden)
VALUES ('OTRO','Otro','OTRO_MEDIO',33) ON CONFLICT(codigo) DO NOTHING;

ALTER TABLE new_horizons.ficha_atencion_motivo_consulta ADD COLUMN otro_motivo text;

-- Los orígenes forman parte de la cabecera auditada de la ficha.
ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN origenes_referencia_ids bigint[],
  ADD COLUMN otro_origen_referencia text;
CREATE FUNCTION new_horizons.validar_origenes_referencia_ficha()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.origenes_referencia_ids IS NULL THEN RETURN NEW; END IF;
  IF NEW.origen_referencia_id IS DISTINCT FROM NEW.origenes_referencia_ids[1]
     OR cardinality(NEW.origenes_referencia_ids) <> (
       SELECT count(*) FROM new_horizons.origen_referencia c
       WHERE c.origen_referencia_id=ANY(NEW.origenes_referencia_ids)
     ) THEN
    RAISE EXCEPTION 'Los orígenes de referencia deben existir y ser distintos' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_origenes_referencia_ficha
  BEFORE INSERT OR UPDATE OF origen_referencia_id,origenes_referencia_ids ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_origenes_referencia_ficha();

COMMIT;
