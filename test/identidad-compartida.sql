BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo sintético',true);
DO $$
DECLARE persona bigint; otra bigint; beneficiaria bigint; expediente bigint; hijo bigint; hijo2 bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Beneficiaria de ensayo') RETURNING id_beneficiaria INTO beneficiaria;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES (beneficiaria) RETURNING id_expediente INTO expediente;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (expediente,'Niño de ensayo') RETURNING nino_id INTO hijo;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (expediente,'Niña de ensayo') RETURNING nino_id INTO hijo2;
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento)
    VALUES ('Persona de ensayo','DPI-PRUEBA','DPI_CUI') RETURNING id INTO persona;
  INSERT INTO new_horizons.padre_nino(nino_id,tipo_vinculo,persona_id)
    VALUES (hijo,'BIOLOGICO',persona),(hijo,'LEGAL',persona),(hijo2,'BIOLOGICO',persona);
  INSERT INTO new_horizons.agresor(persona_id) VALUES (persona);
  BEGIN
    INSERT INTO new_horizons.padre_nino(nino_id,tipo_vinculo,persona_id) VALUES (hijo,'LEGAL',persona);
    RAISE EXCEPTION 'Se aceptó un vínculo duplicado';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento)
      VALUES ('Otro nombre','DPI-PRUEBA','DPI_CUI');
    RAISE EXCEPTION 'Se aceptó un DPI duplicado';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.persona_relacionada(nombre,cui) VALUES ('Otro nombre','DPI-PRUEBA');
    RAISE EXCEPTION 'Se aceptó un DPI duplicado sin tipo';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.agresor(persona_id) VALUES (persona);
    RAISE EXCEPTION 'Se aceptó un rol de agresor duplicado';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES ('Homónimo') RETURNING id INTO otra;
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES ('Homónimo');
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento)
    VALUES ('Pasaporte','DPI-PRUEBA','PASAPORTE');
  BEGIN
    INSERT INTO new_horizons.persona_relacionada(nombre) VALUES (' ');
    RAISE EXCEPTION 'Se aceptó un nombre vacío';
  EXCEPTION WHEN check_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='persona_relacionada' AND registro_id=persona::text)
     OR NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='agresor') THEN
    RAISE EXCEPTION 'Falta auditoría de identidad o de rol';
  END IF;
END $$;
ROLLBACK;
