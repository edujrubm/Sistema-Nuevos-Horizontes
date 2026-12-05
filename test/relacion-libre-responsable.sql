BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo vínculo libre',true);
DO $$
DECLARE expediente bigint; area bigint; formulario bigint; responsable bigint;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  SELECT area_id INTO STRICT area FROM new_horizons.tipo_formulario WHERE codigo='GUARDERIA';
  INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES(expediente,100,area,'GUARDERIA','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO formulario;
  INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(formulario);
  INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion)
    VALUES(formulario,'Responsable de ensayo','123','456','Vecina de confianza') RETURNING id INTO responsable;
  UPDATE new_horizons.guarderia_responsable SET relacion='Amistad de la familia' WHERE id=responsable;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.guarderia_responsable
      WHERE id=responsable AND relacion='Amistad de la familia')
     OR NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro
       WHERE tabla='guarderia_responsable' AND registro_id=responsable::text AND operacion='UPDATE') THEN
    RAISE EXCEPTION 'El vínculo libre no quedó guardado y auditado';
  END IF;
  BEGIN
    INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion)
      VALUES(formulario,'Ensayo','123','456','   ');
    RAISE EXCEPTION 'Se aceptó un vínculo vacío';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons'
      AND table_name='guarderia_responsable' AND column_name IN ('parentesco_id','otro_parentesco')) THEN
    RAISE EXCEPTION 'Permanecen columnas de catálogo para el vínculo';
  END IF;
END $$;
ROLLBACK;
