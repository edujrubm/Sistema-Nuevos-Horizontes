BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo cónyuge',true);
DO $$
DECLARE expediente bigint; area bigint; f1 bigint; f2 bigint; f3 bigint; persona bigint; sin_rol bigint; conyuge bigint;
BEGIN
  IF to_regclass('new_horizons.familiar_declarado') IS NOT NULL THEN
    RAISE EXCEPTION 'La tabla general retirada aún existe';
  END IF;
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  SELECT area_id INTO STRICT area FROM new_horizons.tipo_formulario WHERE codigo='PSICOLOGIA_MUJER';
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES (expediente,area,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO f1;
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES (expediente,area,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO f2;
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES (expediente,area,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO f3;
  INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES (f1),(f2),(f3);
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES ('Nombre de ensayo') RETURNING id INTO persona;
  INSERT INTO new_horizons.padre_nino(nino_id,persona_id,tipo_vinculo) VALUES (100,persona,'BIOLOGICO');
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES ('Sin rol de ensayo') RETURNING id INTO sin_rol;
  BEGIN
    INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,persona_relacionada_id,nombre_atencion)
      VALUES (f1,persona,'Nombre contradictorio');
    RAISE EXCEPTION 'Se aceptaron datos contradictorios';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,persona_relacionada_id)
      VALUES (f1,sin_rol);
    RAISE EXCEPTION 'Se aceptó una identidad sin rol autorizado';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,persona_relacionada_id,edad_atencion,religion_atencion)
    VALUES (f1,persona,35,'Religión de ensayo') RETURNING id INTO conyuge;
  UPDATE new_horizons.persona_relacionada SET nombre='Nombre posterior' WHERE id=persona;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_conyuge
      WHERE id=conyuge AND nombre_atencion='Nombre de ensayo' AND edad_atencion=35 AND religion_atencion='Religión de ensayo') THEN
    RAISE EXCEPTION 'No se conservó el dato de la atención';
  END IF;
  INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,nombre_atencion)
    VALUES (f2,'Cónyuge sin identidad compartida');
  IF EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_conyuge WHERE formulario_id=f3) THEN
    RAISE EXCEPTION 'La ficha sin cónyuge debe poder quedar vacía';
  END IF;
  BEGIN
    INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,nombre_atencion) VALUES (f1,'Duplicado');
    RAISE EXCEPTION 'Se aceptó un segundo cónyuge en la ficha';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro
      WHERE tabla='psicologia_mujer_conyuge' AND registro_id=conyuge::text AND operacion='INSERT') THEN
    RAISE EXCEPTION 'El cónyuge no quedó auditado';
  END IF;
END $$;
ROLLBACK;
