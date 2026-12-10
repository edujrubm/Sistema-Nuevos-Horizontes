-- Escenarios sintéticos sobre 001. Ejecutar con semilla-laboratorio.cjs.
BEGIN;
SELECT set_config('seed.base_objetivo', :'base_objetivo', true),
       set_config('seed.actor_usuario', :'actor_usuario', true);
SELECT pg_advisory_xact_lock(hashtextextended('new_horizons.seed.escenarios_b1', 0));

DO $$
DECLARE
  actor bigint;
  secretaria bigint;
  caso_id bigint;
  otro_expediente bigint;
  ficha bigint;
  borrador bigint;
  beneficiaria_borrador bigint;
  residencia_borrador bigint;
  foto_borrador bigint;
  agresor_demo bigint;
  persona_agresora bigint;
  hijo bigint;
  padre bigint;
  formulario bigint;
  estancia bigint;
  movimiento bigint;
  destino record;
  autor record;
  variante record;
BEGIN
  IF current_database() <> current_setting('seed.base_objetivo')
     OR current_setting('seed.actor_usuario') <> 'qa.administrador_general' THEN
    RAISE EXCEPTION 'La semilla requiere el laboratorio y su cuenta administrativa sintética';
  END IF;
  SELECT id_usuario INTO STRICT actor FROM new_horizons.usuario
    WHERE nombre_usuario='qa.administrador_general' AND activo;
  SELECT id_usuario INTO STRICT secretaria FROM new_horizons.usuario
    WHERE nombre_usuario='qa.secretaria' AND activo;
  PERFORM set_config('new_horizons.motivo','Escenarios sintéticos de B.1',true);
  SELECT id_ficha_atencion,expediente_id INTO STRICT ficha,caso_id FROM new_horizons.ficha_atencion
    WHERE correlativo='SYN-FI-001' AND creado_por_usuario_id=secretaria;
  SELECT expediente_id INTO STRICT otro_expediente FROM new_horizons.ficha_atencion
    WHERE correlativo='SYN-FI-002' AND creado_por_usuario_id=secretaria;

  -- Un expediente con accesos, otro confirmado sin asignaciones y tres iniciales en borrador.
  PERFORM set_config('new_horizons.actor_id',secretaria::text,true);
  SELECT f.id_ficha_atencion,e.beneficiaria_id,b.residencia_id,foto.id
    INTO borrador,beneficiaria_borrador,residencia_borrador,foto_borrador
  FROM new_horizons.ficha_atencion f JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
  JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
  JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
  WHERE f.correlativo='SYN-FI-003' AND f.estado='BORRADOR' AND f.creado_por_usuario_id=secretaria;
  IF borrador IS NOT NULL THEN
    INSERT INTO new_horizons.apoyo_previo_ficha(ficha_atencion_id,lugar,tipo_apoyo,fecha_inicio,trae_denuncia)
      VALUES(borrador,'Lugar sintético','Apoyo sintético',DATE '2026-01-10',false) ON CONFLICT DO NOTHING;
    UPDATE new_horizons.ficha_atencion SET recibio_apoyo_previo=true
      WHERE id_ficha_atencion=borrador AND recibio_apoyo_previo IS NULL;
    INSERT INTO new_horizons.acompanante_ficha_inicial(ficha_atencion_id,nombre)
      VALUES(borrador,'Acompañante sintético B1') ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.area_residencial_categoria(residencia_id,categoria_codigo,detalle)
      VALUES(residencia_borrador,'COLONIA','Colonia sintética B1') ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle)
      VALUES(foto_borrador,'COLONIA','Colonia sintética B1') ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.beneficiaria_discapacidad(beneficiaria_id,tipo_discapacidad_id,detalle_otra)
      SELECT beneficiaria_borrador,tipo_discapacidad_id,'Descripción sintética B1'
      FROM new_horizons.tipo_discapacidad WHERE codigo='OTRA' ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id,detalle_otra)
      SELECT foto_borrador,tipo_discapacidad_id,'Descripción sintética B1'
      FROM new_horizons.tipo_discapacidad WHERE codigo='OTRA' ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_atencion_motivo_consulta(ficha_atencion_id,motivo_consulta_id)
      SELECT borrador,motivo_consulta_id FROM new_horizons.motivo_consulta WHERE activo ORDER BY orden LIMIT 1
      ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_atencion_situacion_socioeconomica(ficha_atencion_id,situacion_socioeconomica_id)
      SELECT borrador,situacion_socioeconomica_id FROM new_horizons.situacion_socioeconomica WHERE nombre='Con ingresos propios'
      ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id,tipo_violencia_id)
      SELECT borrador,tipo_violencia_id FROM new_horizons.tipo_violencia WHERE es_otro ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion)
      SELECT borrador,tipo_violencia_id,'Detalle sintético de violencia' FROM new_horizons.tipo_violencia WHERE es_otro
      ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_atencion_objeto_agresion(ficha_atencion_id,objeto_agresor_id)
      SELECT borrador,objeto_agresor_id FROM new_horizons.objeto_agresor WHERE es_otro ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_objeto_otro(ficha_atencion_id,objeto_agresor_id,descripcion)
      SELECT borrador,objeto_agresor_id,'Detalle sintético de objeto' FROM new_horizons.objeto_agresor WHERE es_otro
      ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_atencion_sit_riesgo(ficha_atencion_id,situacion_riesgo_id)
      SELECT borrador,situacion_riesgo_id FROM new_horizons.situacion_riesgo WHERE es_otro ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_riesgo_otro(ficha_atencion_id,situacion_riesgo_id,descripcion)
      SELECT borrador,situacion_riesgo_id,'Detalle sintético de riesgo' FROM new_horizons.situacion_riesgo WHERE es_otro
      ON CONFLICT DO NOTHING;
    SELECT a.agresor_id INTO agresor_demo FROM new_horizons.agresor a
      JOIN new_horizons.persona_relacionada p ON p.id=a.persona_id WHERE p.nombre='Persona vinculada sintética B1';
    IF agresor_demo IS NULL THEN
      INSERT INTO new_horizons.persona_relacionada(nombre) VALUES('Persona vinculada sintética B1') RETURNING id INTO persona_agresora;
      INSERT INTO new_horizons.agresor(persona_id) VALUES(persona_agresora) RETURNING agresor_id INTO agresor_demo;
    END IF;
    INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,nombre_atencion)
      VALUES(agresor_demo,borrador,'Persona vinculada sintética B1') ON CONFLICT DO NOTHING;
    INSERT INTO new_horizons.ficha_referencia_recomendada(ficha_atencion_id,tipo,referencia_interna_id,destino_atencion)
      SELECT borrador,'INTERNA',referencia_interna_id,tipo
      FROM new_horizons.referencia_interna WHERE tipo='Área Médica' ON CONFLICT DO NOTHING;
  END IF;
  SELECT nino_id INTO hijo FROM new_horizons.nino
    WHERE expediente_id=caso_id AND nombre='Hijo sintético B1';
  IF hijo IS NULL THEN
    INSERT INTO new_horizons.nino(expediente_id,nombre,fecha_nac,genero,reconocido)
      VALUES(caso_id,'Hijo sintético B1',DATE '2016-06-10','M',false)
      RETURNING nino_id INTO hijo;
  END IF;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA',confirmada_en=clock_timestamp()
    WHERE correlativo IN ('SYN-FI-001','SYN-FI-002') AND creado_por_usuario_id=secretaria AND estado='BORRADOR';

  PERFORM set_config('new_horizons.actor_id',actor::text,true);
  INSERT INTO new_horizons.asignacion_expediente(empleado_id,expediente_id,area_id,asignado_por)
    SELECT u.id_empleado,caso_id,r.id_area,actor
    FROM new_horizons.usuario u JOIN new_horizons.empleado e USING(id_empleado)
    JOIN new_horizons.rol r ON r.id_rol=e.rol_id
    WHERE u.nombre_usuario IN (
      'qa.medico','qa.psicologo','qa.abogado','qa.trabajador_social',
      'qa.trabajador_guarderia','qa.coordinador_guarderia',
      'qa.trabajador_albergue','qa.coordinador_albergue','qa.digitalizador_legal'
    ) AND NOT EXISTS (
      SELECT 1 FROM new_horizons.asignacion_expediente a
      WHERE a.empleado_id=u.id_empleado AND a.expediente_id=caso_id AND a.area_id=r.id_area
    );

  INSERT INTO new_horizons.coordinacion_usuario(usuario_id,area_id,asignado_por)
    SELECT u.id_usuario,r.id_area,actor
    FROM new_horizons.usuario u JOIN new_horizons.empleado e USING(id_empleado)
    JOIN new_horizons.rol r ON r.id_rol=e.rol_id
    WHERE u.nombre_usuario LIKE 'qa.coordinador_%'
      AND NOT EXISTS (SELECT 1 FROM new_horizons.coordinacion_usuario c
        WHERE c.usuario_id=u.id_usuario AND c.area_id=r.id_area);

  INSERT INTO new_horizons.usuario_rol_asignacion(usuario_id,rol_id,area_id,vigente_desde,vigente_hasta,asignado_por,motivo)
    SELECT u.id_usuario,r.id_rol,r.id_area,CURRENT_TIMESTAMP - INTERVAL '2 days',
      CURRENT_TIMESTAMP - INTERVAL '1 day',actor,'Asignación sintética vencida para B.1'
    FROM new_horizons.usuario u CROSS JOIN new_horizons.rol r
    WHERE u.nombre_usuario='qa.secretaria' AND r.tipo_rol='digitalizador_legal'
      AND NOT EXISTS (SELECT 1 FROM new_horizons.usuario_rol_asignacion a
        WHERE a.usuario_id=u.id_usuario AND a.rol_id=r.id_rol AND a.motivo='Asignación sintética vencida para B.1');

  SELECT u.id_usuario,u.id_empleado,r.id_area INTO STRICT autor
    FROM new_horizons.usuario u JOIN new_horizons.empleado e USING(id_empleado)
    JOIN new_horizons.rol r ON r.id_rol=e.rol_id WHERE u.nombre_usuario='qa.abogado';
  PERFORM set_config('new_horizons.actor_id',autor.id_usuario::text,true);
  INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,accion,contenido,fecha_atencion,
      profesional_id,capturado_por,tipo_accion_evolutiva_id)
    SELECT caso_id,autor.id_area,t.nombre,'Entrada sintética B1',TIMESTAMPTZ '2026-01-20 11:00:00-06',
      autor.id_empleado,autor.id_usuario,t.tipo_accion_evolutiva_id
    FROM new_horizons.tipo_accion_evolutiva t WHERE t.codigo='AREA_LEGAL'
      AND NOT EXISTS (SELECT 1 FROM new_horizons.entrada_evolutiva e
        WHERE e.expediente_id=caso_id AND e.area_id=autor.id_area AND e.contenido='Entrada sintética B1');
  FOR destino IN
    SELECT a.id_area,r.referencia_interna_id
    FROM (VALUES ('Medicina','Área Médica'),('Psicología','Área Psicológica'),
      ('Trabajo Social','Área Social'),('Guardería','Guardería'),('Albergue Temporal','Albergue')) m(area,referencia)
    JOIN new_horizons.area a ON a.nombre_area=m.area
    JOIN new_horizons.referencia_interna r ON r.tipo=m.referencia
  LOOP
    INSERT INTO new_horizons.derivacion_area(expediente_id,area_id,area_destino_id,tipo_destino,
      referencia_interna_id,motivo,fecha_derivacion,registrado_por)
    SELECT caso_id,autor.id_area,destino.id_area,'INTERNA',destino.referencia_interna_id,
      'Derivación sintética B1',CURRENT_TIMESTAMP,autor.id_usuario
    WHERE NOT EXISTS (SELECT 1 FROM new_horizons.derivacion_area d
      WHERE d.expediente_id=caso_id AND d.area_destino_id=destino.id_area AND d.motivo='Derivación sintética B1');
  END LOOP;

  FOR variante IN
    SELECT * FROM (VALUES
      ('MEDICINA_MUJER','qa.medico',false),('MEDICINA_ADOLESCENTE','qa.medico',false),('MEDICINA_NINEZ','qa.medico',true),
      ('PSICOLOGIA_MUJER','qa.psicologo',false),('PSICOLOGIA_NINEZ','qa.psicologo',true),
      ('LEGAL','qa.abogado',false),('REFERENCIA_LEGAL','qa.abogado',false),('SOCIAL','qa.trabajador_social',false),
      ('GUARDERIA','qa.coordinador_guarderia',true)) v(tipo,usuario,infantil)
  LOOP
    IF EXISTS (SELECT 1 FROM new_horizons.formulario_area f WHERE f.expediente_id=caso_id
      AND f.tipo=variante.tipo AND f.fecha_atencion=TIMESTAMPTZ '2026-01-20 10:00:00-06') THEN CONTINUE; END IF;
    SELECT u.id_usuario,u.id_empleado INTO STRICT autor FROM new_horizons.usuario u WHERE u.nombre_usuario=variante.usuario;
    PERFORM set_config('new_horizons.actor_id',autor.id_usuario::text,true);
    INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,tipo,estado_codigo,fecha_atencion,
      profesional_id,capturado_por,nombre_atencion,fecha_nacimiento_atencion,documento_identificacion_atencion,tipo_documento_atencion)
    SELECT caso_id,CASE WHEN variante.infantil THEN hijo END,variante.tipo,'BORRADOR',
      TIMESTAMPTZ '2026-01-20 10:00:00-06',autor.id_empleado,autor.id_usuario,
      CASE WHEN variante.infantil THEN 'Hijo sintético B1' ELSE foto.nombre_atencion END,
      CASE WHEN variante.infantil THEN DATE '2016-06-10' ELSE foto.fecha_nacimiento END,
      CASE WHEN NOT variante.infantil THEN foto.documento_identificacion_atencion END,
      CASE WHEN NOT variante.infantil THEN foto.tipo_documento_atencion END
    FROM new_horizons.ficha_atencion_foto_demografica foto WHERE foto.ficha_atencion_id=ficha
    RETURNING id INTO formulario;

    CASE
      WHEN variante.tipo LIKE 'MEDICINA_%' THEN
        INSERT INTO new_horizons.consulta_medica(formulario_id,motivo_consulta) VALUES(formulario,'Consulta sintética');
      WHEN variante.tipo='PSICOLOGIA_MUJER' THEN
        INSERT INTO new_horizons.psicologia_mujer(formulario_id,motivo_consulta) VALUES(formulario,'Consulta sintética');
        INSERT INTO new_horizons.psicologia_examen_mental(formulario_id,apariencia) VALUES(formulario,'Observación sintética');
      WHEN variante.tipo='PSICOLOGIA_NINEZ' THEN
        INSERT INTO new_horizons.psicologia_ninez(formulario_id,motivo_consulta) VALUES(formulario,'Consulta sintética infantil');
        INSERT INTO new_horizons.psicologia_examen_mental(formulario_id,apariencia) VALUES(formulario,'Observación sintética');
      WHEN variante.tipo='LEGAL' THEN
        INSERT INTO new_horizons.ficha_legal(formulario_id,observaciones) VALUES(formulario,'Observación sintética B1');
      WHEN variante.tipo='REFERENCIA_LEGAL' THEN
        INSERT INTO new_horizons.referencia_legal(formulario_id,destino,origen,motivo_referencia,recomendaciones)
        VALUES(formulario,'Destino ficticio','Origen ficticio','Motivo sintético','Recomendación sintética');
      WHEN variante.tipo='SOCIAL' THEN
        INSERT INTO new_horizons.ficha_social(formulario_id,observaciones) VALUES(formulario,'Observación sintética B1');
      WHEN variante.tipo='GUARDERIA' THEN
        INSERT INTO new_horizons.ficha_guarderia(formulario_id,numero_ficha,fecha_ingreso,etnia_id,
          situacion_socioeconomica,condicion_vivienda,observaciones,padece_enfermedad,
          excepcion_datos_madre,excepcion_datos_padre,excepcion_escolaridad)
        SELECT formulario,'LAB-B1-001',DATE '2026-01-20',etnia_id,'Dato sintético','Dato sintético',
          'Inscripción sintética',false,'No disponible','No disponible','No aplica'
        FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=ficha;
        INSERT INTO new_horizons.persona_relacionada(nombre,telefono,direccion)
          VALUES('Padre sintético B1','00000000','Dirección sintética') RETURNING id INTO padre;
        INSERT INTO new_horizons.padre_nino(nino_id,tipo_vinculo,persona_id) VALUES(hijo,'BIOLOGICO',padre);
        INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,relacion,telefono)
          VALUES(formulario,'Responsable sintético B1','0000000000777','Familiar','00000000');
        UPDATE new_horizons.formulario_area SET estado_codigo='CONFIRMADO',motivo_cambio='Confirmación sintética B1'
          WHERE id=formulario;
    END CASE;
  END LOOP;

  SELECT f.id,f.capturado_por INTO STRICT autor
  FROM new_horizons.formulario_area f WHERE f.expediente_id=caso_id
    AND f.tipo='PSICOLOGIA_MUJER' AND f.fecha_atencion=TIMESTAMPTZ '2026-01-20 10:00:00-06';
  IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_foto_hijos h WHERE h.formulario_id=autor.id) THEN
    PERFORM set_config('new_horizons.actor_id',autor.capturado_por::text,true);
    PERFORM new_horizons.confirmar_foto_hijos_psicologia(autor.id);
    INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,nombre_atencion,ocupacion_atencion)
      VALUES(autor.id,'Cónyuge sintético B1','Ocupación sintética') ON CONFLICT DO NOTHING;
  END IF;

  SELECT u.id_usuario,u.id_empleado INTO STRICT autor FROM new_horizons.usuario u WHERE u.nombre_usuario='qa.trabajador_albergue';
  PERFORM set_config('new_horizons.actor_id',autor.id_usuario::text,true);
  IF NOT EXISTS (
    SELECT 1 FROM new_horizons.activos_albergue a JOIN new_horizons.expediente e ON e.beneficiaria_id=a.beneficiaria_id
    WHERE e.id_expediente=caso_id
  ) THEN
    INSERT INTO new_horizons.activos_albergue(beneficiaria_id,fecha_ingreso)
      SELECT beneficiaria_id,DATE '2026-01-20' FROM new_horizons.expediente WHERE id_expediente=caso_id
      RETURNING activo_albergue_id INTO estancia;
    INSERT INTO new_horizons.estancia_nino(activo_albergue_id,nino_id,fecha_ingreso,registrado_por)
      VALUES(estancia,hijo,TIMESTAMPTZ '2026-01-20 10:00:00-06',autor.id_usuario);
    INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,fecha,registrado_por,motivo)
      VALUES(estancia,'INGRESO',TIMESTAMPTZ '2026-01-20 10:00:00-06',autor.id_usuario,'Ingreso sintético B1');
    INSERT INTO new_horizons.movimiento_albergue(salida,entrada,destino,activo_albergue_id,usuario_asignado_id)
      VALUES(TIMESTAMPTZ '2026-01-21 10:00:00-06',TIMESTAMPTZ '2026-01-21 11:00:00-06','Destino sintético',estancia,autor.id_usuario)
      RETURNING movimiento_albergue_id INTO movimiento;
    INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,fecha,registrado_por,motivo,movimiento_id)
      VALUES(estancia,'SALIDA_TEMPORAL',TIMESTAMPTZ '2026-01-21 10:00:00-06',autor.id_usuario,'Salida sintética B1',movimiento),
            (estancia,'RETORNO',TIMESTAMPTZ '2026-01-21 11:00:00-06',autor.id_usuario,'Retorno sintético B1',movimiento);
  END IF;
  INSERT INTO new_horizons.movimiento_nino(estancia_nino_id,tipo,fecha,destino,registrado_por)
    SELECT en.id,'SALIDA_TEMPORAL',TIMESTAMPTZ '2026-01-21 10:00:00-06','Destino sintético',autor.id_usuario
    FROM new_horizons.estancia_nino en WHERE en.nino_id=hijo
      AND NOT EXISTS (SELECT 1 FROM new_horizons.movimiento_nino m WHERE m.estancia_nino_id=en.id AND m.destino='Destino sintético');
END $$;

COMMIT;
