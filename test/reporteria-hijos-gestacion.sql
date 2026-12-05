-- Sólo para PostgreSQL sintético; todos los datos se revierten.
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),
       set_config('new_horizons.motivo','Ensayo de niñez',true);
DO $$
DECLARE beneficiaria bigint; expediente bigint; ficha bigint; n integer;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Beneficiaria sintética') RETURNING id_beneficiaria INTO beneficiaria;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(beneficiaria) RETURNING id_expediente INTO expediente;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_en,en_gestacion,en_lactancia)
    VALUES(expediente,'INICIAL','CONFIRMADA','2026-01-10 12:00:00+00',true,false) RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.nino(expediente_id,nombre,genero) VALUES
    (expediente,'Niña sintética','F'),(expediente,'Niño sintético','M'),(expediente,'Registro sintético','O');
  INSERT INTO new_horizons.nino(expediente_id,nombre,genero,activo,inactivado_en,motivo_inactivacion)
    VALUES(expediente,'Registro inactivo','F',false,clock_timestamp(),'Ensayo sintético');
  SELECT count(*) INTO n FROM new_horizons.reporteria_hijos_periodo('2026-01-01','2026-02-01') h WHERE h.beneficiaria_id=beneficiaria;
  IF n<>3 THEN RAISE EXCEPTION 'Se esperaban tres registros activos, se encontraron %',n; END IF;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.reporteria_hijos_periodo('2026-01-01','2026-02-01') h WHERE h.beneficiaria_id=beneficiaria AND h.genero='O') THEN
    RAISE EXCEPTION 'No debe descartarse un valor de género distinto';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.reporteria_gestacion_periodo('2026-01-01','2026-02-01') g
      WHERE g.beneficiaria_id=beneficiaria AND g.ficha_atencion_id=ficha AND g.en_gestacion IS TRUE) THEN
    RAISE EXCEPTION 'No se conservó la gestación de la ficha seleccionada';
  END IF;
END $$;
ROLLBACK;
