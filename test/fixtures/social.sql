-- Exclusivamente para la base desechable del ensayo de Social.
BEGIN;
SET LOCAL new_horizons.actor_id = '1';
SET LOCAL new_horizons.motivo = 'Preparación sintética de Trabajo Social';
-- La fixture parte de fichas históricas confirmadas; no ensaya su confirmación.
SET LOCAL session_replication_role='replica';
UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA'
WHERE expediente_id IN (
  SELECT id_expediente FROM new_horizons.expediente WHERE beneficiaria_id IN (100,200,300)
) AND tipo='INICIAL';
SET LOCAL session_replication_role='origin';
INSERT INTO new_horizons.estado_formulario(codigo,descripcion)
VALUES ('BORRADOR','Borrador de ensayo'),('CONFIRMADO','Confirmado de ensayo')
ON CONFLICT (codigo) DO NOTHING;
-- Datos de soporte propios del ensayo; no requiere instalar el paquete Legal.
INSERT INTO new_horizons.empleado(id_empleado,nombre,rol_id) VALUES(67,'Profesional sintético de Social',1) ON CONFLICT DO NOTHING;
SELECT setval(pg_get_serial_sequence('new_horizons.empleado','id_empleado'),(SELECT max(id_empleado) FROM new_horizons.empleado));
-- Registro de otro tipo para verificar aislamiento de consultas de Social.
WITH ajena AS (
 INSERT INTO new_horizons.formulario_area(expediente_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
 SELECT e.id_expediente,'LEGAL','CONFIRMADO','2026-10-26T09:00:00-06:00',1,1
 FROM new_horizons.expediente e CROSS JOIN new_horizons.tipo_formulario t
 WHERE e.beneficiaria_id=100 AND t.codigo='LEGAL' RETURNING id
)
INSERT INTO new_horizons.ficha_legal(formulario_id,diagnostico_juridico) SELECT id,'Control sintético de aislamiento de Social' FROM ajena;
UPDATE new_horizons.beneficiaria SET fecha_nac='1990-06-15' WHERE id_beneficiaria=100;
INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero)
VALUES (100,'DPI_CUI','1234567890123') ON CONFLICT (beneficiaria_id,tipo_documento,numero) DO NOTHING;

DO $$
DECLARE expediente_prueba bigint; ficha bigint; indice integer;
BEGIN
  SELECT id_expediente INTO STRICT expediente_prueba FROM new_horizons.expediente WHERE beneficiaria_id=100;
  FOR indice IN 1..3 LOOP
    INSERT INTO new_horizons.formulario_area(expediente_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES(expediente_prueba,'SOCIAL',CASE WHEN indice=3 THEN 'DESCARTADO' WHEN indice=1 THEN 'CONFIRMADO' ELSE 'BORRADOR' END,
      CASE WHEN indice=1 THEN '2026-11-14T10:00:00-06:00'::timestamptz
        ELSE '2026-11-13T10:00:00-06:00'::timestamptz END,1,1) RETURNING id INTO ficha;
    INSERT INTO new_horizons.ficha_social(formulario_id,diagnostico_social,fecha_revision)
    VALUES(ficha,'Diagnóstico sintético ' || indice,'2026-11-20');
  END LOOP;
  SELECT id_expediente INTO STRICT expediente_prueba FROM new_horizons.expediente WHERE beneficiaria_id=200;
  INSERT INTO new_horizons.formulario_area(expediente_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
  VALUES(expediente_prueba,'SOCIAL','BORRADOR','2026-11-13T11:00:00-06:00',1,1) RETURNING id INTO ficha;
  INSERT INTO new_horizons.ficha_social(formulario_id) VALUES(ficha);
END $$;

-- Entradas existentes de lectura: no se ensaya ni cambia el flujo de captura.
INSERT INTO new_horizons.entrada_evolutiva(
  expediente_id,area_id,accion,contenido,fecha_atencion,profesional_id,capturado_por,
  tipo_accion_evolutiva_id
)
SELECT e.id_expediente,t.area_id,'Acción sintética ' || indice,'Contenido sintético',
  '2026-11-15T10:00:00-06:00'::timestamptz,1,1,accion.tipo_accion_evolutiva_id
FROM new_horizons.expediente e
JOIN new_horizons.tipo_formulario t ON t.codigo='SOCIAL'
JOIN new_horizons.tipo_accion_evolutiva accion ON accion.codigo='AREA_TRABAJO_SOCIAL'
CROSS JOIN generate_series(1,7) indice
WHERE e.beneficiaria_id=100;
INSERT INTO new_horizons.entrada_evolutiva(
  expediente_id,area_id,accion,contenido,fecha_atencion,profesional_id,capturado_por,
  tipo_accion_evolutiva_id
)
SELECT e.id_expediente,t.area_id,'Fuera del ámbito Social','Contenido sintético',
  '2026-11-16T10:00:00-06:00',1,1,accion.tipo_accion_evolutiva_id
FROM (VALUES (100,'LEGAL','AREA_LEGAL'),(200,'SOCIAL','AREA_TRABAJO_SOCIAL')) AS caso(beneficiaria_id,tipo,accion_codigo)
JOIN new_horizons.expediente e ON e.beneficiaria_id=caso.beneficiaria_id
JOIN new_horizons.tipo_formulario t ON t.codigo=caso.tipo
JOIN new_horizons.tipo_accion_evolutiva accion ON accion.codigo=caso.accion_codigo;
COMMIT;
