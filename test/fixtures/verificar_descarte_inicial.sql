-- Ejecutar sobre PostgreSQL desechable con 046 y la semilla 001.
BEGIN;
DO $$
DECLARE
  ficha new_horizons.ficha_atencion%ROWTYPE;
  hermana new_horizons.ficha_atencion%ROWTYPE;
  persona bigint;
  revision new_horizons.revision_registro%ROWTYPE;
  violacion text;
  otro_empleado bigint;
  otro_actor bigint;
BEGIN
  SELECT * INTO STRICT ficha FROM new_horizons.ficha_atencion WHERE correlativo='SYN-FI-001';
  SELECT * INTO STRICT hermana FROM new_horizons.ficha_atencion WHERE correlativo='SYN-FI-002';
  SELECT beneficiaria_id INTO STRICT persona FROM new_horizons.expediente WHERE id_expediente=ficha.expediente_id;
  PERFORM set_config('new_horizons.motivo','Ensayo de descarte',true);
  PERFORM set_config('new_horizons.actor_id',ficha.creado_por_usuario_id::text,true);
  INSERT INTO new_horizons.empleado(nombre,rol_id)
    SELECT 'Otra cuenta sintética',rol_id FROM new_horizons.empleado
    JOIN new_horizons.usuario USING (id_empleado) WHERE id_usuario=ficha.creado_por_usuario_id
    RETURNING id_empleado INTO otro_empleado;
  INSERT INTO new_horizons.usuario(nombre_usuario,contrasena_hash,id_empleado)
    VALUES ('otro_actor_d16','sintetico',otro_empleado) RETURNING id_usuario INTO otro_actor;
  PERFORM set_config('new_horizons.actor_id',otro_actor::text,true);
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='DESCARTADA' WHERE id_ficha_atencion=ficha.id_ficha_atencion;
    RAISE EXCEPTION 'Se autorizó el descarte sin la persona creadora';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('new_horizons.actor_id',ficha.creado_por_usuario_id::text,true);
  BEGIN
    INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_por_usuario_id)
      VALUES (ficha.expediente_id,'INICIAL','BORRADOR',ficha.creado_por_usuario_id);
    RAISE EXCEPTION 'Se permitió un segundo borrador';
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS violacion=CONSTRAINT_NAME;
    IF violacion <> 'ux_ficha_atencion_inicial_expediente' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,creado_por_usuario_id,area_registradora_id)
      SELECT ficha.expediente_id,'SEGUIMIENTO','BORRADOR',ficha.creado_por_usuario_id,min(id_area)
      FROM new_horizons.area;
    RAISE EXCEPTION 'Se permitió atención de un borrador';
  EXCEPTION WHEN check_violation THEN
    IF SQLERRM <> 'La atención requiere una ficha inicial confirmada' THEN RAISE; END IF;
  END;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA',confirmada_en=clock_timestamp()
    WHERE id_ficha_atencion=hermana.id_ficha_atencion;
  SET CONSTRAINTS ALL IMMEDIATE;
  BEGIN
    DELETE FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=hermana.id_ficha_atencion;
    RAISE EXCEPTION 'Se permitió eliminar una ficha confirmada';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Borrado fisico no permitido' THEN RAISE; END IF;
  END;
  BEGIN
    INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Persona sintética sin ficha');
    RAISE EXCEPTION 'Se permitió una beneficiaria huérfana';
  EXCEPTION WHEN check_violation THEN
    IF SQLERRM <> 'La beneficiaria requiere una ficha inicial' THEN RAISE; END IF;
  END;
  SET CONSTRAINTS ALL DEFERRED;
  BEGIN
    INSERT INTO new_horizons.asignacion_expediente(expediente_id,empleado_id,area_id,asignado_por)
      SELECT ficha.expediente_id,u.id_empleado,a.id_area,u.id_usuario
      FROM new_horizons.usuario u CROSS JOIN LATERAL
        (SELECT min(id_area) AS id_area FROM new_horizons.area) a
      WHERE u.id_usuario=ficha.creado_por_usuario_id;
    BEGIN
      UPDATE new_horizons.ficha_atencion SET estado='DESCARTADA' WHERE id_ficha_atencion=ficha.id_ficha_atencion;
      RAISE EXCEPTION 'Se descartó un expediente con una dependencia protegida';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    IF NOT EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE ficha_atencion_id=ficha.id_ficha_atencion)
      OR NOT EXISTS (SELECT 1 FROM new_horizons.ficha_atencion
        WHERE id_ficha_atencion=ficha.id_ficha_atencion AND estado='BORRADOR')
    THEN RAISE EXCEPTION 'El descarte fallido dejó cambios parciales'; END IF;
    RAISE EXCEPTION 'Revertir la dependencia de prueba';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'Revertir la dependencia de prueba' THEN RAISE; END IF;
  END;
  UPDATE new_horizons.ficha_atencion SET estado='DESCARTADA' WHERE id_ficha_atencion=ficha.id_ficha_atencion;
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha.id_ficha_atencion)
    OR EXISTS (SELECT 1 FROM new_horizons.beneficiaria WHERE id_beneficiaria=persona)
    OR EXISTS (SELECT 1 FROM new_horizons.expediente WHERE id_expediente=ficha.expediente_id)
    OR EXISTS (SELECT 1 FROM new_horizons.revision_registro r
      WHERE r.tabla='ficha_atencion_seccion' AND r.nuevo->>'ficha_atencion_id'=ficha.id_ficha_atencion::text)
  THEN RAISE EXCEPTION 'El descarte dejó datos del borrador'; END IF;
  SELECT * INTO STRICT revision FROM new_horizons.revision_registro
    WHERE tabla='ficha_atencion' AND registro_id=ficha.id_ficha_atencion::text;
  IF revision.operacion <> 'DELETE' OR revision.anterior IS NOT NULL
    OR revision.nuevo IS DISTINCT FROM jsonb_build_object(
      'nombre_beneficiaria','Persona Sintética Aurora',
      'creado_en',ficha.creado_en,'creado_por_usuario_id',ficha.creado_por_usuario_id)
    OR revision.registrado_en < ficha.creado_en
  THEN RAISE EXCEPTION 'El descarte no dejó la auditoría mínima esperada'; END IF;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=hermana.id_ficha_atencion AND estado='CONFIRMADA')
  THEN RAISE EXCEPTION 'El descarte afectó otro expediente'; END IF;
END $$;
SET CONSTRAINTS ALL IMMEDIATE;
ROLLBACK;
