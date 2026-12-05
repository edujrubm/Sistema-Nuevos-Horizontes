BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo reporte',true);
DO $$
DECLARE b bigint; exp bigint; inicial bigint; seguimiento bigint; anterior bigint; fila record;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo reporte') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_en,en_gestacion)
    VALUES(exp,'INICIAL','CONFIRMADA','2026-01-10 12:00+00',false) RETURNING id_ficha_atencion INTO inicial;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en,en_gestacion)
    VALUES(exp,'SEGUIMIENTO',1,'CONFIRMADA','2026-01-15 12:00+00',false) RETURNING id_ficha_atencion INTO anterior;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en,en_gestacion)
    VALUES(exp,'SEGUIMIENTO',1,'CONFIRMADA','2026-01-20 12:00+00',true) RETURNING id_ficha_atencion INTO seguimiento;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en,en_gestacion)
    VALUES(exp,'SEGUIMIENTO',1,'BORRADOR','2026-01-25 12:00+00',false);
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en,en_gestacion)
    VALUES(exp,'SEGUIMIENTO',1,'CONFIRMADA','2026-02-01 06:00+00',false);
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,fecha_nacimiento)
    VALUES(inicial,'2000-01-01'),(seguimiento,'1990-01-01');
  -- Una modificación posterior de la ficha anterior no cambia el criterio de creación.
  UPDATE new_horizons.ficha_atencion SET lugar='Corrección sintética' WHERE id_ficha_atencion=inicial;
  SELECT * INTO STRICT fila FROM new_horizons.reporteria_mujeres_periodo('2026-01-01','2026-02-01') WHERE beneficiaria_id=b;
  IF fila.ficha_atencion_id<>seguimiento OR fila.edad_cierre<>36 THEN RAISE EXCEPTION 'La fuente general no seleccionó la ficha más reciente'; END IF;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.reporteria_gestacion_periodo('2026-01-01','2026-02-01') WHERE beneficiaria_id=b AND ficha_atencion_id=seguimiento AND en_gestacion) THEN
    RAISE EXCEPTION 'La gestación no procede de la ficha más reciente';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.reporteria_mujeres_por_tipo_periodo('2026-01-01','2026-02-01','INICIAL') WHERE beneficiaria_id=b AND ficha_atencion_id=inicial) THEN
    RAISE EXCEPTION 'La fuente inicial no seleccionó la ficha inicial';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.reporteria_mujeres_por_tipo_periodo('2026-01-01','2026-02-01','SEGUIMIENTO') WHERE beneficiaria_id=b AND ficha_atencion_id=seguimiento) THEN
    RAISE EXCEPTION 'La fuente de seguimiento no seleccionó la ficha más reciente';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.reporteria_primera_atencion_periodo('2026-01-01','2026-02-01') WHERE beneficiaria_id=b AND ficha_atencion_id=inicial) THEN
    RAISE EXCEPTION 'Cambió la primera atención histórica';
  END IF;
  BEGIN
    PERFORM * FROM new_horizons.reporteria_mujeres_por_tipo_periodo('2026-01-01','2026-02-01','OTRA');
    RAISE EXCEPTION 'Se aceptó un tipo inválido';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM='Se aceptó un tipo inválido' THEN RAISE; END IF; END;
END $$;
ROLLBACK;
