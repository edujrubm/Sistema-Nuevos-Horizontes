BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; par record;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','BORRADOR') RETURNING id_ficha_atencion INTO ficha;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_inicial_entrevistadora v
    JOIN new_horizons.usuario u ON u.id_usuario=v.usuario_id
    JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
    WHERE v.ficha_atencion_id=ficha AND v.nombre_entrevistadora=e.nombre AND v.usuario_id=1) THEN
    RAISE EXCEPTION 'La entrevistadora debe provenir de la cuenta creadora';
  END IF;
  FOR par IN SELECT * FROM (VALUES ('situaciones-riesgo','tiempoEmbarazo'),('episodio-reciente','relato'),
      ('evaluacion','detalle'),('observaciones','entrevistador')) x(seccion,campo) LOOP
    BEGIN
      INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
        VALUES(ficha,par.seccion,jsonb_build_object(par.campo,'ensayo'));
      RAISE EXCEPTION 'Se aceptó la clave obsoleta %',par.campo;
    EXCEPTION WHEN check_violation THEN NULL; END;
  END LOOP;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'analisis-riesgo','{"analisis":"Episodio sintético"}'::jsonb),
          (ficha,'entrevista-inicial','{"detalle":"Evaluación sintética"}'::jsonb);
END $$;
ROLLBACK;
