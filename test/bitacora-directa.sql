BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo bitácora',true);
DO $$
DECLARE beneficiaria bigint; expediente bigint; otro_expediente bigint; hijo bigint; ajeno bigint; entrada bigint; tipo bigint; responsable bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Beneficiaria de ensayo') RETURNING id_beneficiaria INTO beneficiaria;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES (beneficiaria) RETURNING id_expediente INTO expediente;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_en)
    VALUES (expediente,'INICIAL','CONFIRMADA','2026-01-10 12:00+00');
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Otra beneficiaria') RETURNING id_beneficiaria INTO beneficiaria;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES (beneficiaria) RETURNING id_expediente INTO otro_expediente;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (expediente,'Niño de ensayo') RETURNING nino_id INTO hijo;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (otro_expediente,'Otro niño') RETURNING nino_id INTO ajeno;
  SELECT tipo_accion_evolutiva_id INTO STRICT tipo FROM new_horizons.tipo_accion_evolutiva WHERE codigo='AREA_LEGAL';
  INSERT INTO new_horizons.empleado(id_empleado,nombre,rol_id) VALUES (987654,'Otra profesional de ensayo',1) RETURNING id_empleado INTO responsable;
  INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,nino_id,tipo_accion_evolutiva_id,accion,contenido,fecha_atencion,profesional_id,capturado_por)
    VALUES (expediente,1,hijo,tipo,'Acción','Contenido','2026-01-20 12:00+00',1,1) RETURNING id INTO entrada;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.v_hoja_evolutiva WHERE id=entrada AND nino_id=hijo AND formulario_id IS NULL) THEN
    RAISE EXCEPTION 'La vista no conserva el hijo y expediente';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.reporteria_acciones_primera_atencion_periodo('2026-01-01','2026-02-01') WHERE entrada_id=entrada) THEN
    RAISE EXCEPTION 'La acción directa no aparece en el reporte de primera atención';
  END IF;
  INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,tipo_accion_evolutiva_id,accion,contenido,fecha_atencion,profesional_id,capturado_por)
    VALUES (expediente,1,tipo,'Otra acción','Contenido',clock_timestamp(),responsable,1);
  BEGIN
    INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,nino_id,tipo_accion_evolutiva_id,accion,contenido,fecha_atencion,profesional_id,capturado_por)
      VALUES (expediente,1,ajeno,tipo,'Acción','Contenido',clock_timestamp(),1,1);
    RAISE EXCEPTION 'Se aceptó un niño de otro expediente';
  EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  PERFORM set_config('new_horizons.actor_id','2',true);
  BEGIN
    INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,tipo_accion_evolutiva_id,accion,contenido,fecha_atencion,profesional_id,capturado_por)
      VALUES (expediente,1,tipo,'Acción','Contenido',clock_timestamp(),1,1);
    RAISE EXCEPTION 'Se aceptó una autoría distinta del actor';
  EXCEPTION WHEN check_violation THEN NULL; END;
  PERFORM set_config('new_horizons.actor_id','1',true);
  BEGIN
    INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,accion,contenido,fecha_atencion,profesional_id,capturado_por)
      VALUES (expediente,1,'Acción','Contenido',clock_timestamp(),1,1);
    RAISE EXCEPTION 'Se aceptó una entrada sin tipo de acción';
  EXCEPTION WHEN not_null_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='entrada_evolutiva' AND registro_id=entrada::text) THEN
    RAISE EXCEPTION 'La entrada no quedó auditada';
  END IF;
END $$;
ROLLBACK;
