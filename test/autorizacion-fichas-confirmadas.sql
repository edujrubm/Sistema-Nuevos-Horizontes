-- Transacciones separadas distinguen la confirmación inicial de una corrección posterior.
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
INSERT INTO new_horizons.rol(id_rol,tipo_rol,id_area) OVERRIDING SYSTEM VALUE VALUES(987642,'Coordinación de otra área',2);
INSERT INTO new_horizons.empleado(id_empleado,nombre,rol_id) OVERRIDING SYSTEM VALUE VALUES(987641,'Coordinación sintética',1),(987642,'Otra usuaria',987642);
INSERT INTO new_horizons.usuario(id_usuario,nombre_usuario,contrasena_hash,id_empleado) OVERRIDING SYSTEM VALUE
  VALUES(987641,'coordinacion-sintetica','sin-login',987641),(987642,'usuaria-sintetica','sin-login',987642);
INSERT INTO new_horizons.coordinacion_usuario(usuario_id,area_id,asignado_por) VALUES(987641,1,1),(987642,2,1);
INSERT INTO new_horizons.beneficiaria(id_beneficiaria,nombre,fecha_nac) OVERRIDING SYSTEM VALUE VALUES(987640,'Ensayo','1990-01-01');
INSERT INTO new_horizons.expediente(id_expediente,beneficiaria_id) OVERRIDING SYSTEM VALUE VALUES(987640,987640);
INSERT INTO new_horizons.ficha_atencion(id_ficha_atencion,expediente_id,tipo,estado,fecha) OVERRIDING SYSTEM VALUE
  VALUES(987640,987640,'INICIAL','CONFIRMADA','2026-01-01 12:00+00');
INSERT INTO new_horizons.ficha_atencion(id_ficha_atencion,expediente_id,tipo,area_registradora_id,estado,fecha) OVERRIDING SYSTEM VALUE
  VALUES(987641,987640,'SEGUIMIENTO',2,'CONFIRMADA','2026-01-02 12:00+00');
INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido) VALUES(987640,'observaciones','{}');
INSERT INTO new_horizons.formulario_area(id,expediente_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por) OVERRIDING SYSTEM VALUE
  VALUES(987640,987640,'LEGAL','CONFIRMADO',clock_timestamp(),1,1);
INSERT INTO new_horizons.ficha_legal(formulario_id) VALUES(987640);
COMMIT;

BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$ BEGIN
  BEGIN UPDATE new_horizons.ficha_atencion SET lugar='Sin permiso' WHERE id_ficha_atencion=987640;
    RAISE EXCEPTION 'Se permitió modificación de atención sin autorización';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE new_horizons.ficha_atencion_seccion SET contenido='{"texto":"Sin permiso"}' WHERE ficha_atencion_id=987640;
    RAISE EXCEPTION 'Se permitió modificación de sección sin autorización';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN UPDATE new_horizons.ficha_legal SET observaciones='Sin permiso' WHERE formulario_id=987640;
    RAISE EXCEPTION 'Se permitió modificación de área sin autorización';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
INSERT INTO new_horizons.autorizacion_modificacion_ficha(id_autorizacion,ficha_atencion_id,solicitante_usuario_id,motivo_solicitud)
  OVERRIDING SYSTEM VALUE VALUES(987640,987640,1,'Corrección sintética');
INSERT INTO new_horizons.autorizacion_modificacion_ficha(id_autorizacion,formulario_area_id,solicitante_usuario_id,motivo_solicitud)
  OVERRIDING SYSTEM VALUE VALUES(987641,987640,1,'Corrección sintética');
INSERT INTO new_horizons.autorizacion_modificacion_ficha(id_autorizacion,ficha_atencion_id,solicitante_usuario_id,motivo_solicitud)
  OVERRIDING SYSTEM VALUE VALUES(987642,987641,1,'Corrección sintética');
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM new_horizons.autorizacion_modificacion_ficha WHERE id_autorizacion=987642 AND area_id=2) THEN
    RAISE EXCEPTION 'La solicitud no usa el área registradora del seguimiento'; END IF;
