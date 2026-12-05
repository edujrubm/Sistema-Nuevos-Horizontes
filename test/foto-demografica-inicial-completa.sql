BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; exp bigint; ficha bigint; foto bigint; ec bigint; ne bigint; oc bigint; et bigint; pais bigint;
BEGIN
  SELECT estado_civil_id INTO ec FROM new_horizons.estado_civil ORDER BY estado_civil_id LIMIT 1;
  SELECT nivel_estudio_id INTO ne FROM new_horizons.nivel_estudio ORDER BY nivel_estudio_id LIMIT 1;
  SELECT ocupacion_id INTO oc FROM new_horizons.ocupacion WHERE nombre<>'Otra' ORDER BY ocupacion_id LIMIT 1;
  SELECT etnia_id INTO et FROM new_horizons.etnia ORDER BY etnia_id LIMIT 1;
  SELECT pais_id INTO pais FROM new_horizons.pais ORDER BY pais_id LIMIT 1;
  IF ec IS NULL OR ne IS NULL OR oc IS NULL OR et IS NULL OR pais IS NULL THEN RAISE EXCEPTION 'Faltan catálogos de prueba'; END IF;
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(exp,'INICIAL','BORRADOR','2026-01-01') RETURNING id_ficha_atencion INTO ficha;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó ficha sin fotografía';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id) VALUES(ficha) RETURNING id INTO foto;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó fotografía incompleta';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET fecha_nacimiento='1990-01-01',estado_civil_id=ec,
    nivel_estudio_id=ne,alfabetismo=false,ocupacion_id=oc,etnia_id=et,nacionalidad_pais_id=pais WHERE id=foto;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
  BEGIN
    UPDATE new_horizons.ficha_atencion_foto_demografica SET etnia_id=NULL WHERE id=foto;
    RAISE EXCEPTION 'Se aceptó dejar incompleta la fotografía';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
