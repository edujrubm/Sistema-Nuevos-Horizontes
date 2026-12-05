BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo condición de vida',true);
DO $$
DECLARE expediente bigint; vivo bigint; fallecido bigint; sin_dato bigint;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  INSERT INTO new_horizons.nino(expediente_id,nombre,condicion_vida)
    VALUES (expediente,'Ensayo vivo','VIVO') RETURNING nino_id INTO vivo;
  INSERT INTO new_horizons.nino(expediente_id,nombre,condicion_vida)
    VALUES (expediente,'Ensayo fallecido','FALLECIDO') RETURNING nino_id INTO fallecido;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (expediente,'Ensayo sin dato') RETURNING nino_id INTO sin_dato;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.nino WHERE nino_id=fallecido AND activo AND condicion_vida='FALLECIDO')
     OR NOT EXISTS (SELECT 1 FROM new_horizons.nino WHERE nino_id=sin_dato AND condicion_vida IS NULL) THEN
    RAISE EXCEPTION 'La condición de vida no es independiente del estado activo o se inventó un valor';
  END IF;
  UPDATE new_horizons.nino SET condicion_vida='FALLECIDO' WHERE nino_id=vivo;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='nino'
      AND registro_id=vivo::text AND operacion='UPDATE' AND nuevo->>'condicion_vida'='FALLECIDO') THEN
    RAISE EXCEPTION 'El cambio de condición no quedó auditado';
  END IF;
  BEGIN
    UPDATE new_horizons.nino SET condicion_vida='OTRO' WHERE nino_id=sin_dato;
    RAISE EXCEPTION 'Se aceptó una condición de vida no aprobada';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