END $$;
DO $$ BEGIN
  BEGIN UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='APROBADA',motivo_resolucion='No autorizada' WHERE id_autorizacion=987640;
    RAISE EXCEPTION 'Se permitió aprobación por persona sin coordinación';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
COMMIT;

BEGIN;
SELECT set_config('new_horizons.actor_id','987641',true),set_config('new_horizons.motivo','Aprobación',true);
DO $$ BEGIN
  BEGIN UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='APROBADA',motivo_resolucion='Área incorrecta' WHERE id_autorizacion=987642;
    RAISE EXCEPTION 'Se permitió aprobación de coordinación de otra área';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='APROBADA',motivo_resolucion='Aprobación sintética' WHERE id_autorizacion IN (987640,987641);
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.autorizacion_modificacion_ficha WHERE id_autorizacion IN (987640,987641)
    AND (resuelto_por_usuario_id<>987641 OR vence_en-resuelto_en<>interval '24 hours')) THEN
    RAISE EXCEPTION 'El vencimiento no es 24 horas desde la aprobación'; END IF;
END $$;
COMMIT;

BEGIN;
SELECT set_config('new_horizons.actor_id','987642',true),set_config('new_horizons.motivo','Ensayo',true);
UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='APROBADA',motivo_resolucion='Aprobación de su área' WHERE id_autorizacion=987642;
DO $$ BEGIN
  BEGIN UPDATE new_horizons.ficha_atencion SET lugar='Otra persona' WHERE id_ficha_atencion=987640;
    RAISE EXCEPTION 'Se permitió usar autorización ajena';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
COMMIT;

BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Corrección',true);
DO $$ BEGIN
  BEGIN UPDATE new_horizons.ficha_atencion SET estado='BORRADOR' WHERE id_ficha_atencion=987640;
    RAISE EXCEPTION 'Se permitió devolver a borrador';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
UPDATE new_horizons.ficha_atencion SET lugar='Corrección uno' WHERE id_ficha_atencion=987640;
UPDATE new_horizons.ficha_atencion_seccion SET contenido='{"texto":"Corrección dos"}' WHERE ficha_atencion_id=987640;
UPDATE new_horizons.ficha_legal SET observaciones='Corrección de área' WHERE formulario_id=987640;
COMMIT;

BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Corrección y revocación',true);
UPDATE new_horizons.ficha_atencion SET lugar='Antes de revocar' WHERE id_ficha_atencion=987640;
SELECT set_config('new_horizons.actor_id','987641',true);
UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='REVOCADA' WHERE id_autorizacion=987640;
SELECT set_config('new_horizons.actor_id','1',true);
DO $$ BEGIN
  BEGIN UPDATE new_horizons.ficha_atencion SET lugar='Misma transacción tras revocar' WHERE id_ficha_atencion=987640;
    RAISE EXCEPTION 'Se permitió modificar después de revocar en la misma transacción';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
COMMIT;
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$ BEGIN
  BEGIN UPDATE new_horizons.ficha_atencion SET lugar='Después de revocar' WHERE id_ficha_atencion=987640;
    RAISE EXCEPTION 'Se permitió modificación tras revocación';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
COMMIT;

-- Simula el paso del plazo sólo en esta base desechable; en operación el reloj lo determina.
BEGIN;
SELECT set_config('new_horizons.actor_id','987641',true),set_config('new_horizons.motivo','Simular vencimiento',true);
ALTER TABLE new_horizons.autorizacion_modificacion_ficha DISABLE TRIGGER validar_autorizacion;
UPDATE new_horizons.autorizacion_modificacion_ficha SET vence_en=clock_timestamp()-interval '1 second' WHERE id_autorizacion=987641;
ALTER TABLE new_horizons.autorizacion_modificacion_ficha ENABLE TRIGGER validar_autorizacion;
COMMIT;
BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$ BEGIN
  BEGIN UPDATE new_horizons.ficha_legal SET observaciones='Después de vencer' WHERE formulario_id=987640;
    RAISE EXCEPTION 'Se permitió modificación tras vencimiento';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
COMMIT;
