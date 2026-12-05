BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; campo text;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','BORRADOR') RETURNING id_ficha_atencion INTO ficha;
  FOREACH campo IN ARRAY ARRAY['nombre','edad','tipoDocumento','cuiPasaporte','ocupacion',
    'ingresoMensual','lugarTrabajo','conocimientoViolenciaSexual','relacionParentesco'] LOOP
    BEGIN
      INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
        VALUES(ficha,'agresores',jsonb_build_object(campo,'ensayo'));
      RAISE EXCEPTION 'Se aceptó el campo estructurado %',campo;
    EXCEPTION WHEN check_violation THEN NULL; END;
  END LOOP;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'entrevista-inicial','{"detalle":"Narrativa sintética"}'::jsonb);
END $$;
ROLLBACK;
