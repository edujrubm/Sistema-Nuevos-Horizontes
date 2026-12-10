-- Historial sintético para verificar la consulta D-24 después de la semilla 005.
BEGIN;
SELECT set_config('seed.base_objetivo', :'base_objetivo', true),
       set_config('seed.actor_usuario', :'actor_usuario', true);
SELECT pg_advisory_xact_lock(hashtextextended('new_horizons.seed.coordinacion_d24', 0));

DO $$
DECLARE
  administrador bigint;
  secretaria bigint;
  caso_principal bigint;
  caso_sin_asignacion bigint;
  fecha_objetivo timestamptz;
  original new_horizons.formulario_area%ROWTYPE;
  hijo new_horizons.nino%ROWTYPE;
  autor record;
  variante record;
  ejemplo record;
  autor_alterno bigint;
  empleado_alterno bigint;
  ficha_id bigint;
  encontrada record;
  nombre_hijo text;
  detalle jsonb;
BEGIN
  IF current_database() <> current_setting('seed.base_objetivo')
     OR current_setting('seed.actor_usuario') <> 'qa.administrador_general' THEN
    RAISE EXCEPTION 'La semilla D-24 requiere la base de laboratorio y su cuenta administrativa sintética';
  END IF;

  SELECT id_usuario INTO STRICT administrador FROM new_horizons.usuario
    WHERE nombre_usuario = 'qa.administrador_general' AND activo;
  SELECT id_usuario INTO STRICT secretaria FROM new_horizons.usuario
    WHERE nombre_usuario = 'qa.secretaria' AND activo;
  SELECT expediente_id INTO STRICT caso_principal FROM new_horizons.ficha_atencion
    WHERE correlativo = 'SYN-FI-001' AND creado_por_usuario_id = secretaria AND estado = 'CONFIRMADA';
  SELECT expediente_id INTO STRICT caso_sin_asignacion FROM new_horizons.ficha_atencion
    WHERE correlativo = 'SYN-FI-002' AND creado_por_usuario_id = secretaria AND estado = 'CONFIRMADA';
  IF caso_sin_asignacion = caso_principal OR EXISTS (
    SELECT 1 FROM new_horizons.asignacion_expediente a
    JOIN new_horizons.usuario u ON u.id_empleado = a.empleado_id
    WHERE a.expediente_id = caso_sin_asignacion AND u.nombre_usuario = 'qa.coordinador_guarderia'
      AND a.fecha_inicio <= CURRENT_TIMESTAMP
      AND (a.fecha_fin IS NULL OR a.fecha_fin > CURRENT_TIMESTAMP)
  ) THEN
    RAISE EXCEPTION 'D-24 requiere un expediente sintético separado sin asignación a Coordinación de Guardería';
  END IF;
  PERFORM set_config('new_horizons.motivo', 'Preparación del historial sintético D-24', true);

  FOR variante IN SELECT * FROM (VALUES
    ('MEDICINA_MUJER', 'consulta_medica', 'medico'),
    ('MEDICINA_ADOLESCENTE', 'consulta_medica', 'medico'),
    ('MEDICINA_NINEZ', 'consulta_medica', 'medico'),
    ('PSICOLOGIA_MUJER', 'psicologia_mujer', 'psicologo'),
    ('PSICOLOGIA_NINEZ', 'psicologia_ninez', 'psicologo'),
    ('LEGAL', 'ficha_legal', 'abogado'),
    ('REFERENCIA_LEGAL', 'referencia_legal', 'abogado'),
    ('SOCIAL', 'ficha_social', 'trabajador_social'),
    ('GUARDERIA', 'ficha_guarderia', 'coordinador_guarderia')
  ) AS v(tipo, tabla, rol)
  LOOP
    SELECT u.id_usuario, u.id_empleado, e.rol_id INTO STRICT autor
      FROM new_horizons.usuario u JOIN new_horizons.empleado e USING (id_empleado)
      JOIN new_horizons.rol r ON r.id_rol = e.rol_id
      WHERE u.nombre_usuario = 'qa.' || variante.rol AND r.tipo_rol = variante.rol AND u.activo;
    SELECT * INTO STRICT original FROM new_horizons.formulario_area
      WHERE expediente_id = caso_principal AND tipo = variante.tipo
        AND fecha_atencion = TIMESTAMPTZ '2026-01-20 10:00:00-06'
        AND capturado_por = autor.id_usuario;
    IF original.estado_codigo NOT IN ('BORRADOR', 'CONFIRMADO') THEN
      RAISE EXCEPTION 'El formulario de origen de % ya no tiene el estado de laboratorio', variante.tipo;
    END IF;

    -- Estas cuentas solo figuran como capturistas y firmantes. No tienen una credencial de inicio de sesión.
    PERFORM set_config('new_horizons.actor_id', administrador::text, true);
    SELECT u.id_usuario, u.id_empleado INTO autor_alterno, empleado_alterno
      FROM new_horizons.usuario u JOIN new_horizons.empleado e USING (id_empleado)
      WHERE u.nombre_usuario = 'qa.d24.' || variante.rol AND u.activo
        AND e.rol_id = autor.rol_id AND u.contrasena_hash = 'CUENTA_SIN_LOGIN_SOLO_PRUEBAS_D24';
    IF NOT FOUND THEN
      IF EXISTS (SELECT 1 FROM new_horizons.usuario WHERE nombre_usuario = 'qa.d24.' || variante.rol) THEN
        RAISE EXCEPTION 'La cuenta sintética secundaria de % no coincide con el laboratorio', variante.rol;
      END IF;
      INSERT INTO new_horizons.empleado(nombre, rol_id)
        VALUES ('Segunda autoría sintética D-24 ' || variante.rol, autor.rol_id)
        RETURNING id_empleado INTO empleado_alterno;
      INSERT INTO new_horizons.usuario(nombre_usuario, id_empleado, contrasena_hash, activo)
        VALUES ('qa.d24.' || variante.rol, empleado_alterno, 'CUENTA_SIN_LOGIN_SOLO_PRUEBAS_D24', true)
        RETURNING id_usuario INTO autor_alterno;
    END IF;

    FOR ejemplo IN SELECT * FROM (VALUES
      ('principal',    12, 'CONFIRMADO', autor.id_usuario, autor.id_empleado, caso_principal,
       original.estado_codigo = 'BORRADOR'),
      ('segunda',      13, 'CONFIRMADO', autor_alterno, empleado_alterno, caso_principal, true),
      ('borrador',     14, 'BORRADOR',   autor_alterno, empleado_alterno, caso_principal,
       original.estado_codigo = 'CONFIRMADO'),
      ('sin_asignar',  15, 'CONFIRMADO', autor_alterno, empleado_alterno, caso_sin_asignacion,
       variante.tipo = 'GUARDERIA')
    ) AS x(clave, hora, estado, usuario_id, empleado_id, expediente_id, necesario)
    WHERE necesario
    LOOP
      fecha_objetivo := TIMESTAMPTZ '2026-01-20 00:00:00-06' + make_interval(hours => ejemplo.hora);
      SELECT f.capturado_por, f.estado_codigo INTO encontrada FROM new_horizons.formulario_area f
        WHERE f.expediente_id = ejemplo.expediente_id AND f.tipo = variante.tipo
          AND f.fecha_atencion = fecha_objetivo;
      IF FOUND THEN
        IF encontrada.capturado_por IS DISTINCT FROM ejemplo.usuario_id OR encontrada.estado_codigo <> ejemplo.estado THEN
          RAISE EXCEPTION 'Ya existe una ficha distinta en la posición reservada de % (%).', variante.tipo, ejemplo.clave;
        END IF;
        CONTINUE;
      END IF;

      PERFORM set_config('new_horizons.actor_id', ejemplo.usuario_id::text, true);
      hijo := NULL;
      IF variante.tipo = 'GUARDERIA' THEN
        nombre_hijo := 'Niño sintético Guardería D-24 ' || ejemplo.clave;
        SELECT * INTO hijo FROM new_horizons.nino
          WHERE expediente_id = ejemplo.expediente_id AND nombre = nombre_hijo;
        IF NOT FOUND THEN
          INSERT INTO new_horizons.nino(expediente_id, nombre, fecha_nac, genero, reconocido)
            VALUES (ejemplo.expediente_id, nombre_hijo, DATE '2016-06-10', 'M', false)
            RETURNING * INTO hijo;
        END IF;
      END IF;

      INSERT INTO new_horizons.formulario_area(
        expediente_id, nino_id, tipo, estado_codigo, fecha_atencion, profesional_id, capturado_por,
        nombre_atencion, fecha_nacimiento_atencion, documento_identificacion_atencion, tipo_documento_atencion
      ) VALUES (
        ejemplo.expediente_id, coalesce(hijo.nino_id, original.nino_id), variante.tipo, 'BORRADOR',
        fecha_objetivo, ejemplo.empleado_id, ejemplo.usuario_id, coalesce(hijo.nombre, original.nombre_atencion),
        coalesce(hijo.fecha_nac, original.fecha_nacimiento_atencion),
        original.documento_identificacion_atencion, original.tipo_documento_atencion
      ) RETURNING id INTO ficha_id;

      EXECUTE format('SELECT to_jsonb(d) FROM new_horizons.%I d WHERE formulario_id = $1', variante.tabla)
        INTO STRICT detalle USING original.id;
      detalle := detalle || jsonb_build_object('formulario_id', ficha_id);
      IF variante.tipo = 'GUARDERIA' THEN
        detalle := detalle || jsonb_build_object('numero_ficha', 'LAB-D24-' || ejemplo.clave);
      END IF;
      EXECUTE format(
        'INSERT INTO new_horizons.%1$I SELECT (jsonb_populate_record(NULL::new_horizons.%1$I, $1)).*',
        variante.tabla
      ) USING detalle;

      IF variante.tipo IN ('PSICOLOGIA_MUJER', 'PSICOLOGIA_NINEZ') THEN
        INSERT INTO new_horizons.psicologia_examen_mental(formulario_id, apariencia)
          VALUES (ficha_id, 'Observación sintética D-24');
        IF variante.tipo = 'PSICOLOGIA_MUJER' AND ejemplo.estado = 'CONFIRMADO' THEN
          PERFORM new_horizons.confirmar_foto_hijos_psicologia(ficha_id);
        END IF;
      ELSIF variante.tipo = 'GUARDERIA' THEN
        INSERT INTO new_horizons.guarderia_responsable(formulario_id, nombre, cui, relacion, telefono)
          VALUES (ficha_id, 'Responsable sintético D-24', '0000000000777', 'Familiar', '00000000');
      END IF;

      -- Prepara el estado histórico para una prueba de lectura con integridad, firma y auditoría de PostgreSQL.
      IF ejemplo.estado = 'CONFIRMADO' THEN
        UPDATE new_horizons.formulario_area
          SET estado_codigo = 'CONFIRMADO', motivo_cambio = 'Preparación del historial sintético D-24'
          WHERE id = ficha_id;
      END IF;
    END LOOP;
  END LOOP;
END $$;

COMMIT;
