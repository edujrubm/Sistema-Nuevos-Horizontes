BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo parentesco',true);
DO $$
DECLARE expediente bigint; area bigint; formulario bigint; otro bigint; habitual bigint; responsable bigint;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  SELECT area_id INTO STRICT area FROM new_horizons.tipo_formulario WHERE codigo='GUARDERIA';
  SELECT parentesco_id INTO STRICT otro FROM new_horizons.parentesco WHERE es_otro;
  SELECT parentesco_id INTO STRICT habitual FROM new_horizons.parentesco WHERE nombre='Familiar sintético';
  INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES(expediente,100,area,'GUARDERIA','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO formulario;
  INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(formulario);
  BEGIN
    INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,parentesco_id)
      VALUES(formulario,'Ensayo','123','456',otro);
    RAISE EXCEPTION 'Se aceptó Otro sin descripción';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,parentesco_id,otro_parentesco)
      VALUES(formulario,'Ensayo','123','456',otro,'  ');
    RAISE EXCEPTION 'Se aceptó una descripción vacía';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,parentesco_id)
    VALUES(formulario,'Familiar de ensayo','123','456',habitual);
  INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,parentesco_id,otro_parentesco)
    VALUES(formulario,'Responsable de ensayo','789','456',otro,'Persona vecina') RETURNING id INTO responsable;
  BEGIN
    UPDATE new_horizons.guarderia_responsable SET otro_parentesco=NULL WHERE id=responsable;
    RAISE EXCEPTION 'Se permitió eliminar la descripción de Otro';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.parentesco SET nombre='Otro renombrado' WHERE parentesco_id=otro;
  BEGIN
    UPDATE new_horizons.parentesco SET es_otro=false WHERE parentesco_id=otro;
    RAISE EXCEPTION 'Se permitió cambiar el tipo de un parentesco en uso';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='guarderia_responsable'
      AND registro_id=responsable::text AND operacion='INSERT') THEN
    RAISE EXCEPTION 'El responsable no quedó auditado';
  END IF;
  BEGIN
    INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,parentesco_id)
      VALUES(formulario,'Ensayo','123','456',9223372036854775807);
    RAISE EXCEPTION 'Se aceptó un parentesco inexistente';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
END $$;
ROLLBACK;
