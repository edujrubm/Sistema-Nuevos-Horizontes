BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; e bigint; f bigint; doc bigint; otra_area bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO e;
  INSERT INTO new_horizons.formulario_area(expediente_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES(e,'LEGAL','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO f;
  INSERT INTO new_horizons.ficha_legal(formulario_id) VALUES(f);
  SET CONSTRAINTS ALL IMMEDIATE;
  INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,cargado_por)
    SELECT e,area_id,'Firma','firma-area-normalizada','application/pdf',1,repeat('a',64),1,1
    FROM new_horizons.tipo_formulario WHERE codigo='LEGAL' RETURNING id INTO doc;
  UPDATE new_horizons.formulario_area SET firma_documento_id=doc WHERE id=f;
  SELECT id_area INTO otra_area FROM new_horizons.area WHERE id_area<>(SELECT area_id FROM new_horizons.tipo_formulario WHERE codigo='LEGAL') LIMIT 1;
  BEGIN
    UPDATE new_horizons.tipo_formulario SET area_id=otra_area WHERE codigo='LEGAL';
    RAISE EXCEPTION 'Se cambió el área de un tipo utilizado';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.consulta_medica(formulario_id) VALUES(f);
    RAISE EXCEPTION 'Se aceptó un detalle de tipo distinto';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,cargado_por)
    VALUES(e,otra_area,'Firma','firma-area-incompatible','application/pdf',1,repeat('b',64),1,1) RETURNING id INTO doc;
  BEGIN
    UPDATE new_horizons.formulario_area SET firma_documento_id=doc WHERE id=f;
    RAISE EXCEPTION 'Se aceptó firma de otra área';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='Se aceptó firma de otra área' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name='formulario_area' AND column_name='area_id') THEN
    RAISE EXCEPTION 'El área sigue duplicada en la ficha'; END IF;
END $$;
ROLLBACK;
