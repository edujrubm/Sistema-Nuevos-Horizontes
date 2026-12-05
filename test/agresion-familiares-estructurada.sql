BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,agrede_otros_familiares)
    VALUES(exp,'INICIAL','BORRADOR',true) RETURNING id_ficha_atencion INTO ficha;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó una agresión sin descripción';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion SET familiares_agredidos='Hermana',forma_agresion_familiares='Amenazas'
    WHERE id_ficha_atencion=ficha;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,'situaciones-riesgo','{"agredeOtrosFamiliares":"SI"}'::jsonb);
    RAISE EXCEPTION 'Se aceptó duplicación en JSON';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'entrevista-inicial','{"relato":"Narrativa conservada"}'::jsonb);
END $$;
ROLLBACK;
