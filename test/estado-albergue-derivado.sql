BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; estancia bigint; movimiento bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo albergue') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.activos_albergue(fecha_ingreso,beneficiaria_id) VALUES(CURRENT_DATE,b) RETURNING activo_albergue_id INTO estancia;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_estado_estancia_albergue WHERE activo_albergue_id=estancia AND estancia_abierta AND NOT salida_temporal_pendiente) THEN
    RAISE EXCEPTION 'La estancia abierta no refleja su estado'; END IF;
  INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id,usuario_asignado_id)
    VALUES(clock_timestamp(),estancia,1) RETURNING movimiento_albergue_id INTO movimiento;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_estado_estancia_albergue WHERE activo_albergue_id=estancia AND salida_temporal_pendiente) THEN
    RAISE EXCEPTION 'No se detectó la salida'; END IF;
  UPDATE new_horizons.movimiento_albergue SET entrada=clock_timestamp() WHERE movimiento_albergue_id=movimiento;
  UPDATE new_horizons.activos_albergue SET fecha_egreso=CURRENT_DATE WHERE activo_albergue_id=estancia;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_estado_estancia_albergue WHERE activo_albergue_id=estancia AND NOT estancia_abierta AND NOT salida_temporal_pendiente)
     OR to_regclass('new_horizons.estado_albergue') IS NOT NULL THEN
    RAISE EXCEPTION 'No se reflejó el retorno y egreso'; END IF;
END $$;
ROLLBACK;
