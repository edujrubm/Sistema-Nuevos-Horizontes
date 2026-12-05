BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE afirmativa bigint; negativa bigint; sin_dato bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre,estudia_actualmente) VALUES('Estudia',true) RETURNING id_beneficiaria INTO afirmativa;
  INSERT INTO new_horizons.beneficiaria(nombre,estudia_actualmente) VALUES('No estudia',false) RETURNING id_beneficiaria INTO negativa;
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Sin dato') RETURNING id_beneficiaria INTO sin_dato;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.beneficiaria WHERE id_beneficiaria=afirmativa AND estudia_actualmente IS TRUE)
     OR NOT EXISTS(SELECT 1 FROM new_horizons.beneficiaria WHERE id_beneficiaria=negativa AND estudia_actualmente IS FALSE)
     OR NOT EXISTS(SELECT 1 FROM new_horizons.beneficiaria WHERE id_beneficiaria=sin_dato AND estudia_actualmente IS NULL)
     OR to_regclass('new_horizons.estado_estudio') IS NOT NULL THEN
    RAISE EXCEPTION 'El estado de estudio no conserva sí, no y sin dato';
  END IF;
END $$;
ROLLBACK;
