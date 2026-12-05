BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE exp bigint; f bigint;
BEGIN
  SELECT expediente_id INTO STRICT exp FROM new_horizons.nino WHERE nino_id=100;
  INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por,nombre_atencion,documento_identificacion_atencion,fecha_nacimiento_atencion)
    SELECT exp,100,area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1,'Nombre declarado','Documento declarado','2017-01-01'
    FROM new_horizons.tipo_formulario WHERE codigo='GUARDERIA' RETURNING id INTO f;
  INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(f);
  UPDATE new_horizons.nino SET nombre='Nombre actualizado' WHERE nino_id=100;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.formulario_area WHERE id=f AND nombre_atencion='Nombre declarado'
    AND documento_identificacion_atencion='Documento declarado' AND fecha_nacimiento_atencion='2017-01-01') THEN
    RAISE EXCEPTION 'La identidad histórica cambió con la identidad vigente';
  END IF;
END $$;
ROLLBACK;
