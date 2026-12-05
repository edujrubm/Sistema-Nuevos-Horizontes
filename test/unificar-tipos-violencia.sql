BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo violencia',true);
DO $$
DECLARE tipo bigint;
BEGIN
  IF to_regclass('new_horizons.agresiones') IS NOT NULL
     OR to_regclass('new_horizons.ficha_atencion_agresion') IS NOT NULL THEN
    RAISE EXCEPTION 'La estructura duplicada continúa presente';
  END IF;
  SELECT tipo_violencia_id INTO STRICT tipo FROM new_horizons.tipo_violencia ORDER BY tipo_violencia_id LIMIT 1;
  INSERT INTO new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id,tipo_violencia_id)
    VALUES (100,tipo);
  UPDATE new_horizons.ficha_atencion_tipo_violencia SET activo=false
    WHERE ficha_atencion_id=100 AND tipo_violencia_id=tipo;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro
      WHERE tabla='ficha_atencion_tipo_violencia' AND operacion='UPDATE'
        AND nuevo->>'ficha_atencion_id'='100' AND nuevo->>'tipo_violencia_id'=tipo::text) THEN
    RAISE EXCEPTION 'La relación conservada no quedó auditada';
  END IF;
  BEGIN
    DELETE FROM new_horizons.ficha_atencion_tipo_violencia
      WHERE ficha_atencion_id=100 AND tipo_violencia_id=tipo;
    RAISE EXCEPTION 'Se permitió borrar físicamente la relación';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Se permitió borrar físicamente la relación' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
