BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo residencial',true);
DO $$
DECLARE primera bigint; segunda bigint; municipio bigint;
BEGIN
  SELECT municipio_id INTO STRICT municipio FROM new_horizons.municipio ORDER BY municipio_id LIMIT 1;
  INSERT INTO new_horizons.residencia(municipio_residencia_id) VALUES (municipio) RETURNING id_residencia INTO primera;
  INSERT INTO new_horizons.residencia(municipio_residencia_id) VALUES (municipio) RETURNING id_residencia INTO segunda;
  INSERT INTO new_horizons.area_residencial_categoria(residencia_id,categoria_codigo,detalle) VALUES
    (primera,'COLONIA','Colonia inicial'),(primera,'ZONA','03'),(segunda,'COLONIA','Colonia inicial');
  UPDATE new_horizons.area_residencial_categoria SET detalle='Colonia cambiada'
    WHERE residencia_id=primera AND categoria_codigo='COLONIA';
  IF NOT EXISTS (SELECT 1 FROM new_horizons.residencia_categoria_transicion
      WHERE residencia_id=segunda AND codigo='COLONIA' AND detalle='Colonia inicial') THEN
    RAISE EXCEPTION 'La modificación afectó otra residencia';
  END IF;
  IF (SELECT count(*) FROM new_horizons.residencia_categoria_transicion WHERE residencia_id=primera)<>3
     OR NOT EXISTS (SELECT 1 FROM new_horizons.residencia_categoria_transicion
       WHERE residencia_id=primera AND codigo='ZONA' AND detalle='03')
     OR NOT EXISTS (SELECT 1 FROM new_horizons.residencia_categoria_transicion
       WHERE residencia_id=primera AND codigo='MUNICIPIO') THEN
    RAISE EXCEPTION 'No se conservaron categorías múltiples, zona o municipio';
  END IF;
  BEGIN
    INSERT INTO new_horizons.area_residencial_categoria(residencia_id,categoria_codigo,detalle)
      VALUES (primera,'ZONA','04');
    RAISE EXCEPTION 'Se aceptó una categoría duplicada';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.area_residencial_categoria(residencia_id,categoria_codigo,detalle)
      VALUES (9223372036854775807,'ZONA','01');
    RAISE EXCEPTION 'Se aceptó una residencia inexistente';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro
      WHERE tabla='area_residencial_categoria' AND operacion='UPDATE' AND nuevo->>'residencia_id'=primera::text) THEN
    RAISE EXCEPTION 'La actualización no quedó auditada';
  END IF;
  IF to_regclass('new_horizons.area_residencial') IS NOT NULL THEN
    RAISE EXCEPTION 'El grupo residencial vacío todavía existe';
  END IF;
END $$;
ROLLBACK;
