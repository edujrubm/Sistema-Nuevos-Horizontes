BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE item record; exp bigint; cabecera bigint; guarderia bigint; legal bigint;
BEGIN
  SELECT expediente_id INTO STRICT exp FROM new_horizons.nino WHERE nino_id=100;
  FOR item IN SELECT * FROM (VALUES
    ('MEDICINA_NINEZ','consulta_medica',true),('MEDICINA_ADOLESCENTE','consulta_medica',false),
    ('MEDICINA_MUJER','consulta_medica',false),('GUARDERIA','ficha_guarderia',true),
    ('LEGAL','ficha_legal',false),('SOCIAL','ficha_social',false),
    ('PSICOLOGIA_MUJER','psicologia_mujer',false),('PSICOLOGIA_NINEZ','psicologia_ninez',true),
    ('REFERENCIA_LEGAL','referencia_legal',false)
  ) AS v(tipo,tabla,es_nino) LOOP
    INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
      SELECT exp,CASE WHEN item.es_nino THEN 100 ELSE NULL END,t.area_id,item.tipo,'BORRADOR',clock_timestamp(),1,1
      FROM new_horizons.tipo_formulario t WHERE t.codigo=item.tipo RETURNING id INTO cabecera;
    EXECUTE format('INSERT INTO new_horizons.%I(formulario_id) VALUES ($1)',item.tabla) USING cabecera;
    IF item.tipo='GUARDERIA' THEN guarderia:=cabecera; END IF;
    IF item.tipo='LEGAL' THEN legal:=cabecera; END IF;
  END LOOP;
  SET CONSTRAINTS ALL IMMEDIATE;
  BEGIN
    INSERT INTO new_horizons.ficha_legal(formulario_id) VALUES(guarderia);
    RAISE EXCEPTION 'Se permitió detalle de otro tipo';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  BEGIN
    UPDATE new_horizons.formulario_area SET tipo='REFERENCIA_LEGAL' WHERE id=legal;
    RAISE EXCEPTION 'Se permitió cambiar el tipo';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='Se permitió cambiar el tipo' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons'
    AND table_name IN ('consulta_medica','ficha_guarderia','ficha_legal','ficha_social',
      'psicologia_mujer','psicologia_ninez','referencia_legal') AND column_name='tipo') THEN
    RAISE EXCEPTION 'El tipo sigue duplicado en un detalle';
  END IF;
END $$;
ROLLBACK;
