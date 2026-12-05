BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; exp bigint; ficha bigint; refi bigint; refe bigint; ec bigint; ne bigint; oc bigint; et bigint; pais bigint; nombre text; respuesta boolean;
BEGIN
  SELECT referencia_interna_id INTO refi FROM new_horizons.referencia_interna WHERE tipo IS NOT NULL LIMIT 1;
  SELECT referencia_externa_id,tipo INTO refe,nombre FROM new_horizons.referencia_externa WHERE tipo IS NOT NULL LIMIT 1;
  SELECT estado_civil_id INTO ec FROM new_horizons.estado_civil LIMIT 1;
  SELECT nivel_estudio_id INTO ne FROM new_horizons.nivel_estudio LIMIT 1;
  SELECT o.ocupacion_id INTO oc FROM new_horizons.ocupacion o WHERE o.nombre<>'Otra' LIMIT 1;
  SELECT etnia_id INTO et FROM new_horizons.etnia LIMIT 1;
  SELECT pais_id INTO pais FROM new_horizons.pais LIMIT 1;
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha,sin_referencia_externa)
    VALUES(exp,'INICIAL','BORRADOR','2026-01-01',false) RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,nacionalidad_pais_id)
    VALUES(ficha,'1990-01-01',ec,ne,true,oc,et,pais);
  INSERT INTO new_horizons.ficha_referencia_recomendada(ficha_atencion_id,tipo,referencia_interna_id)
    VALUES(ficha,'INTERNA',refi);
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó indicar destinos externos sin registrarlos';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.ficha_referencia_recomendada(ficha_atencion_id,tipo,referencia_externa_id)
    VALUES(ficha,'EXTERNA',refe);
  INSERT INTO new_horizons.ficha_referencia_recomendada(ficha_atencion_id,tipo,destino_atencion)
    VALUES(ficha,'EXTERNA','Otro lugar A'),(ficha,'EXTERNA','Otro lugar B');
  BEGIN
    INSERT INTO new_horizons.ficha_referencia_recomendada(ficha_atencion_id,tipo,destino_atencion)
      VALUES(ficha,'EXTERNA','  ');
    RAISE EXCEPTION 'Se aceptó Otra sin destino';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.referencia_externa SET tipo='Nombre actualizado' WHERE referencia_externa_id=refe;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_referencia_recomendada WHERE ficha_atencion_id=ficha
    AND referencia_externa_id=refe AND destino_atencion=nombre) THEN RAISE EXCEPTION 'No se conservó el nombre histórico'; END IF;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET sin_referencia_externa=true WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó ninguna con destinos activos';
  EXCEPTION WHEN check_violation THEN NULL; END;
  FOREACH respuesta IN ARRAY ARRAY[NULL::boolean,true] LOOP
    INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
    INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
    INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha,sin_referencia_externa)
      VALUES(exp,'INICIAL','BORRADOR','2026-01-01',respuesta) RETURNING id_ficha_atencion INTO ficha;
    INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,nacionalidad_pais_id)
      VALUES(ficha,'1990-01-01',ec,ne,true,oc,et,pais);
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha AND sin_referencia_externa IS NOT DISTINCT FROM respuesta) THEN
      RAISE EXCEPTION 'No se conservó la respuesta sobre referencias'; END IF;
  END LOOP;
END $$;
ROLLBACK;
