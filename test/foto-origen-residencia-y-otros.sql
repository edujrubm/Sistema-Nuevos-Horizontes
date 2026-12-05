BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; exp bigint; ficha bigint; foto bigint; ec bigint; ne bigint; oc bigint; et bigint; pais bigint; extranjero bigint;
BEGIN
  SELECT estado_civil_id INTO ec FROM new_horizons.estado_civil LIMIT 1;
  SELECT nivel_estudio_id INTO ne FROM new_horizons.nivel_estudio WHERE es_otro LIMIT 1;
  SELECT ocupacion_id INTO oc FROM new_horizons.ocupacion WHERE NOT es_otro LIMIT 1;
  SELECT etnia_id INTO et FROM new_horizons.etnia WHERE es_otro LIMIT 1;
  SELECT pais_id INTO pais FROM new_horizons.pais LIMIT 1;
  SELECT pais_id INTO extranjero FROM new_horizons.pais WHERE lower(nombre)<>'guatemala' LIMIT 1;
  IF extranjero IS NULL THEN RAISE EXCEPTION 'Falta país de prueba'; END IF;
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(exp,'INICIAL','BORRADOR','2026-01-01') RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,nacionalidad_pais_id)
    VALUES(ficha,'Nombre','Nacionalidad','1990-01-01',ec,ne,true,oc,et,pais) RETURNING id INTO foto;
  BEGIN UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó sin origen ni residencia'; EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET pais_origen_id=extranjero,pais_residencia_id=extranjero WHERE id=foto;
  BEGIN UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó sin las descripciones Otra'; EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET etnia_otra='Etnia declarada' WHERE id=foto;
  BEGIN UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó sin escolaridad Otra'; EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET nivel_estudio_otro='Escolaridad declarada' WHERE id=foto;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
  BEGIN UPDATE new_horizons.ficha_atencion_foto_demografica SET etnia_otra=NULL WHERE id=foto;
    RAISE EXCEPTION 'Se permitió incompletar la fotografía'; EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN UPDATE new_horizons.etnia SET es_otro=false WHERE etnia_id=et;
    RAISE EXCEPTION 'Se permitió reclasificar una categoría en uso'; EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
