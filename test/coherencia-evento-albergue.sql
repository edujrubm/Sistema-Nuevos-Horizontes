BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo sintético',true);
DO $$
DECLARE b1 bigint; b2 bigint; e1 bigint; e2 bigint; movimiento bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Ensayo albergue uno') RETURNING id_beneficiaria INTO b1;
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Ensayo albergue dos') RETURNING id_beneficiaria INTO b2;
  INSERT INTO new_horizons.activos_albergue(fecha_ingreso,beneficiaria_id) VALUES (CURRENT_DATE,b1) RETURNING activo_albergue_id INTO e1;
  INSERT INTO new_horizons.activos_albergue(fecha_ingreso,beneficiaria_id) VALUES (CURRENT_DATE,b2) RETURNING activo_albergue_id INTO e2;
  INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id) VALUES (clock_timestamp(),e1) RETURNING movimiento_albergue_id INTO movimiento;
  INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,registrado_por,motivo,movimiento_id)
    VALUES(e1,'SALIDA_TEMPORAL',1,'Ensayo',movimiento);
  INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,registrado_por,motivo)
    VALUES(e2,'INGRESO',1,'Ensayo');
  BEGIN
    INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,registrado_por,motivo,movimiento_id)
      VALUES(e2,'SALIDA_TEMPORAL',1,'Ensayo',movimiento);
    RAISE EXCEPTION 'Se aceptó un movimiento de otra estancia';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
END $$;
ROLLBACK;
