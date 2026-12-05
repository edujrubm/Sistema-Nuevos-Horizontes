BEGIN;
SELECT set_config('new_horizons.actor_id','1',true), set_config('new_horizons.motivo','Ensayo de firma',true);
DO $$
DECLARE expediente bigint; documento bigint; otra_area bigint;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  SELECT area_id INTO STRICT otra_area FROM new_horizons.tipo_formulario WHERE codigo='GUARDERIA';
  INSERT INTO new_horizons.formulario_area(id,expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
  OVERRIDING SYSTEM VALUE VALUES(987654,expediente,100,otra_area,'GUARDERIA','BORRADOR',clock_timestamp(),1,1);
  INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(987654);
  INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,cargado_por)
    VALUES(expediente,otra_area,'Firma','firma-sintetica','application/pdf',1,repeat('a',64),1,1) RETURNING id INTO documento;
  UPDATE new_horizons.formulario_area SET firma_documento_id=documento WHERE id=987654;
  SET CONSTRAINTS ALL IMMEDIATE;
  INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,cargado_por)
    SELECT expediente,id_area,'Firma','firma-area-incorrecta','application/pdf',1,repeat('b',64),1,1
    FROM new_horizons.area WHERE id_area<>otra_area LIMIT 1 RETURNING id INTO documento;
  BEGIN
    UPDATE new_horizons.formulario_area SET firma_documento_id=documento WHERE id=987654;
    RAISE EXCEPTION 'Se aceptó una firma de otra área';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Se aceptó una firma de otra área' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
