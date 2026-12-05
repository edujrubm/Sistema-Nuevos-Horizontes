BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; e bigint; f bigint; a bigint; p bigint;
BEGIN
  -- Antes de los 18 se permite confirmar sin acompañante.
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Menor sintética','2009-01-02') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO e;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(e,'INICIAL','BORRADOR','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO f;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=f AND consideracion_edad='MENOR') THEN
    RAISE EXCEPTION 'No se clasificó a la persona menor'; END IF;
  BEGIN
    INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id,parentesco_codigo) VALUES(f,'MADRE');
    RAISE EXCEPTION 'Se aceptó acompañante sin nombre';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id,nombre,parentesco_codigo) VALUES(f,'Persona','OTRO');
    RAISE EXCEPTION 'Se aceptó Otro sin descripción';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id,nombre,parentesco_codigo,otro_parentesco)
    VALUES(f,'Persona','OTRO','Vecina') RETURNING id INTO a;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_revision_edad_ficha_inicial WHERE id_ficha_atencion=f AND falta_dpi_acompanante) THEN
    RAISE EXCEPTION 'No se conserva aviso de DPI'; END IF;

  -- Al cumplir 18 comienza el año en que la profesional selecciona la consideración.
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Gracia sintética','2008-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO e;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(e,'INICIAL','BORRADOR','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO f;
  BEGIN UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f;
    RAISE EXCEPTION 'Se aceptó gracia sin selección';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA',consideracion_edad='MENOR' WHERE id_ficha_atencion=f;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_revision_edad_ficha_inicial WHERE id_ficha_atencion=f AND verificar_informacion_gracia) THEN
    RAISE EXCEPTION 'No se señaló la verificación durante la gracia'; END IF;

  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Mayor sintética','2007-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO e;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(e,'INICIAL','CONFIRMADA','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO f;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=f AND consideracion_edad='MAYOR') THEN
    RAISE EXCEPTION 'No se clasificó a la persona fuera del período de gracia'; END IF;

  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Sin fecha sintética') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO e;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(e,'INICIAL','CONFIRMADA','2026-01-01 12:00+00');
    RAISE EXCEPTION 'Se aceptó ficha sin fecha de nacimiento';
  EXCEPTION WHEN check_violation THEN NULL; END;

  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Borrador sintético','2010-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO e;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha) VALUES(e,'INICIAL','BORRADOR','2026-01-01 12:00+00') RETURNING id_ficha_atencion INTO f;
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento) VALUES('Identidad existente','4444444444444','DPI_CUI') RETURNING id INTO p;
  INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id,persona_relacionada_id,parentesco_codigo) VALUES(f,p,'MADRE') RETURNING id INTO a;
  BEGIN
    UPDATE new_horizons.acompanante_ficha_inicial SET nombre='Nombre contradictorio' WHERE id=a;
    RAISE EXCEPTION 'Se aceptó un nombre contradictorio en borrador';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
