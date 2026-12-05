BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo reportería',true);
DO $$
DECLARE beneficiaria bigint; expediente bigint; primera bigint; seguimiento bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Beneficiaria sintética') RETURNING id_beneficiaria INTO beneficiaria;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES (beneficiaria) RETURNING id_expediente INTO expediente;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_en)
    VALUES(expediente,'INICIAL','CONFIRMADA','2026-01-10 12:00+00') RETURNING id_ficha_atencion INTO primera;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(expediente,'SEGUIMIENTO',1,'CONFIRMADA','2026-02-10 12:00+00') RETURNING id_ficha_atencion INTO seguimiento;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id) VALUES(seguimiento);
  IF NOT EXISTS (SELECT 1 FROM new_horizons.reporteria_primera_atencion_periodo('2026-01-01','2026-02-01') p
    WHERE p.expediente_id=expediente AND p.ficha_atencion_id=primera) THEN
    RAISE EXCEPTION 'No se identificó la primera atención histórica';
  END IF;
  IF EXISTS (SELECT 1 FROM new_horizons.reporteria_primera_atencion_periodo('2026-02-01','2026-03-01') p WHERE p.expediente_id=expediente) THEN
    RAISE EXCEPTION 'Un seguimiento no es una primera atención';
  END IF;
  IF EXISTS (SELECT 1 FROM new_horizons.reporteria_demografia_periodo('2026-01-01','2026-02-01') d WHERE d.beneficiaria_id=beneficiaria) THEN
    RAISE EXCEPTION 'La ficha sin fotografía no pertenece al desglose demográfico';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.reporteria_demografia_periodo('2026-02-01','2026-03-01') d WHERE d.beneficiaria_id=beneficiaria) THEN
    RAISE EXCEPTION 'La ficha con fotografía debe aparecer en el desglose';
  END IF;
END $$;
ROLLBACK;
