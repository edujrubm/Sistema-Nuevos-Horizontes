BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; exp bigint; ficha bigint; foto bigint; otra bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(exp,'INICIAL','BORRADOR','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO ficha;
  SELECT ocupacion_id INTO STRICT otra FROM new_horizons.ocupacion WHERE nombre='Otra';
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,ocupacion_id,etnia_otra,nivel_estudio_otro)
    VALUES(ficha,otra,'Etnia sintética','Nivel sintético') RETURNING id INTO foto;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
    RAISE EXCEPTION 'Se confirmó Otra sin descripción';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET ocupacion_otra='Ocupación sintética' WHERE id=foto;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=ficha;
  IF (SELECT count(*) FROM new_horizons.valor_otro_ficha_inicial WHERE seccion='datos-generales'
      AND ((campo='otraEtnia' AND valor_normalizado='etnia sintetica') OR (campo='otroNivelEscolaridad' AND valor_normalizado='nivel sintetico')))<>2 THEN
    RAISE EXCEPTION 'No se conservaron las clasificaciones de Otros'; END IF;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,'datos-generales','{"otraEtnia":"Dato duplicado"}'::jsonb);
    RAISE EXCEPTION 'Se aceptó duplicación JSON';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'entrevista-inicial','{"texto":"Relato sintético"}'::jsonb);
END $$;
ROLLBACK;
