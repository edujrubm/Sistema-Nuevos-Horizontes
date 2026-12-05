BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; estancia bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Ensayo asignación') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.activos_albergue(fecha_ingreso,beneficiaria_id) VALUES (CURRENT_DATE,b) RETURNING activo_albergue_id INTO estancia;
  INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id,usuario_asignado_id) VALUES(clock_timestamp(),estancia,1);
  INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id,persona_externa_nombre) VALUES(clock_timestamp(),estancia,'Persona externa');
  BEGIN
    INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id) VALUES(clock_timestamp(),estancia);
    RAISE EXCEPTION 'Se permitió una salida sin persona asignada';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id,usuario_asignado_id,persona_externa_nombre)
      VALUES(clock_timestamp(),estancia,1,'Persona externa');
    RAISE EXCEPTION 'Se permitieron dos asignaciones';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id,persona_externa_nombre) VALUES(clock_timestamp(),estancia,'   ');
    RAISE EXCEPTION 'Se permitió un nombre vacío';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
