BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo de documentos',true);
DO $$
DECLARE beneficiaria bigint; expediente bigint; destino bigint; derivacion bigint; primero bigint; segundo bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Beneficiaria sintética') RETURNING id_beneficiaria INTO beneficiaria;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(beneficiaria) RETURNING id_expediente INTO expediente;
  SELECT referencia_interna_id INTO STRICT destino FROM new_horizons.referencia_interna ORDER BY referencia_interna_id LIMIT 1;
  INSERT INTO new_horizons.derivacion_area(expediente_id,area_id,tipo_destino,referencia_interna_id,motivo,fecha_derivacion,registrado_por)
    VALUES(expediente,1,'INTERNA',destino,'Motivo sintético',clock_timestamp(),1) RETURNING id INTO derivacion;
  INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,cargado_por)
    VALUES(expediente,1,'Ensayo','clave-sintetica-1','application/pdf',1,repeat('a',64),1,1) RETURNING id INTO primero;
  BEGIN
    INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,documento_anterior_id,cargado_por)
      VALUES(expediente,2,'Ensayo','clave-sintetica-invalida','application/pdf',1,repeat('b',64),2,primero,1);
    RAISE EXCEPTION 'Se permitió una versión de otra área';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Se permitió una versión de otra área' THEN RAISE; END IF;
  END;
  INSERT INTO new_horizons.documento_area(expediente_id,area_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,documento_anterior_id,cargado_por)
    VALUES(expediente,1,'Ensayo','clave-sintetica-2','application/pdf',1,repeat('b',64),2,primero,1) RETURNING id INTO segundo;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.revision_registro WHERE tabla='derivacion_area' AND registro_id=derivacion::text AND operacion='INSERT')
     OR NOT EXISTS(SELECT 1 FROM new_horizons.revision_registro WHERE tabla='documento_area' AND registro_id=segundo::text AND operacion='INSERT') THEN
    RAISE EXCEPTION 'Los registros directos deben conservar auditoría';
  END IF;
  BEGIN
    UPDATE new_horizons.derivacion_area SET area_id=2 WHERE id=derivacion;
    RAISE EXCEPTION 'Se permitió trasladar la derivación';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM='Se permitió trasladar la derivación' THEN RAISE; END IF;
  END;
END $$;
ROLLBACK;
