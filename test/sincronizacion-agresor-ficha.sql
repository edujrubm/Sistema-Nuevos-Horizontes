BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; p bigint; a bigint; f1 bigint; f2 bigint; f3 bigint; f4 bigint; otro bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento) VALUES('Original','1111111111111','DPI_CUI') RETURNING id INTO p;
  INSERT INTO new_horizons.agresor(persona_id,edad,ocupacion) VALUES(p,30,'Inicial') RETURNING agresor_id INTO a;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_en) VALUES(exp,'INICIAL','CONFIRMADA','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO f1;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,nombre_atencion,edad_atencion,ocupacion_atencion)
    VALUES(a,f1,'Original',30,'Inicial');
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',1,'BORRADOR','2026-03-01 12:00+00') RETURNING id_ficha_atencion INTO f2;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,nombre_atencion,tipo_documento_atencion,documento_atencion,edad_atencion)
    VALUES(a,f2,'Nombre corregido','DPI_CUI','1111111111111',32);
  IF NOT EXISTS(SELECT 1 FROM new_horizons.agresor WHERE agresor_id=a AND edad=30) THEN RAISE EXCEPTION 'Un borrador cambió los datos vigentes'; END IF;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f2;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.agresor WHERE agresor_id=a AND edad=32 AND ocupacion='Inicial')
     OR NOT EXISTS(SELECT 1 FROM new_horizons.persona_relacionada WHERE id=p AND nombre='Nombre corregido' AND cui='1111111111111') THEN
    RAISE EXCEPTION 'La confirmación no actualizó los datos o no conservó el dato faltante'; END IF;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',1,'BORRADOR','2026-02-01 12:00+00') RETURNING id_ficha_atencion INTO f3;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,nombre_atencion,edad_atencion)
    VALUES(a,f3,'Nombre anterior',31);
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f3;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.agresor WHERE agresor_id=a AND edad=32)
     OR NOT EXISTS(SELECT 1 FROM new_horizons.persona_relacionada WHERE id=p AND nombre='Nombre corregido') THEN
    RAISE EXCEPTION 'Un seguimiento anterior modificó datos vigentes'; END IF;
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento) VALUES('Otra persona','2222222222222','DPI_CUI') RETURNING id INTO otro;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',1,'BORRADOR','2026-04-01 12:00+00') RETURNING id_ficha_atencion INTO f4;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,tipo_documento_atencion,documento_atencion)
    VALUES(a,f4,'DPI_CUI','2222222222222');
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f4;
    RAISE EXCEPTION 'Se aceptó un DPI de otra identidad';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=f4 AND estado='BORRADOR') THEN
    RAISE EXCEPTION 'La confirmación conflictiva no se revirtió'; END IF;
END $$;
ROLLBACK;
