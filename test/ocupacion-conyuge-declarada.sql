BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo ocupación de cónyuge',true);
DO $$
DECLARE expediente bigint; area bigint; formulario bigint; conyuge bigint;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  SELECT area_id INTO STRICT area FROM new_horizons.tipo_formulario WHERE codigo='PSICOLOGIA_MUJER';
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES(expediente,area,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO formulario;
  INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES(formulario);
  INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,nombre_atencion,ocupacion_atencion)
    VALUES(formulario,'Nombre sintético','Ocupación declarada sin catálogo') RETURNING id INTO conyuge;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_conyuge
      WHERE id=conyuge AND ocupacion_atencion='Ocupación declarada sin catálogo') THEN
    RAISE EXCEPTION 'No se conservó la ocupación declarada';
  END IF;
  UPDATE new_horizons.psicologia_mujer_conyuge SET religion_atencion='Dato corregido' WHERE id=conyuge;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_conyuge
      WHERE id=conyuge AND ocupacion_atencion='Ocupación declarada sin catálogo')
     OR NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro
       WHERE tabla='psicologia_mujer_conyuge' AND registro_id=conyuge::text AND operacion='UPDATE') THEN
    RAISE EXCEPTION 'No se conservó o auditó correctamente la ocupación';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons'
      AND table_name='psicologia_mujer_conyuge' AND column_name='ocupacion_id') THEN
    RAISE EXCEPTION 'Permanece la referencia al catálogo anterior';
  END IF;
END $$;
ROLLBACK;
