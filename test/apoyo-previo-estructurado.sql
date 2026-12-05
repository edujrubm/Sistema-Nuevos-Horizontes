BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; exp bigint; ficha bigint; apoyo bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha,recibio_apoyo_previo)
    VALUES(exp,'INICIAL','BORRADOR','2026-01-01 12:00+00',true) RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.apoyo_previo_ficha(ficha_atencion_id) VALUES(ficha) RETURNING id INTO apoyo;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se aceptó apoyo incompleto';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE new_horizons.apoyo_previo_ficha SET fecha_inicio='2026-01-02',fecha_fin='2026-01-01' WHERE id=apoyo;
    RAISE EXCEPTION 'Se aceptaron fechas invertidas';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.apoyo_previo_ficha SET lugar='Lugar sintético',tipo_apoyo='Asesoría',
    fecha_inicio='2026-01-01',fecha_fin='2026-01-01',trae_denuncia=false WHERE id=apoyo;
  BEGIN
    INSERT INTO new_horizons.apoyo_previo_ficha(ficha_atencion_id) VALUES(ficha);
    RAISE EXCEPTION 'Se aceptó un segundo apoyo';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,'apoyo-recibido','{"recibioApoyo":"SI"}'::jsonb);
    RAISE EXCEPTION 'Se aceptó duplicación en JSON';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
END $$;
COMMIT;
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
BEGIN
  BEGIN
    UPDATE new_horizons.apoyo_previo_ficha SET tipo_apoyo='Otro' WHERE tipo_apoyo='Asesoría';
    RAISE EXCEPTION 'Se permitió modificar sin autorización';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
