BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE gt bigint; quetz bigint; otro bigint; mq bigint; mo bigint; b bigint; exp bigint; ficha bigint; foto bigint;
BEGIN
  SELECT pais_id INTO STRICT gt FROM new_horizons.pais WHERE lower(nombre)='guatemala';
  SELECT departamento_id INTO STRICT quetz FROM new_horizons.departamento WHERE pais_id=gt AND lower(nombre)='quetzaltenango';
  SELECT departamento_id INTO otro FROM new_horizons.departamento WHERE pais_id=gt AND departamento_id<>quetz LIMIT 1;
  SELECT municipio_id INTO mq FROM new_horizons.municipio WHERE departamento_id=quetz LIMIT 1;
  SELECT municipio_id INTO mo FROM new_horizons.municipio WHERE departamento_id=otro LIMIT 1;
  IF mq IS NULL OR mo IS NULL THEN RAISE EXCEPTION 'Falta catálogo geográfico de prueba'; END IF;
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha)
    VALUES(exp,'INICIAL','BORRADOR','2026-01-01') RETURNING id_ficha_atencion INTO ficha;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,municipio_origen_id) VALUES(ficha,mo);
    RAISE EXCEPTION 'Se aceptó un municipio de origen fuera de Quetzaltenango';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,departamento_origen_id,pais_residencia_id)
    VALUES(ficha,quetz,gt) RETURNING id INTO foto;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó el origen incompleto de la fotografía';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET municipio_origen_id=mq WHERE id=foto;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó la residencia incompleta de la fotografía';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET municipio_residencia_id=mo WHERE id=foto;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
END $$;
ROLLBACK;
