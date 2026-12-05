BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; par record;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','BORRADOR') RETURNING id_ficha_atencion INTO ficha;
  FOR par IN SELECT * FROM (VALUES
    ('identificacion','observacionesIdentificacion'),('motivo-consulta','relato'),('analisis-riesgo','analisis'),
    ('plan-seguridad','plan'),('entrevista-inicial','detalle'),('observaciones','detalle')) x(seccion,campo) LOOP
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,par.seccion,jsonb_build_object(par.campo,'Relato sintético'));
  END LOOP;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido) VALUES(ficha,'salud','{}'::jsonb);
  BEGIN
    UPDATE new_horizons.ficha_atencion_seccion SET contenido='{"otroCampo":"valor"}' WHERE ficha_atencion_id=ficha AND seccion='salud';
    RAISE EXCEPTION 'Se aceptó una clave fuera de las narrativas';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE new_horizons.ficha_atencion_seccion SET contenido='{"detalle":"relato","extra":"valor"}' WHERE ficha_atencion_id=ficha AND seccion='observaciones';
    RAISE EXCEPTION 'Se aceptó una clave adicional en narrativa';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
