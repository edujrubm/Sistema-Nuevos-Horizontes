BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; seguimiento bigint; acompanante bigint; persona bigint;
BEGIN
  IF (SELECT count(*) FROM new_horizons.parentesco_acompanante)<>9 THEN RAISE EXCEPTION 'Catálogo de parentescos incompleto'; END IF;
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Menor sintética') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','BORRADOR') RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id,nombre,parentesco_codigo)
    VALUES(ficha,'Acompañante sintético','MADRE') RETURNING id INTO acompanante;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_aviso_dpi_acompanante WHERE ficha_atencion_id=ficha AND falta_dpi) THEN
    RAISE EXCEPTION 'Falta el aviso de DPI'; END IF;
  UPDATE new_horizons.acompanante_ficha_inicial SET dpi='1234567899999' WHERE id=acompanante;
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento)
    VALUES('Acompañante sintético','1234567899999','DPI_CUI') RETURNING id INTO persona;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.acompanante_ficha_inicial WHERE id=acompanante AND persona_relacionada_id=persona)
     OR EXISTS(SELECT 1 FROM new_horizons.v_aviso_dpi_acompanante WHERE ficha_atencion_id=ficha AND falta_dpi) THEN
    RAISE EXCEPTION 'No se vinculó la identidad o persiste el aviso'; END IF;
  UPDATE new_horizons.persona_relacionada SET nombre='Nombre actualizado' WHERE id=persona;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.acompanante_ficha_inicial WHERE id=acompanante AND nombre='Acompañante sintético') THEN
    RAISE EXCEPTION 'Cambió el nombre declarado en la ficha'; END IF;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado)
    VALUES(exp,'SEGUIMIENTO',1,'BORRADOR') RETURNING id_ficha_atencion INTO seguimiento;
  BEGIN
    INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id) VALUES(seguimiento);
    RAISE EXCEPTION 'Se aceptó acompañante en seguimiento';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
