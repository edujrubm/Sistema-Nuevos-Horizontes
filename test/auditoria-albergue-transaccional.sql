BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; estancia bigint; movimiento bigint; evento bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo albergue') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.activos_albergue(fecha_ingreso,beneficiaria_id) VALUES(CURRENT_DATE,b) RETURNING activo_albergue_id INTO estancia;
  INSERT INTO new_horizons.movimiento_albergue(salida,activo_albergue_id,usuario_asignado_id)
    VALUES(clock_timestamp(),estancia,1) RETURNING movimiento_albergue_id INTO movimiento;
  INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,registrado_por,motivo,movimiento_id)
    VALUES(estancia,'SALIDA_TEMPORAL',1,'Ensayo',movimiento) RETURNING id INTO evento;
  UPDATE new_horizons.movimiento_albergue SET entrada=clock_timestamp() WHERE movimiento_albergue_id=movimiento;
  DELETE FROM new_horizons.evento_albergue WHERE id=evento;
  IF (SELECT count(*) FROM new_horizons.revision_registro WHERE tabla='activos_albergue' AND registro_id=estancia::text AND operacion='INSERT' AND actor_id=1)<>1
     OR (SELECT count(*) FROM new_horizons.revision_registro WHERE tabla='movimiento_albergue' AND registro_id=movimiento::text AND operacion IN ('INSERT','UPDATE') AND actor_id=1)<>2
     OR (SELECT count(*) FROM new_horizons.revision_registro WHERE tabla='evento_albergue' AND registro_id=evento::text AND operacion IN ('INSERT','DELETE') AND actor_id=1)<>2 THEN
    RAISE EXCEPTION 'No se auditó cada operación de Albergue'; END IF;
  PERFORM set_config('new_horizons.actor_id','',true);
  BEGIN
    UPDATE new_horizons.activos_albergue SET fecha_egreso=CURRENT_DATE WHERE activo_albergue_id=estancia;
    RAISE EXCEPTION 'Se aceptó una operación sin actor';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='Se aceptó una operación sin actor' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM new_horizons.activos_albergue WHERE activo_albergue_id=estancia AND fecha_egreso IS NOT NULL) THEN
    RAISE EXCEPTION 'El cambio sin actor no se revirtió'; END IF;
END $$;
ROLLBACK;
