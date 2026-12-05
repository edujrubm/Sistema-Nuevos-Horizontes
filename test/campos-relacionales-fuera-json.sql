BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; par record;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','BORRADOR') RETURNING id_ficha_atencion INTO ficha;
  FOR par IN SELECT * FROM (VALUES
    ('identificacion','sexoDeclarado'),('residencia','telefonoCasa'),('datos-generales','estudiaActualmente'),
    ('salud','tiposDiscapacidad'),('motivo-consulta','seleccion'),('tipos-violencia','seleccion'),
    ('objetos-agresion','seleccion'),('situaciones-riesgo','factores'),('referencias','origen')) x(seccion,campo)
  LOOP
    BEGIN
      INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
        VALUES(ficha,par.seccion,jsonb_build_object(par.campo,'ensayo'));
      RAISE EXCEPTION 'Se aceptó una clave estructurada en %',par.seccion;
    EXCEPTION WHEN check_violation THEN NULL; END;
  END LOOP;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'motivo-consulta','{"relato":"Narrativa sintética"}'::jsonb);
END $$;
ROLLBACK;
