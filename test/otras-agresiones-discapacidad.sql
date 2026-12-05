BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; foto bigint; violencia bigint; objeto bigint; riesgo bigint; discapacidad bigint; registro bigint; normal bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(exp,'INICIAL','BORRADOR','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO ficha;
  SELECT tipo_violencia_id INTO STRICT violencia FROM new_horizons.tipo_violencia WHERE es_otro;
  SELECT objeto_agresor_id INTO STRICT objeto FROM new_horizons.objeto_agresor WHERE es_otro;
  SELECT situacion_riesgo_id INTO STRICT riesgo FROM new_horizons.situacion_riesgo WHERE es_otro;
  SELECT tipo_discapacidad_id INTO STRICT discapacidad FROM new_horizons.tipo_discapacidad WHERE codigo='OTRA';
  INSERT INTO new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id,tipo_violencia_id) VALUES(ficha,violencia);
  INSERT INTO new_horizons.ficha_atencion_objeto_agresion(ficha_atencion_id,objeto_agresor_id) VALUES(ficha,objeto);
  INSERT INTO new_horizons.ficha_atencion_sit_riesgo(ficha_atencion_id,situacion_riesgo_id) VALUES(ficha,riesgo);
  INSERT INTO new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion)
    VALUES(ficha,violencia,'Descripción uno') RETURNING id INTO registro;
  INSERT INTO new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion)
    VALUES(ficha,violencia,'Descripción dos');
  SELECT tipo_violencia_id INTO normal FROM new_horizons.tipo_violencia WHERE NOT es_otro LIMIT 1;
  INSERT INTO new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id,tipo_violencia_id) VALUES(ficha,normal);
  BEGIN
    INSERT INTO new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion) VALUES(ficha,normal,'Categoría equivocada');
    RAISE EXCEPTION 'Se aceptó una categoría que no es Otra';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE new_horizons.tipo_violencia SET es_otro=false WHERE tipo_violencia_id=violencia;
    RAISE EXCEPTION 'Se permitió alterar una categoría Otra en uso';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_violencia_otra SET activo=false WHERE id=registro;
  INSERT INTO new_horizons.ficha_objeto_otro(ficha_atencion_id,objeto_agresor_id,descripcion) VALUES(ficha,objeto,'Objeto sintético');
  INSERT INTO new_horizons.ficha_riesgo_otro(ficha_atencion_id,situacion_riesgo_id,descripcion) VALUES(ficha,riesgo,'Riesgo sintético');
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id) VALUES(ficha) RETURNING id INTO foto;
  INSERT INTO new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id,detalle_otra) VALUES(foto,discapacidad,'Discapacidad declarada');
  INSERT INTO new_horizons.beneficiaria_discapacidad(beneficiaria_id,tipo_discapacidad_id,detalle_otra) VALUES(b,discapacidad,'Discapacidad vigente');
  UPDATE new_horizons.beneficiaria_discapacidad SET detalle_otra='Dato actualizado' WHERE beneficiaria_id=b;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.foto_discapacidad WHERE foto_demografica_id=foto AND detalle_otra='Discapacidad declarada')
     OR (SELECT count(*) FROM new_horizons.ficha_violencia_otra WHERE ficha_atencion_id=ficha)<>2
     OR NOT EXISTS(SELECT 1 FROM new_horizons.revision_registro WHERE tabla='ficha_violencia_otra' AND registro_id=registro::text AND operacion='UPDATE') THEN
    RAISE EXCEPTION 'No se conservaron la fotografía o el historial'; END IF;
  BEGIN
    DELETE FROM new_horizons.ficha_violencia_otra WHERE id=registro;
    RAISE EXCEPTION 'Se borró un dato histórico';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='Se borró un dato histórico' THEN RAISE; END IF; END;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,'salud','{"otraDiscapacidad":"Dato duplicado"}'::jsonb);
    RAISE EXCEPTION 'Se aceptó dato duplicado en JSON';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;

-- La protección de ficha confirmada alcanza las nuevas relaciones.
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
INSERT INTO new_horizons.beneficiaria(id_beneficiaria,nombre,fecha_nac) OVERRIDING SYSTEM VALUE VALUES(987630,'Ensayo','1990-01-01');
INSERT INTO new_horizons.expediente(id_expediente,beneficiaria_id) OVERRIDING SYSTEM VALUE VALUES(987630,987630);
INSERT INTO new_horizons.ficha_atencion(id_ficha_atencion,expediente_id,tipo,estado,fecha) OVERRIDING SYSTEM VALUE VALUES(987630,987630,'INICIAL','CONFIRMADA','2026-01-01 12:00+00');
INSERT INTO new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id,tipo_violencia_id)
  SELECT 987630,tipo_violencia_id FROM new_horizons.tipo_violencia WHERE es_otro;
COMMIT;
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$ BEGIN
  BEGIN
    INSERT INTO new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion)
      SELECT 987630,tipo_violencia_id,'Sin autorización' FROM new_horizons.tipo_violencia WHERE es_otro;
    RAISE EXCEPTION 'Se aceptó modificar una ficha confirmada sin autorización';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
