-- Ficha estructurada fuera de JSONB.
-- Consolidación autorizada de las migraciones históricas 99-118.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 099_otros_demograficos_estructurados.sql =====
-- D-61: descripciones demográficas en fotografía, incluidos borradores incompletos.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion, new_horizons.ficha_atencion_foto_demografica IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE seccion='datos-generales'
    AND contenido ?| ARRAY['otraEtnia','otroNivelEscolaridad','otraOcupacion']) THEN
    RAISE EXCEPTION 'Los datos demográficos en JSON requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD COLUMN etnia_otra text,
  ADD COLUMN nivel_estudio_otro text;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_otros_demograficos_fuera_json
  CHECK (seccion<>'datos-generales' OR NOT (contenido ?| ARRAY['otraEtnia','otroNivelEscolaridad','otraOcupacion']));

CREATE OR REPLACE FUNCTION new_horizons.validar_foto_ocupacion_otra() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE estado_ficha text;
BEGIN
  SELECT estado INTO estado_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
  IF estado_ficha='CONFIRMADA' AND EXISTS
    (SELECT 1 FROM new_horizons.ocupacion WHERE ocupacion_id=NEW.ocupacion_id AND nombre='Otra')
    AND NULLIF(btrim(NEW.ocupacion_otra),'') IS NULL THEN
    RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION new_horizons.validar_foto_al_confirmar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NULL; END IF;
  IF NEW.estado='CONFIRMADA' AND EXISTS (
    SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica foto
    JOIN new_horizons.ocupacion o ON o.ocupacion_id=foto.ocupacion_id
    WHERE foto.ficha_atencion_id=NEW.id_ficha_atencion AND o.nombre='Otra'
      AND NULLIF(btrim(foto.ocupacion_otra),'') IS NULL
  ) THEN RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER validar_ocupacion_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_al_confirmar();

CREATE FUNCTION new_horizons.registrar_otros_demograficos() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_campo text; v_valor text; normalizado text;
BEGIN
  FOR v_campo,v_valor IN SELECT * FROM (VALUES ('otraEtnia',NEW.etnia_otra),('otroNivelEscolaridad',NEW.nivel_estudio_otro)) v(campo,valor) LOOP
    normalizado:=new_horizons.normalizar_valor_otro(v_valor);
    IF normalizado IS NOT NULL THEN
      INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
        VALUES('datos-generales',v_campo,normalizado) ON CONFLICT (seccion,campo,valor_normalizado) DO NOTHING;
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER registrar_otros_demograficos AFTER INSERT OR UPDATE OF etnia_otra,nivel_estudio_otro
  ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_demograficos();
COMMIT;

-- ===== Origen histórico: 100_autorizaciones_ficha_vigentes.sql =====
-- D-57: solicitudes personales para fichas iniciales, seguimientos y áreas.
BEGIN;
LOCK TABLE new_horizons.autorizacion_modificacion_ficha IN ACCESS EXCLUSIVE MODE;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.autorizacion_modificacion_ficha) THEN
    RAISE EXCEPTION 'Las autorizaciones históricas requieren conciliación previa';
  END IF;
END $$;
DROP INDEX new_horizons.uq_autorizacion_ficha_pendiente;
ALTER TABLE new_horizons.autorizacion_modificacion_ficha
  DROP CONSTRAINT ck_autorizacion_consumo,
  DROP CONSTRAINT IF EXISTS ck_autorizacion_estado,
  DROP CONSTRAINT IF EXISTS autorizacion_modificacion_ficha_estado_check,
  DROP CONSTRAINT ck_autorizacion_resolucion,
  DROP COLUMN consumido_en,
  ALTER COLUMN ficha_atencion_id DROP NOT NULL,
  ADD COLUMN formulario_area_id bigint REFERENCES new_horizons.formulario_area(id),
  ADD COLUMN vence_en timestamptz,
  ADD COLUMN revocado_en timestamptz,
  ADD COLUMN revocado_por_usuario_id bigint REFERENCES new_horizons.usuario(id_usuario),
  ADD CONSTRAINT ck_autorizacion_objetivo CHECK (num_nonnulls(ficha_atencion_id,formulario_area_id)=1),
  ADD CONSTRAINT ck_autorizacion_estado CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA','REVOCADA')),
  ADD CONSTRAINT ck_autorizacion_resolucion CHECK (
    (estado='PENDIENTE' AND resuelto_por_usuario_id IS NULL AND resuelto_en IS NULL AND motivo_resolucion IS NULL AND vence_en IS NULL AND revocado_en IS NULL AND revocado_por_usuario_id IS NULL)
    OR (estado='RECHAZADA' AND resuelto_por_usuario_id IS NOT NULL AND resuelto_en IS NOT NULL AND motivo_resolucion IS NOT NULL AND length(btrim(motivo_resolucion))>0 AND vence_en IS NULL AND revocado_en IS NULL AND revocado_por_usuario_id IS NULL)
    OR (estado='APROBADA' AND resuelto_por_usuario_id IS NOT NULL AND resuelto_en IS NOT NULL AND motivo_resolucion IS NOT NULL AND length(btrim(motivo_resolucion))>0 AND vence_en IS NOT NULL AND revocado_en IS NULL AND revocado_por_usuario_id IS NULL)
    OR (estado='REVOCADA' AND resuelto_por_usuario_id IS NOT NULL AND resuelto_en IS NOT NULL AND motivo_resolucion IS NOT NULL AND length(btrim(motivo_resolucion))>0 AND vence_en IS NOT NULL AND revocado_en IS NOT NULL AND revocado_por_usuario_id IS NOT NULL)
  );
CREATE UNIQUE INDEX uq_autorizacion_atencion_pendiente ON new_horizons.autorizacion_modificacion_ficha(ficha_atencion_id,solicitante_usuario_id)
  WHERE estado='PENDIENTE' AND ficha_atencion_id IS NOT NULL;
CREATE UNIQUE INDEX uq_autorizacion_area_pendiente ON new_horizons.autorizacion_modificacion_ficha(formulario_area_id,solicitante_usuario_id)
  WHERE estado='PENDIENTE' AND formulario_area_id IS NOT NULL;

CREATE FUNCTION new_horizons.validar_autorizacion_ficha() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint; estado_objetivo text; area_objetivo bigint; version_objetivo integer; tipo_atencion text;
BEGIN
  actor:=nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM new_horizons.usuario WHERE id_usuario=actor AND activo) THEN
    RAISE EXCEPTION 'Se requiere una cuenta activa para la autorización' USING ERRCODE='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.estado<>'PENDIENTE' OR NEW.solicitante_usuario_id<>actor THEN
      RAISE EXCEPTION 'La solicitud debe ser pendiente y pertenecer a quien la registra' USING ERRCODE='42501';
    END IF;
    IF num_nonnulls(NEW.ficha_atencion_id,NEW.formulario_area_id)<>1 THEN
      RAISE EXCEPTION 'Seleccione una sola ficha' USING ERRCODE='23514';
    END IF;
    IF NEW.ficha_atencion_id IS NOT NULL THEN
      SELECT f.estado,f.tipo,f.area_registradora_id,f.version INTO estado_objetivo,tipo_atencion,area_objetivo,version_objetivo
        FROM new_horizons.ficha_atencion f WHERE f.id_ficha_atencion=NEW.ficha_atencion_id FOR SHARE;
      IF tipo_atencion='INICIAL' THEN
        SELECT r.id_area INTO area_objetivo FROM new_horizons.usuario u
          JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado JOIN new_horizons.rol r ON r.id_rol=e.rol_id
          WHERE u.id_usuario=actor;
      END IF;
    ELSE
      SELECT f.estado_codigo,t.area_id,f.version INTO estado_objetivo,area_objetivo,version_objetivo
        FROM new_horizons.formulario_area f JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
        WHERE f.id=NEW.formulario_area_id FOR SHARE OF f;
    END IF;
    IF estado_objetivo IS NULL OR estado_objetivo NOT IN ('CONFIRMADA','CONFIRMADO') OR area_objetivo IS NULL THEN
      RAISE EXCEPTION 'La ficha debe estar confirmada y tener un área de coordinación' USING ERRCODE='23514';
    END IF;
    NEW.area_id:=area_objetivo;
    NEW.version_ficha:=version_objetivo;
    NEW.solicitado_en:=clock_timestamp();
  ELSE
    IF (NEW.ficha_atencion_id,NEW.formulario_area_id,NEW.version_ficha,NEW.solicitante_usuario_id,NEW.area_id,NEW.motivo_solicitud,NEW.solicitado_en)
       IS DISTINCT FROM (OLD.ficha_atencion_id,OLD.formulario_area_id,OLD.version_ficha,OLD.solicitante_usuario_id,OLD.area_id,OLD.motivo_solicitud,OLD.solicitado_en) THEN
      RAISE EXCEPTION 'No se puede alterar la solicitud original' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS(SELECT 1 FROM new_horizons.coordinacion_usuario WHERE usuario_id=actor AND area_id=OLD.area_id AND revocado_en IS NULL) THEN
      RAISE EXCEPTION 'Sólo la coordinación correspondiente puede resolver o revocar' USING ERRCODE='42501';
    END IF;
    IF OLD.estado='PENDIENTE' AND NEW.estado IN ('APROBADA','RECHAZADA') THEN
      NEW.resuelto_por_usuario_id:=actor;
      NEW.resuelto_en:=clock_timestamp();
      NEW.vence_en:=CASE WHEN NEW.estado='APROBADA' THEN NEW.resuelto_en+interval '24 hours' ELSE NULL END;
    ELSIF OLD.estado='APROBADA' AND NEW.estado='REVOCADA' THEN
      IF (NEW.resuelto_por_usuario_id,NEW.resuelto_en,NEW.motivo_resolucion,NEW.vence_en)
         IS DISTINCT FROM (OLD.resuelto_por_usuario_id,OLD.resuelto_en,OLD.motivo_resolucion,OLD.vence_en) THEN
        RAISE EXCEPTION 'No se puede alterar la aprobación anterior' USING ERRCODE='23514';
      END IF;
      NEW.revocado_por_usuario_id:=actor;
      NEW.revocado_en:=clock_timestamp();
    ELSE
      RAISE EXCEPTION 'Transición de autorización no permitida' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_autorizacion BEFORE INSERT OR UPDATE ON new_horizons.autorizacion_modificacion_ficha
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_autorizacion_ficha();
COMMIT;

-- ===== Origen histórico: 101_exigir_autorizacion_ficha.sql =====
-- D-57: toda modificación de ficha confirmada requiere autorización vigente del actor.
BEGIN;
-- Permite completar atómicamente una confirmación nueva sin convertir una
-- corrección posterior en una excepción durante toda su transacción.
ALTER TABLE new_horizons.ficha_atencion ADD COLUMN confirmacion_transaccion xid8;
ALTER TABLE new_horizons.formulario_area ADD COLUMN confirmacion_transaccion xid8;
CREATE FUNCTION new_horizons.registrar_transaccion_confirmacion() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE estado_nuevo text; estado_anterior text;
BEGIN
  estado_nuevo:=to_jsonb(NEW)->>TG_ARGV[0];
  IF TG_OP='INSERT' THEN
    NEW.confirmacion_transaccion:=CASE WHEN estado_nuevo=TG_ARGV[1] THEN pg_current_xact_id() ELSE NULL END;
  ELSE
    estado_anterior:=to_jsonb(OLD)->>TG_ARGV[0];
    IF estado_anterior=TG_ARGV[1] AND estado_nuevo='BORRADOR' THEN
      RAISE EXCEPTION 'Una ficha confirmada no vuelve a borrador' USING ERRCODE='23514';
    END IF;
    IF NEW.confirmacion_transaccion IS DISTINCT FROM OLD.confirmacion_transaccion THEN
      RAISE EXCEPTION 'No se puede alterar la marca de confirmación' USING ERRCODE='23514';
    END IF;
    IF estado_anterior<>TG_ARGV[1] AND estado_nuevo=TG_ARGV[1] THEN
      NEW.confirmacion_transaccion:=pg_current_xact_id();
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER aa_registrar_confirmacion BEFORE INSERT OR UPDATE ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_transaccion_confirmacion('estado','CONFIRMADA');
CREATE TRIGGER aa_registrar_confirmacion BEFORE INSERT OR UPDATE ON new_horizons.formulario_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_transaccion_confirmacion('estado_codigo','CONFIRMADO');

CREATE FUNCTION new_horizons.verificar_permiso_modificacion_ficha(p_tipo text,p_id bigint) RETURNS void LANGUAGE plpgsql AS $$
DECLARE actor bigint; estado text; confirmada_antes boolean; creada_en_esta_transaccion boolean; autorizacion bigint;
BEGIN
  IF p_id IS NULL THEN RETURN; END IF;
  actor:=nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF p_tipo='ATENCION' THEN
    SELECT f.estado,(f.confirmacion_transaccion IS NOT NULL),(f.confirmacion_transaccion=pg_current_xact_id()) INTO estado,confirmada_antes,creada_en_esta_transaccion
      FROM new_horizons.ficha_atencion f WHERE f.id_ficha_atencion=p_id FOR SHARE;
  ELSE
    SELECT f.estado_codigo,(f.confirmacion_transaccion IS NOT NULL),(f.confirmacion_transaccion=pg_current_xact_id()) INTO estado,confirmada_antes,creada_en_esta_transaccion
      FROM new_horizons.formulario_area f WHERE f.id=p_id FOR SHARE;
  END IF;
  IF NOT FOUND OR (estado NOT IN ('CONFIRMADA','CONFIRMADO') AND NOT confirmada_antes)
     OR coalesce(creada_en_esta_transaccion,false) THEN RETURN; END IF;
  IF actor IS NULL THEN RAISE EXCEPTION 'La modificación requiere actor autenticado' USING ERRCODE='42501'; END IF;
  SELECT a.id_autorizacion INTO autorizacion FROM new_horizons.autorizacion_modificacion_ficha a
    JOIN new_horizons.usuario u ON u.id_usuario=a.solicitante_usuario_id AND u.activo
    WHERE a.solicitante_usuario_id=actor AND a.estado='APROBADA' AND a.vence_en>clock_timestamp()
      AND ((p_tipo='ATENCION' AND a.ficha_atencion_id=p_id) OR (p_tipo='AREA' AND a.formulario_area_id=p_id))
    ORDER BY a.vence_en DESC,a.id_autorizacion DESC LIMIT 1 FOR SHARE OF a;
  IF autorizacion IS NULL THEN RAISE EXCEPTION 'La ficha confirmada requiere autorización vigente de coordinación' USING ERRCODE='42501'; END IF;
END $$;
REVOKE ALL ON FUNCTION new_horizons.verificar_permiso_modificacion_ficha(text,bigint) FROM PUBLIC;

CREATE FUNCTION new_horizons.exigir_autorizacion_ficha() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE fila jsonb; anterior jsonb; nueva jsonb; fid bigint; fid_anterior bigint; tipo_destino text;
BEGIN
  IF TG_OP<>'INSERT' THEN anterior:=to_jsonb(OLD); END IF;
  IF TG_OP<>'DELETE' THEN nueva:=to_jsonb(NEW); END IF;
  tipo_destino:=TG_ARGV[0];
  FOR fila IN SELECT x FROM (VALUES (anterior),(nueva)) v(x) WHERE x IS NOT NULL LOOP
    CASE TG_ARGV[1]
      WHEN 'cabecera_atencion' THEN fid:=(fila->>'id_ficha_atencion')::bigint;
      WHEN 'cabecera_area' THEN fid:=(fila->>'id')::bigint;
      WHEN 'atencion' THEN fid:=(fila->>'ficha_atencion_id')::bigint;
      WHEN 'area' THEN fid:=(fila->>'formulario_id')::bigint;
      WHEN 'categoria_foto' THEN SELECT ficha_atencion_id INTO fid FROM new_horizons.ficha_atencion_foto_demografica WHERE id=(fila->>'foto_demografica_id')::bigint;
      WHEN 'foto_hijo' THEN SELECT formulario_id INTO fid FROM new_horizons.psicologia_mujer_foto_hijos WHERE id=(fila->>'foto_hijos_id')::bigint;
      ELSE RAISE EXCEPTION 'Ruta de ficha no admitida';
    END CASE;
    IF fid IS DISTINCT FROM fid_anterior THEN
      PERFORM new_horizons.verificar_permiso_modificacion_ficha(tipo_destino,fid);
      fid_anterior:=fid;
    END IF;
  END LOOP;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER zz_autorizacion BEFORE UPDATE OR DELETE ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION','cabecera_atencion');
CREATE TRIGGER zz_autorizacion BEFORE UPDATE OR DELETE ON new_horizons.formulario_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA','cabecera_area');
DO $$
DECLARE tabla text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['acompanante_ficha_inicial','agresores_ficha_atencion','ficha_atencion_foto_demografica',
    'ficha_atencion_motivo_consulta','ficha_atencion_objeto_agresion','ficha_atencion_seccion',
    'ficha_atencion_sit_riesgo','ficha_atencion_situacion_socioeconomica','ficha_atencion_tipo_violencia'] LOOP
    EXECUTE format('CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha(''ATENCION'',''atencion'')',tabla);
  END LOOP;
  FOREACH tabla IN ARRAY ARRAY['consulta_medica','ficha_guarderia','guarderia_responsable','ficha_legal','ficha_social',
    'psicologia_examen_mental','psicologia_mujer','psicologia_mujer_conyuge','psicologia_mujer_foto_hijos',
    'psicologia_ninez','referencia_legal'] LOOP
    EXECUTE format('CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha(''AREA'',''area'')',tabla);
  END LOOP;
END $$;
CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.foto_categoria_residencial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION','categoria_foto');
CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.psicologia_mujer_foto_hijo
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA','foto_hijo');
COMMIT;

-- ===== Origen histórico: 102_otras_agresiones_y_discapacidad.sql =====
-- D-62: varias descripciones por categoría y discapacidad declarada por atención.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion,new_horizons.tipo_violencia,
  new_horizons.objeto_agresor,new_horizons.situacion_riesgo IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE
       (seccion IN ('tipos-violencia','objetos-agresion') AND contenido ? 'otra') OR
       (seccion='situaciones-riesgo' AND contenido ? 'otraSituacion') OR
       (seccion='salud' AND contenido ? 'otraDiscapacidad')) THEN
    RAISE EXCEPTION 'Los datos históricos de Otros requieren conciliación previa';
  END IF;
  IF (SELECT count(*) FROM new_horizons.tipo_violencia WHERE lower(btrim(tipo))='otra')<>1
     OR (SELECT count(*) FROM new_horizons.objeto_agresor WHERE lower(btrim(nombre))='otra')<>1
     OR (SELECT count(*) FROM new_horizons.situacion_riesgo WHERE lower(btrim(nombre))='otra situación')<>1 THEN
    RAISE EXCEPTION 'Las categorías Otra requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.tipo_violencia ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
ALTER TABLE new_horizons.objeto_agresor ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
ALTER TABLE new_horizons.situacion_riesgo ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
UPDATE new_horizons.tipo_violencia SET es_otro=true WHERE lower(btrim(tipo))='otra';
UPDATE new_horizons.objeto_agresor SET es_otro=true WHERE lower(btrim(nombre))='otra';
UPDATE new_horizons.situacion_riesgo SET es_otro=true WHERE lower(btrim(nombre))='otra situación';
CREATE UNIQUE INDEX uq_tipo_violencia_otro ON new_horizons.tipo_violencia(es_otro) WHERE es_otro;
CREATE UNIQUE INDEX uq_objeto_agresor_otro ON new_horizons.objeto_agresor(es_otro) WHERE es_otro;
CREATE UNIQUE INDEX uq_situacion_riesgo_otro ON new_horizons.situacion_riesgo(es_otro) WHERE es_otro;

CREATE TABLE new_horizons.ficha_violencia_otra (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL, tipo_violencia_id bigint NOT NULL,
  descripcion text NOT NULL CHECK(length(btrim(descripcion))>0), activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(), actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  FOREIGN KEY(ficha_atencion_id,tipo_violencia_id) REFERENCES new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id,tipo_violencia_id)
);
CREATE UNIQUE INDEX uq_ficha_violencia_otra_activa ON new_horizons.ficha_violencia_otra(ficha_atencion_id,tipo_violencia_id,descripcion) WHERE activo;
CREATE TABLE new_horizons.ficha_objeto_otro (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL, objeto_agresor_id bigint NOT NULL,
  descripcion text NOT NULL CHECK(length(btrim(descripcion))>0), activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(), actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  FOREIGN KEY(ficha_atencion_id,objeto_agresor_id) REFERENCES new_horizons.ficha_atencion_objeto_agresion(ficha_atencion_id,objeto_agresor_id)
);
CREATE UNIQUE INDEX uq_ficha_objeto_otro_activo ON new_horizons.ficha_objeto_otro(ficha_atencion_id,objeto_agresor_id,descripcion) WHERE activo;
CREATE TABLE new_horizons.ficha_riesgo_otro (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL, situacion_riesgo_id bigint NOT NULL,
  descripcion text NOT NULL CHECK(length(btrim(descripcion))>0), activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(), actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  FOREIGN KEY(ficha_atencion_id,situacion_riesgo_id) REFERENCES new_horizons.ficha_atencion_sit_riesgo(ficha_atencion_id,situacion_riesgo_id)
);
CREATE UNIQUE INDEX uq_ficha_riesgo_otro_activo ON new_horizons.ficha_riesgo_otro(ficha_atencion_id,situacion_riesgo_id,descripcion) WHERE activo;
CREATE TABLE new_horizons.foto_discapacidad (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  foto_demografica_id bigint NOT NULL REFERENCES new_horizons.ficha_atencion_foto_demografica(id),
  tipo_discapacidad_id bigint NOT NULL REFERENCES new_horizons.tipo_discapacidad(tipo_discapacidad_id),
  detalle_otra text CHECK(detalle_otra IS NULL OR length(btrim(detalle_otra))>0), activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(), actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0)
);
CREATE UNIQUE INDEX uq_foto_discapacidad_activa ON new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id) WHERE activo;

CREATE FUNCTION new_horizons.validar_foto_discapacidad() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE codigo_tipo text;
BEGIN
  IF TG_OP='UPDATE' AND (NEW.foto_demografica_id,NEW.tipo_discapacidad_id) IS DISTINCT FROM (OLD.foto_demografica_id,OLD.tipo_discapacidad_id) THEN
    RAISE EXCEPTION 'No se puede trasladar la discapacidad entre fotografías o categorías' USING ERRCODE='23514';
  END IF;
  SELECT codigo INTO codigo_tipo FROM new_horizons.tipo_discapacidad WHERE tipo_discapacidad_id=NEW.tipo_discapacidad_id FOR SHARE;
  IF NEW.detalle_otra IS NOT NULL AND codigo_tipo IS DISTINCT FROM 'OTRA' THEN
    RAISE EXCEPTION 'El detalle corresponde a la categoría Otra discapacidad' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_discapacidad BEFORE INSERT OR UPDATE ON new_horizons.foto_discapacidad
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_discapacidad();

CREATE FUNCTION new_horizons.validar_detalle_otra_categoria() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE es_otra boolean;
BEGIN
  IF TG_OP='UPDATE' AND (to_jsonb(NEW)->>'ficha_atencion_id',to_jsonb(NEW)->>TG_ARGV[0])
    IS DISTINCT FROM (to_jsonb(OLD)->>'ficha_atencion_id',to_jsonb(OLD)->>TG_ARGV[0]) THEN
    RAISE EXCEPTION 'No se puede trasladar la descripción entre fichas o categorías' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='ficha_violencia_otra' THEN
    SELECT es_otro INTO es_otra FROM new_horizons.tipo_violencia WHERE tipo_violencia_id=NEW.tipo_violencia_id FOR SHARE;
  ELSIF TG_TABLE_NAME='ficha_objeto_otro' THEN
    SELECT es_otro INTO es_otra FROM new_horizons.objeto_agresor WHERE objeto_agresor_id=NEW.objeto_agresor_id FOR SHARE;
  ELSE
    SELECT es_otro INTO es_otra FROM new_horizons.situacion_riesgo WHERE situacion_riesgo_id=NEW.situacion_riesgo_id FOR SHARE;
  END IF;
  IF es_otra IS DISTINCT FROM true THEN RAISE EXCEPTION 'La descripción requiere la categoría Otra' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_detalle_otra_categoria('tipo_violencia_id');
CREATE TRIGGER validar_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_detalle_otra_categoria('objeto_agresor_id');
CREATE TRIGGER validar_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_detalle_otra_categoria('situacion_riesgo_id');

CREATE FUNCTION new_horizons.proteger_marca_otro() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE usada boolean;
BEGIN
  IF OLD.es_otro AND NOT NEW.es_otro THEN
    CASE TG_TABLE_NAME
      WHEN 'tipo_violencia' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_violencia_otra WHERE tipo_violencia_id=OLD.tipo_violencia_id) INTO usada;
      WHEN 'objeto_agresor' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_objeto_otro WHERE objeto_agresor_id=OLD.objeto_agresor_id) INTO usada;
      ELSE SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_riesgo_otro WHERE situacion_riesgo_id=OLD.situacion_riesgo_id) INTO usada;
    END CASE;
    IF usada THEN RAISE EXCEPTION 'La categoría Otra tiene descripciones registradas' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.tipo_violencia FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_marca_otro();
CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.objeto_agresor FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_marca_otro();
CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.situacion_riesgo FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_marca_otro();

CREATE FUNCTION new_horizons.registrar_otro_estructurado() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE seccion_valor text; campo_valor text; texto_valor text; normalizado text;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'ficha_violencia_otra' THEN seccion_valor:='tipos-violencia'; campo_valor:='otra'; texto_valor:=NEW.descripcion;
    WHEN 'ficha_objeto_otro' THEN seccion_valor:='objetos-agresion'; campo_valor:='otra'; texto_valor:=NEW.descripcion;
    WHEN 'ficha_riesgo_otro' THEN seccion_valor:='situaciones-riesgo'; campo_valor:='otraSituacion'; texto_valor:=NEW.descripcion;
    ELSE seccion_valor:='salud'; campo_valor:='otraDiscapacidad'; texto_valor:=NEW.detalle_otra;
  END CASE;
  normalizado:=new_horizons.normalizar_valor_otro(texto_valor);
  IF normalizado IS NOT NULL THEN
    INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
      VALUES(seccion_valor,campo_valor,normalizado) ON CONFLICT(seccion,campo,valor_normalizado) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
DO $$
DECLARE tabla text; ruta text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['ficha_violencia_otra','ficha_objeto_otro','ficha_riesgo_otro','foto_discapacidad'] LOOP
    ruta:=CASE WHEN tabla='foto_discapacidad' THEN 'categoria_foto' ELSE 'atencion' END;
    EXECUTE format('CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha(''ATENCION'',%L)',tabla,ruta);
    EXECUTE format('CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version()',tabla);
    EXECUTE format('CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar()',tabla);
    EXECUTE format('CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado()',tabla);
    EXECUTE format('CREATE TRIGGER registrar_otro AFTER INSERT OR UPDATE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otro_estructurado()',tabla);
    EXECUTE format('REVOKE ALL ON new_horizons.%I FROM PUBLIC',tabla);
  END LOOP;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_otros_agresion_salud_fuera_json CHECK (
  NOT ((seccion IN ('tipos-violencia','objetos-agresion') AND contenido ? 'otra') OR
    (seccion='situaciones-riesgo' AND contenido ? 'otraSituacion') OR (seccion='salud' AND contenido ? 'otraDiscapacidad'))
);
COMMIT;

-- ===== Origen histórico: 103_otros_restantes_fuera_json.sql =====
-- Mantiene en relaciones los demás valores estructurados de «Otro».
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE
      (seccion='residencia' AND contenido ? 'otroDetalleResidencial') OR
      (seccion='agresores' AND contenido ? 'otroTipoDocumento') OR
      (seccion='situaciones-riesgo' AND contenido ?| ARRAY['otroPeriodo','otroVinculoAgresor'])) THEN
    RAISE EXCEPTION 'Los datos históricos de Otros requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_otros_restantes_fuera_json CHECK (
  NOT ((seccion='residencia' AND contenido ? 'otroDetalleResidencial') OR
       (seccion='agresores' AND contenido ? 'otroTipoDocumento') OR
       (seccion='situaciones-riesgo' AND contenido ?| ARRAY['otroPeriodo','otroVinculoAgresor']))
);

CREATE FUNCTION new_horizons.registrar_otros_existentes() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE seccion_valor text; campo_valor text; texto_valor text; normalizado text;
BEGIN
  IF TG_TABLE_NAME='foto_categoria_residencial' THEN
    IF NEW.categoria_codigo<>'OTRO' THEN RETURN NEW; END IF;
    seccion_valor:='residencia'; campo_valor:='otroDetalleResidencial'; texto_valor:=NEW.detalle;
  ELSIF TG_TABLE_NAME='ficha_atencion' THEN
    seccion_valor:='situaciones-riesgo'; campo_valor:='otroPeriodo'; texto_valor:=NEW.detalle_otra_duracion_agresion;
  ELSE
    normalizado:=new_horizons.normalizar_valor_otro(NEW.otro_tipo_documento_atencion);
    IF normalizado IS NOT NULL THEN
      INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
        VALUES('agresores','otroTipoDocumento',normalizado) ON CONFLICT(seccion,campo,valor_normalizado) DO NOTHING;
    END IF;
    seccion_valor:='situaciones-riesgo'; campo_valor:='otroVinculoAgresor'; texto_valor:=NEW.detalle_otra_relacion;
  END IF;
  normalizado:=new_horizons.normalizar_valor_otro(texto_valor);
  IF normalizado IS NOT NULL THEN
    INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
      VALUES(seccion_valor,campo_valor,normalizado) ON CONFLICT(seccion,campo,valor_normalizado) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER registrar_otros_residencia AFTER INSERT OR UPDATE OF categoria_codigo,detalle
  ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_existentes();
CREATE TRIGGER registrar_otro_periodo AFTER INSERT OR UPDATE OF detalle_otra_duracion_agresion
  ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_existentes();
CREATE TRIGGER registrar_otros_agresor AFTER INSERT OR UPDATE OF otro_tipo_documento_atencion,detalle_otra_relacion
  ON new_horizons.agresores_ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_existentes();

-- Las secciones ya no contienen ninguno de los campos que procesaba este trigger.
DROP TRIGGER registrar_valores_otros_ficha ON new_horizons.ficha_atencion_seccion;
DROP FUNCTION new_horizons.registrar_valores_otros_ficha();
COMMIT;

-- ===== Origen histórico: 104_agresion_familiares_estructurada.sql =====
-- D-63: el antecedente pertenece a la ficha, sin inventar familiares históricos.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion
    WHERE seccion='situaciones-riesgo' AND contenido ?| ARRAY[
      'agredeOtrosFamiliares','familiaresAgredidos','formaAgresionFamiliares']) THEN
    RAISE EXCEPTION 'Los antecedentes históricos de agresiones a familiares requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN agrede_otros_familiares boolean,
  ADD COLUMN familiares_agredidos text,
  ADD COLUMN forma_agresion_familiares text,
  ADD CONSTRAINT ck_agresion_familiares_confirmada CHECK (
    estado <> 'CONFIRMADA' OR agrede_otros_familiares IS DISTINCT FROM TRUE OR
    (NULLIF(btrim(familiares_agredidos),'') IS NOT NULL AND
     NULLIF(btrim(forma_agresion_familiares),'') IS NOT NULL)
  );
ALTER TABLE new_horizons.ficha_atencion_seccion
  ADD CONSTRAINT ck_agresion_familiares_fuera_json CHECK (
    seccion <> 'situaciones-riesgo' OR NOT (contenido ?| ARRAY[
      'agredeOtrosFamiliares','familiaresAgredidos','formaAgresionFamiliares'])
  );
COMMIT;

-- ===== Origen histórico: 105_apoyo_previo_estructurado.sql =====
-- D-63: un apoyo previo por ficha, con estructura ampliable a varios.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion
    WHERE seccion='apoyo-recibido' AND contenido ?| ARRAY['recibioApoyo','lugar','tipo','fecha','traeDenuncia']) THEN
    RAISE EXCEPTION 'Los antecedentes históricos de apoyo requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion ADD COLUMN recibio_apoyo_previo boolean;
CREATE TABLE new_horizons.apoyo_previo_ficha (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL REFERENCES new_horizons.ficha_atencion(id_ficha_atencion),
  lugar text, tipo_apoyo text, fecha_inicio date, fecha_fin date, trae_denuncia boolean,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  CONSTRAINT uq_apoyo_previo_ficha UNIQUE(ficha_atencion_id),
  CONSTRAINT ck_fechas_apoyo_previo CHECK(fecha_fin IS NULL OR fecha_inicio IS NULL OR fecha_fin >= fecha_inicio)
);
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_apoyo_previo_fuera_json CHECK (
  seccion <> 'apoyo-recibido' OR NOT (contenido ?| ARRAY['recibioApoyo','lugar','tipo','fecha','traeDenuncia'])
);
CREATE FUNCTION new_horizons.validar_apoyo_previo_confirmado() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ficha bigint; estado_ficha text; recibio boolean;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    ficha := NEW.id_ficha_atencion;
  ELSE
    ficha := NEW.ficha_atencion_id;
  END IF;
  SELECT estado,recibio_apoyo_previo INTO estado_ficha,recibio
    FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha;
  IF estado_ficha='CONFIRMADA' AND recibio IS TRUE AND NOT EXISTS (
    SELECT 1 FROM new_horizons.apoyo_previo_ficha a WHERE a.ficha_atencion_id=ficha
      AND NULLIF(btrim(a.lugar),'') IS NOT NULL AND NULLIF(btrim(a.tipo_apoyo),'') IS NOT NULL
      AND a.fecha_inicio IS NOT NULL AND a.fecha_fin IS NOT NULL AND a.trae_denuncia IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'El apoyo previo requiere lugar, tipo, fechas y respuesta sobre denuncia' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER validar_apoyo_ficha AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_apoyo_previo_confirmado();
CREATE CONSTRAINT TRIGGER validar_apoyo_detalle AFTER INSERT OR UPDATE ON new_horizons.apoyo_previo_ficha
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_apoyo_previo_confirmado();
CREATE FUNCTION new_horizons.proteger_ficha_apoyo() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.ficha_atencion_id IS DISTINCT FROM OLD.ficha_atencion_id THEN
    RAISE EXCEPTION 'No se puede trasladar el apoyo a otra ficha' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER proteger_ficha BEFORE UPDATE ON new_horizons.apoyo_previo_ficha
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_ficha_apoyo();
CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.apoyo_previo_ficha
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION','atencion');
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.apoyo_previo_ficha
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.apoyo_previo_ficha
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.apoyo_previo_ficha
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
COMMIT;

-- ===== Origen histórico: 106_campos_relacionales_fuera_json.sql =====
-- Evita almacenar dos fuentes de verdad para campos ya estructurados.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
CREATE FUNCTION new_horizons.seccion_contiene_campos_relacionales(seccion text, contenido jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE seccion
    WHEN 'identificacion' THEN contenido ?| ARRAY['sexoDeclarado','idiomaAtencion','estadoMigratorio','nacionalidadDeclarada','nacionalidadPaisId','personaAcompanante','parentescoAcompanante','cuiAcompanante']
    WHEN 'residencia' THEN contenido ?| ARRAY['paisResidenciaId','departamentoResidenciaId','municipioResidenciaId','direccionActual','telefonoCasa','telefonoCelular','direccionAlternativa','personaEnlace','relacionPersonaEnlace','telefonoPersonaEnlace','celularPersonaEnlace','areaResidencial','coloniaBarrio','asentamientoZona','aldea','caserio','canton']
    WHEN 'datos-generales' THEN contenido ?| ARRAY['estadoCivilId','etniaId','ocupacionId','situacionSocioeconomica','estudiaActualmente','lugarTrabajoOEstudio','direccionTrabajoOEstudio','telefonoTrabajoOEstudio','personaContactoTrabajoOEstudio','cargoPersonaContacto','alfabetismo','nivelEstudioId']
    WHEN 'salud' THEN contenido ?| ARRAY['enGestacion','tiposDiscapacidad','enfermedadPermanente','nombreEnfermedad','tipoTratamiento','otrosPadecimientos']
    WHEN 'motivo-consulta' THEN contenido ? 'seleccion'
    WHEN 'tipos-violencia' THEN contenido ? 'seleccion'
    WHEN 'objetos-agresion' THEN contenido ? 'seleccion'
    WHEN 'situaciones-riesgo' THEN contenido ?| ARRAY['factores','tiempoAgresion','vinculosAgresores']
    WHEN 'referencias' THEN contenido ? 'origen'
    ELSE false
  END
$$;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion
    WHERE new_horizons.seccion_contiene_campos_relacionales(seccion,contenido)) THEN
    RAISE EXCEPTION 'Los campos estructurados históricos en JSON requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_campos_relacionales_fuera_json
  CHECK (NOT new_horizons.seccion_contiene_campos_relacionales(seccion,contenido));
COMMIT;

-- ===== Origen histórico: 107_geografia_foto_confirmada.sql =====
-- Las reglas geográficas también deben cumplirse en la fuente histórica de reportes.
BEGIN;
CREATE TRIGGER municipio_origen_foto_institucional
  BEFORE INSERT OR UPDATE OF municipio_origen_id ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_municipio_origen();

CREATE FUNCTION new_horizons.validar_geografia_foto_confirmada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ficha bigint; ubicacion record;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF NEW.estado<>'CONFIRMADA' OR (TG_OP='UPDATE' AND OLD.estado='CONFIRMADA') THEN RETURN NULL; END IF;
    ficha:=NEW.id_ficha_atencion;
  ELSE
    IF TG_OP='UPDATE' AND (NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id,
        NEW.pais_residencia_id,NEW.departamento_residencia_id,NEW.municipio_residencia_id)
      IS NOT DISTINCT FROM (OLD.pais_origen_id,OLD.departamento_origen_id,OLD.municipio_origen_id,
        OLD.pais_residencia_id,OLD.departamento_residencia_id,OLD.municipio_residencia_id) THEN RETURN NULL; END IF;
    ficha:=NEW.ficha_atencion_id;
  END IF;
  SELECT foto.municipio_origen_id,foto.municipio_residencia_id,d.nombre departamento_origen,
    p.nombre pais_origen,pr.nombre pais_residencia INTO ubicacion
  FROM new_horizons.ficha_atencion_foto_demografica foto
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=foto.ficha_atencion_id AND f.estado='CONFIRMADA'
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_origen_id,foto.departamento_origen_id,foto.municipio_origen_id) origen
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_residencia_id,foto.departamento_residencia_id,foto.municipio_residencia_id) residencia
  LEFT JOIN new_horizons.departamento d ON d.departamento_id=origen.departamento_id
  LEFT JOIN new_horizons.pais p ON p.pais_id=origen.pais_id
  LEFT JOIN new_horizons.pais pr ON pr.pais_id=residencia.pais_id
  WHERE foto.ficha_atencion_id=ficha;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF lower(btrim(ubicacion.pais_origen))='guatemala' AND lower(btrim(ubicacion.departamento_origen))='quetzaltenango'
     AND ubicacion.municipio_origen_id IS NULL THEN
    RAISE EXCEPTION 'El origen de la fotografía en Quetzaltenango requiere municipio' USING ERRCODE='23514';
  END IF;
  IF lower(btrim(ubicacion.pais_residencia))='guatemala' AND ubicacion.municipio_residencia_id IS NULL THEN
    RAISE EXCEPTION 'La residencia de la fotografía en Guatemala requiere municipio' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER geografia_foto_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_geografia_foto_confirmada();
CREATE CONSTRAINT TRIGGER geografia_foto_cambio AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_foto_demografica
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_geografia_foto_confirmada();
COMMIT;

-- ===== Origen histórico: 108_agresor_estructurado_fuera_json.sql =====
-- Los datos declarados del agresor tienen destino en la relación histórica por ficha.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE seccion='agresores'
    AND contenido ?| ARRAY['nombre','edad','tipoDocumento','cuiPasaporte','ocupacion',
      'ingresoMensual','lugarTrabajo','conocimientoViolenciaSexual','relacionParentesco']) THEN
    RAISE EXCEPTION 'Los datos históricos de personas agresoras requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_agresor_estructurado_fuera_json CHECK (
  seccion <> 'agresores' OR NOT (contenido ?| ARRAY['nombre','edad','tipoDocumento','cuiPasaporte',
    'ocupacion','ingresoMensual','lugarTrabajo','conocimientoViolenciaSexual','relacionParentesco'])
);
COMMIT;

-- ===== Origen histórico: 109_narrativas_y_entrevistadora.sql =====
-- D-65: una sola ubicación por narrativa y el nombre desde la cuenta creadora.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE
    (seccion='situaciones-riesgo' AND contenido ? 'tiempoEmbarazo') OR
    (seccion='episodio-reciente' AND contenido ? 'relato') OR
    (seccion='evaluacion' AND contenido ? 'detalle') OR
    (seccion='observaciones' AND contenido ? 'entrevistador')) THEN
    RAISE EXCEPTION 'Las narrativas o datos históricos de entrevista requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_narrativas_entrevista_canonicas CHECK (
  NOT ((seccion='situaciones-riesgo' AND contenido ? 'tiempoEmbarazo') OR
       (seccion='episodio-reciente' AND contenido ? 'relato') OR
       (seccion='evaluacion' AND contenido ? 'detalle') OR
       (seccion='observaciones' AND contenido ? 'entrevistador'))
);
CREATE VIEW new_horizons.ficha_inicial_entrevistadora AS
  SELECT f.id_ficha_atencion AS ficha_atencion_id, u.id_usuario AS usuario_id,
    e.nombre AS nombre_entrevistadora
  FROM new_horizons.ficha_atencion f
  JOIN new_horizons.usuario u ON u.id_usuario=f.creado_por_usuario_id
  JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
  WHERE f.tipo='INICIAL';
COMMIT;

-- ===== Origen histórico: 110_foto_demografica_inicial_completa.sql =====
-- D-66: los datos obligatorios pueden completarse durante el borrador.
BEGIN;
CREATE FUNCTION new_horizons.foto_demografica_completa(f new_horizons.ficha_atencion_foto_demografica)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT f.fecha_nacimiento IS NOT NULL AND f.estado_civil_id IS NOT NULL
    AND f.nivel_estudio_id IS NOT NULL AND f.alfabetismo IS NOT NULL
    AND f.ocupacion_id IS NOT NULL AND f.etnia_id IS NOT NULL AND f.nacionalidad_pais_id IS NOT NULL
$$;
CREATE FUNCTION new_horizons.validar_foto_inicial_completa() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE foto new_horizons.ficha_atencion_foto_demografica%ROWTYPE; estado_ficha text; tipo_ficha text;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF NEW.tipo<>'INICIAL' OR NEW.estado<>'CONFIRMADA' OR (TG_OP='UPDATE' AND OLD.estado='CONFIRMADA') THEN RETURN NULL; END IF;
    SELECT * INTO foto FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=NEW.id_ficha_atencion;
    IF NOT FOUND OR NOT new_horizons.foto_demografica_completa(foto) THEN
      RAISE EXCEPTION 'La ficha inicial requiere fotografía demográfica completa al confirmar' USING ERRCODE='23514';
    END IF;
  ELSE
    IF TG_OP<>'UPDATE' OR NOT new_horizons.foto_demografica_completa(OLD) THEN RETURN NULL; END IF;
    SELECT estado,tipo INTO estado_ficha,tipo_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
    SELECT * INTO foto FROM new_horizons.ficha_atencion_foto_demografica WHERE id=NEW.id;
    IF estado_ficha='CONFIRMADA' AND tipo_ficha='INICIAL' AND NOT new_horizons.foto_demografica_completa(foto) THEN
      RAISE EXCEPTION 'Una fotografía completa de ficha inicial confirmada no puede quedar incompleta' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER foto_inicial_completa_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_inicial_completa();
CREATE CONSTRAINT TRIGGER foto_inicial_completa_correccion AFTER UPDATE ON new_horizons.ficha_atencion_foto_demografica
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_inicial_completa();
COMMIT;

-- ===== Origen histórico: 111_foto_contacto_horario_agresor.sql =====
-- D-68: fotografía de contacto y horario; no interpreta horarios históricos libres.
BEGIN;
LOCK TABLE new_horizons.agresor,new_horizons.agresores_ficha_atencion,new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.agresor WHERE horario_trabajo IS NOT NULL) OR
     EXISTS (SELECT 1 FROM new_horizons.agresores_ficha_atencion WHERE horario_trabajo_atencion IS NOT NULL) OR
     EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE seccion='agresores'
       AND contenido ?| ARRAY['telefono','direccion','horarioInicio','horarioFin']) THEN
    RAISE EXCEPTION 'El contacto o horario histórico requiere conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.agresor ADD COLUMN horario_inicio time, ADD COLUMN horario_fin time;
ALTER TABLE new_horizons.agresores_ficha_atencion ADD COLUMN horario_inicio_atencion time,
  ADD COLUMN horario_fin_atencion time, ADD COLUMN telefono_atencion text, ADD COLUMN direccion_atencion text;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_contacto_agresor_fuera_json CHECK (
  seccion <> 'agresores' OR NOT (contenido ?| ARRAY['telefono','direccion','horarioInicio','horarioFin'])
);
CREATE OR REPLACE FUNCTION new_horizons.sincronizar_agresor_ficha(p_agresor bigint,p_ficha bigint)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  actual new_horizons.agresor%ROWTYPE;
  identidad new_horizons.persona_relacionada%ROWTYPE;
  foto new_horizons.agresores_ficha_atencion%ROWTYPE;
  ultima bigint;
  razon text;
BEGIN
  SELECT * INTO actual FROM new_horizons.agresor WHERE agresor_id=p_agresor FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT r.ficha_atencion_id INTO ultima
  FROM new_horizons.agresores_ficha_atencion r
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=r.ficha_atencion_id
  WHERE r.id_agresor=p_agresor AND f.estado='CONFIRMADA'
  ORDER BY f.creado_en DESC,f.id_ficha_atencion DESC LIMIT 1;
  IF ultima IS DISTINCT FROM p_ficha THEN RETURN; END IF;
  SELECT * INTO foto FROM new_horizons.agresores_ficha_atencion
    WHERE id_agresor=p_agresor AND ficha_atencion_id=p_ficha;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO identidad FROM new_horizons.persona_relacionada WHERE id=actual.persona_id FOR UPDATE;
  razon:=current_setting('new_horizons.motivo',true);
  IF nullif(btrim(razon),'') IS NULL THEN
    PERFORM set_config('new_horizons.motivo','Actualización desde ficha confirmada',true);
  END IF;
  UPDATE new_horizons.agresor SET
    edad=coalesce(foto.edad_atencion,edad),
    ocupacion=coalesce(nullif(btrim(foto.ocupacion_atencion),''),ocupacion),
    lugar_trabajo=coalesce(nullif(btrim(foto.lugar_trabajo_atencion),''),lugar_trabajo),
    horario_inicio=coalesce(foto.horario_inicio_atencion,horario_inicio),
    horario_fin=coalesce(foto.horario_fin_atencion,horario_fin),
    ingreso_mensual=coalesce(foto.ingreso_mensual_atencion,ingreso_mensual),
    conocimiento_violencia_sexual=coalesce(foto.conocimiento_violencia_sexual_atencion,conocimiento_violencia_sexual)
  WHERE agresor_id=p_agresor AND
    (edad,ocupacion,lugar_trabajo,horario_inicio,horario_fin,ingreso_mensual,conocimiento_violencia_sexual)
    IS DISTINCT FROM
    (coalesce(foto.edad_atencion,edad),coalesce(nullif(btrim(foto.ocupacion_atencion),''),ocupacion),
     coalesce(nullif(btrim(foto.lugar_trabajo_atencion),''),lugar_trabajo),coalesce(foto.horario_inicio_atencion,horario_inicio),coalesce(foto.horario_fin_atencion,horario_fin),
     coalesce(foto.ingreso_mensual_atencion,ingreso_mensual),coalesce(foto.conocimiento_violencia_sexual_atencion,conocimiento_violencia_sexual));
  UPDATE new_horizons.persona_relacionada SET
    telefono=coalesce(nullif(btrim(foto.telefono_atencion),''),telefono),
    direccion=coalesce(nullif(btrim(foto.direccion_atencion),''),direccion),
    nombre=coalesce(foto.nombre_atencion,nombre),
    cui=coalesce(foto.documento_atencion,cui),
    tipo_documento=CASE WHEN foto.documento_atencion IS NOT NULL THEN coalesce(foto.tipo_documento_atencion,tipo_documento) ELSE tipo_documento END,
    otro_tipo_documento=CASE
      WHEN foto.documento_atencion IS NULL OR foto.tipo_documento_atencion IS NULL THEN otro_tipo_documento
      WHEN foto.tipo_documento_atencion='OTRO' THEN coalesce(foto.otro_tipo_documento_atencion,otro_tipo_documento)
      ELSE NULL END
  WHERE id=actual.persona_id AND
    (telefono,direccion,nombre,cui,tipo_documento,otro_tipo_documento) IS DISTINCT FROM
    (coalesce(nullif(btrim(foto.telefono_atencion),''),telefono),coalesce(nullif(btrim(foto.direccion_atencion),''),direccion),coalesce(foto.nombre_atencion,nombre),coalesce(foto.documento_atencion,cui),
     CASE WHEN foto.documento_atencion IS NOT NULL THEN coalesce(foto.tipo_documento_atencion,tipo_documento) ELSE tipo_documento END,
     CASE WHEN foto.documento_atencion IS NULL OR foto.tipo_documento_atencion IS NULL THEN otro_tipo_documento
          WHEN foto.tipo_documento_atencion='OTRO' THEN coalesce(foto.otro_tipo_documento_atencion,otro_tipo_documento) ELSE NULL END);
  IF nullif(btrim(razon),'') IS NULL THEN PERFORM set_config('new_horizons.motivo',coalesce(razon,''),true); END IF;
END $$;
ALTER TABLE new_horizons.agresor DROP COLUMN horario_trabajo;
ALTER TABLE new_horizons.agresores_ficha_atencion DROP COLUMN horario_trabajo_atencion;
COMMIT;

-- ===== Origen histórico: 112_foto_seguimiento_completa.sql =====
-- D-66: seguimiento copia datos conocidos de la atención confirmada más reciente.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.validar_foto_inicial_completa() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE foto new_horizons.ficha_atencion_foto_demografica%ROWTYPE; estado_ficha text; tipo_ficha text;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF NEW.estado<>'CONFIRMADA' OR (TG_OP='UPDATE' AND OLD.estado='CONFIRMADA') THEN RETURN NULL; END IF;
    SELECT * INTO foto FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=NEW.id_ficha_atencion;
    IF NOT FOUND OR NOT new_horizons.foto_demografica_completa(foto) THEN
      RAISE EXCEPTION 'La ficha requiere fotografía demográfica completa al confirmar' USING ERRCODE='23514';
    END IF;
  ELSE
    IF TG_OP<>'UPDATE' OR NOT new_horizons.foto_demografica_completa(OLD) THEN RETURN NULL; END IF;
    SELECT estado,tipo INTO estado_ficha,tipo_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
    SELECT * INTO foto FROM new_horizons.ficha_atencion_foto_demografica WHERE id=NEW.id;
    IF estado_ficha='CONFIRMADA' AND NOT new_horizons.foto_demografica_completa(foto) THEN
      RAISE EXCEPTION 'Una fotografía completa de ficha confirmada no puede quedar incompleta' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE FUNCTION new_horizons.inicializar_foto_seguimiento(p_ficha bigint) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE destino new_horizons.ficha_atencion%ROWTYPE; fuente new_horizons.ficha_atencion_foto_demografica%ROWTYPE; resultado bigint;
BEGIN
  SELECT * INTO destino FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=p_ficha FOR UPDATE;
  IF NOT FOUND OR destino.tipo<>'SEGUIMIENTO' OR destino.estado<>'BORRADOR' THEN
    RAISE EXCEPTION 'La fotografía sólo puede inicializarse en un seguimiento en borrador' USING ERRCODE='23514';
  END IF;
  SELECT id INTO resultado FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=p_ficha;
  IF FOUND THEN RETURN resultado; END IF;
  SELECT foto.* INTO fuente FROM new_horizons.ficha_atencion f
    LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
    WHERE f.expediente_id=destino.expediente_id AND f.estado='CONFIRMADA'
      AND (f.creado_en,f.id_ficha_atencion)<(destino.creado_en,destino.id_ficha_atencion)
    ORDER BY f.creado_en DESC,f.id_ficha_atencion DESC LIMIT 1;
  IF NOT FOUND OR fuente.id IS NULL THEN RETURN NULL; END IF;
  -- La identificación usada corresponde a cada atención y se selecciona de nuevo.
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(
    ficha_atencion_id,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,
    nacionalidad_pais_id,pais_origen_id,departamento_origen_id,municipio_origen_id,pais_residencia_id,
    departamento_residencia_id,municipio_residencia_id,ocupacion_otra,etnia_otra,nivel_estudio_otro)
  VALUES(p_ficha,fuente.fecha_nacimiento,fuente.estado_civil_id,fuente.nivel_estudio_id,fuente.alfabetismo,
    fuente.ocupacion_id,fuente.etnia_id,fuente.nacionalidad_pais_id,fuente.pais_origen_id,fuente.departamento_origen_id,
    fuente.municipio_origen_id,fuente.pais_residencia_id,fuente.departamento_residencia_id,fuente.municipio_residencia_id,
    fuente.ocupacion_otra,fuente.etnia_otra,fuente.nivel_estudio_otro) RETURNING id INTO resultado;
  RETURN resultado;
END $$;
COMMIT;

-- ===== Origen histórico: 113_referencias_ficha_historicas.sql =====
-- D-67: recomendaciones documentadas en la ficha, no hechos de cumplimiento.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE
    (seccion='referencias' AND contenido ? 'referenciasInternas') OR
    (seccion='apoyo-recibido' AND contenido ? 'externas')) THEN
    RAISE EXCEPTION 'Las referencias históricas en JSON requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_referencias_fuera_json CHECK (
  NOT ((seccion='referencias' AND contenido ? 'referenciasInternas') OR
       (seccion='apoyo-recibido' AND contenido ? 'externas'))
);
CREATE TABLE new_horizons.ficha_referencia_recomendada (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL REFERENCES new_horizons.ficha_atencion(id_ficha_atencion),
  tipo text NOT NULL CHECK(tipo IN ('INTERNA','EXTERNA')),
  referencia_interna_id bigint REFERENCES new_horizons.referencia_interna(referencia_interna_id),
  referencia_externa_id bigint REFERENCES new_horizons.referencia_externa(referencia_externa_id),
  destino_atencion text NOT NULL CHECK(length(btrim(destino_atencion))>0),
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  CHECK ((tipo='INTERNA' AND referencia_interna_id IS NOT NULL AND referencia_externa_id IS NULL)
      OR (tipo='EXTERNA' AND referencia_interna_id IS NULL))
);
CREATE UNIQUE INDEX uq_ficha_referencia_interna_activa ON new_horizons.ficha_referencia_recomendada(ficha_atencion_id,referencia_interna_id)
  WHERE activo AND tipo='INTERNA';
CREATE UNIQUE INDEX uq_ficha_referencia_externa_activa ON new_horizons.ficha_referencia_recomendada(ficha_atencion_id,referencia_externa_id)
  WHERE activo AND tipo='EXTERNA' AND referencia_externa_id IS NOT NULL;
CREATE UNIQUE INDEX uq_ficha_referencia_otra_activa ON new_horizons.ficha_referencia_recomendada(ficha_atencion_id,lower(btrim(destino_atencion)))
  WHERE activo AND tipo='EXTERNA' AND referencia_externa_id IS NULL;
CREATE FUNCTION new_horizons.preparar_referencia_ficha() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tipo_ficha text;
BEGIN
  SELECT tipo INTO tipo_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id FOR SHARE;
  IF tipo_ficha IS DISTINCT FROM 'INICIAL' THEN
    RAISE EXCEPTION 'Las recomendaciones documentadas corresponden a una ficha inicial' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND (NEW.ficha_atencion_id,NEW.tipo,NEW.referencia_interna_id,NEW.referencia_externa_id)
    IS DISTINCT FROM (OLD.ficha_atencion_id,OLD.tipo,OLD.referencia_interna_id,OLD.referencia_externa_id) THEN
    RAISE EXCEPTION 'No se puede trasladar una referencia entre fichas o destinos' USING ERRCODE='23514';
  END IF;
  IF TG_OP='INSERT' AND NEW.tipo='INTERNA' THEN
    SELECT tipo INTO NEW.destino_atencion FROM new_horizons.referencia_interna WHERE referencia_interna_id=NEW.referencia_interna_id;
  ELSIF TG_OP='INSERT' AND NEW.referencia_externa_id IS NOT NULL THEN
    SELECT tipo INTO NEW.destino_atencion FROM new_horizons.referencia_externa WHERE referencia_externa_id=NEW.referencia_externa_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER preparar_referencia BEFORE INSERT OR UPDATE ON new_horizons.ficha_referencia_recomendada
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_referencia_ficha();
CREATE TRIGGER zz_autorizacion BEFORE INSERT OR UPDATE OR DELETE ON new_horizons.ficha_referencia_recomendada
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION','atencion');
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_referencia_recomendada
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_referencia_recomendada
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_referencia_recomendada
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

CREATE FUNCTION new_horizons.validar_referencias_externas_ficha() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ficha bigint; estado_actual text; ninguna boolean; cantidad bigint;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' AND OLD.sin_referencia_externa IS NOT DISTINCT FROM NEW.sin_referencia_externa THEN RETURN NULL; END IF;
    ficha:=NEW.id_ficha_atencion;
  ELSE
    ficha:=NEW.ficha_atencion_id;
  END IF;
  SELECT estado,sin_referencia_externa INTO estado_actual,ninguna
    FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha;
  IF estado_actual<>'CONFIRMADA' THEN RETURN NULL; END IF;
  SELECT count(*) INTO cantidad FROM new_horizons.ficha_referencia_recomendada
    WHERE ficha_atencion_id=ficha AND tipo='EXTERNA' AND activo;
  IF (cantidad>0 AND ninguna IS DISTINCT FROM false) OR (cantidad=0 AND ninguna IS FALSE) THEN
    RAISE EXCEPTION 'Las referencias externas deben coincidir con la respuesta indicada' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER referencias_externas_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_referencias_externas_ficha();
CREATE CONSTRAINT TRIGGER referencias_externas_cambio AFTER INSERT OR UPDATE ON new_horizons.ficha_referencia_recomendada
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_referencias_externas_ficha();
COMMIT;

-- ===== Origen histórico: 114_identidad_declarada_foto.sql =====
-- D-69: identidad declarada por atención, sin reconstruir datos anteriores.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE seccion='identificacion'
    AND contenido ?| ARRAY['nombreCompleto','fechaNacimiento','cui','paisEmisionId','paisOrigenId',
      'departamentoOrigenId','municipioOrigenId','lugarNacimiento']) THEN
    RAISE EXCEPTION 'La identificación histórica en JSON requiere conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD COLUMN nombre_atencion text, ADD COLUMN nacionalidad_declarada text;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_identidad_fuera_json CHECK (
  seccion<>'identificacion' OR NOT (contenido ?| ARRAY['nombreCompleto','fechaNacimiento','cui','paisEmisionId',
    'paisOrigenId','departamentoOrigenId','municipioOrigenId','lugarNacimiento'])
);
CREATE OR REPLACE FUNCTION new_horizons.foto_demografica_completa(f new_horizons.ficha_atencion_foto_demografica)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(btrim(f.nombre_atencion),'') IS NOT NULL AND NULLIF(btrim(f.nacionalidad_declarada),'') IS NOT NULL
    AND f.fecha_nacimiento IS NOT NULL AND f.estado_civil_id IS NOT NULL AND f.nivel_estudio_id IS NOT NULL
    AND f.alfabetismo IS NOT NULL AND f.ocupacion_id IS NOT NULL AND f.etnia_id IS NOT NULL AND f.nacionalidad_pais_id IS NOT NULL
$$;
CREATE OR REPLACE FUNCTION new_horizons.inicializar_foto_seguimiento(p_ficha bigint) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE destino new_horizons.ficha_atencion%ROWTYPE; fuente new_horizons.ficha_atencion_foto_demografica%ROWTYPE; resultado bigint;
BEGIN
  SELECT * INTO destino FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=p_ficha FOR UPDATE;
  IF NOT FOUND OR destino.tipo<>'SEGUIMIENTO' OR destino.estado<>'BORRADOR' THEN
    RAISE EXCEPTION 'La fotografía sólo puede inicializarse en un seguimiento en borrador' USING ERRCODE='23514';
  END IF;
  SELECT id INTO resultado FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=p_ficha;
  IF FOUND THEN RETURN resultado; END IF;
  SELECT foto.* INTO fuente FROM new_horizons.ficha_atencion f
    LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
    WHERE f.expediente_id=destino.expediente_id AND f.estado='CONFIRMADA'
      AND (f.creado_en,f.id_ficha_atencion)<(destino.creado_en,destino.id_ficha_atencion)
    ORDER BY f.creado_en DESC,f.id_ficha_atencion DESC LIMIT 1;
  IF NOT FOUND OR fuente.id IS NULL THEN RETURN NULL; END IF;
  -- La identificación usada corresponde a cada atención y se selecciona de nuevo.
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(
    ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,
    nacionalidad_pais_id,pais_origen_id,departamento_origen_id,municipio_origen_id,pais_residencia_id,
    departamento_residencia_id,municipio_residencia_id,ocupacion_otra,etnia_otra,nivel_estudio_otro)
  VALUES(p_ficha,fuente.nombre_atencion,fuente.nacionalidad_declarada,fuente.fecha_nacimiento,fuente.estado_civil_id,fuente.nivel_estudio_id,fuente.alfabetismo,
    fuente.ocupacion_id,fuente.etnia_id,fuente.nacionalidad_pais_id,fuente.pais_origen_id,fuente.departamento_origen_id,
    fuente.municipio_origen_id,fuente.pais_residencia_id,fuente.departamento_residencia_id,fuente.municipio_residencia_id,
    fuente.ocupacion_otra,fuente.etnia_otra,fuente.nivel_estudio_otro) RETURNING id INTO resultado;
  RETURN resultado;
END $$;
COMMIT;

-- ===== Origen histórico: 115_foto_origen_residencia_y_otros.sql =====
-- D-70 y D-71: completar procedencia y detalles declarados al confirmar.
BEGIN;
LOCK TABLE new_horizons.etnia,new_horizons.nivel_estudio,new_horizons.ocupacion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF (SELECT count(*) FROM new_horizons.etnia WHERE lower(btrim(nombre))='otra')<>1 OR
     (SELECT count(*) FROM new_horizons.nivel_estudio WHERE lower(btrim(nombre))='otros')<>1 OR
     (SELECT count(*) FROM new_horizons.ocupacion WHERE lower(btrim(nombre))='otra')<>1 THEN
    RAISE EXCEPTION 'Las categorías demográficas Otra requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.etnia ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
ALTER TABLE new_horizons.nivel_estudio ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
ALTER TABLE new_horizons.ocupacion ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
UPDATE new_horizons.etnia SET es_otro=true WHERE lower(btrim(nombre))='otra';
UPDATE new_horizons.nivel_estudio SET es_otro=true WHERE lower(btrim(nombre))='otros';
UPDATE new_horizons.ocupacion SET es_otro=true WHERE lower(btrim(nombre))='otra';
CREATE UNIQUE INDEX uq_etnia_otro ON new_horizons.etnia(es_otro) WHERE es_otro;
CREATE UNIQUE INDEX uq_nivel_estudio_otro ON new_horizons.nivel_estudio(es_otro) WHERE es_otro;
CREATE UNIQUE INDEX uq_ocupacion_otro ON new_horizons.ocupacion(es_otro) WHERE es_otro;

CREATE OR REPLACE FUNCTION new_horizons.foto_demografica_completa(f new_horizons.ficha_atencion_foto_demografica)
RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT NULLIF(btrim(f.nombre_atencion),'') IS NOT NULL AND NULLIF(btrim(f.nacionalidad_declarada),'') IS NOT NULL
    AND f.fecha_nacimiento IS NOT NULL AND f.estado_civil_id IS NOT NULL AND f.nivel_estudio_id IS NOT NULL
    AND f.alfabetismo IS NOT NULL AND f.ocupacion_id IS NOT NULL AND f.etnia_id IS NOT NULL AND f.nacionalidad_pais_id IS NOT NULL
    AND num_nonnulls(f.pais_origen_id,f.departamento_origen_id,f.municipio_origen_id)=1
    AND num_nonnulls(f.pais_residencia_id,f.departamento_residencia_id,f.municipio_residencia_id)=1
    AND EXISTS(SELECT 1 FROM new_horizons.etnia e WHERE e.etnia_id=f.etnia_id AND (NOT e.es_otro OR NULLIF(btrim(f.etnia_otra),'') IS NOT NULL))
    AND EXISTS(SELECT 1 FROM new_horizons.nivel_estudio n WHERE n.nivel_estudio_id=f.nivel_estudio_id AND (NOT n.es_otro OR NULLIF(btrim(f.nivel_estudio_otro),'') IS NOT NULL))
    AND EXISTS(SELECT 1 FROM new_horizons.ocupacion o WHERE o.ocupacion_id=f.ocupacion_id AND (NOT o.es_otro OR NULLIF(btrim(f.ocupacion_otra),'') IS NOT NULL))
$$;
CREATE OR REPLACE FUNCTION new_horizons.validar_foto_ocupacion_otra() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE estado_ficha text;
BEGIN
  SELECT estado INTO estado_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
  IF estado_ficha='CONFIRMADA' AND EXISTS
    (SELECT 1 FROM new_horizons.ocupacion WHERE ocupacion_id=NEW.ocupacion_id AND es_otro)
    AND NULLIF(btrim(NEW.ocupacion_otra),'') IS NULL THEN
    RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION new_horizons.proteger_otro_demografico() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE usada boolean;
BEGIN
  IF NEW.es_otro IS NOT DISTINCT FROM OLD.es_otro THEN RETURN NEW; END IF;
  CASE TG_TABLE_NAME
    WHEN 'etnia' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE etnia_id=OLD.etnia_id) INTO usada;
    WHEN 'nivel_estudio' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE nivel_estudio_id=OLD.nivel_estudio_id) INTO usada;
    ELSE SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE ocupacion_id=OLD.ocupacion_id) INTO usada;
  END CASE;
  IF usada THEN RAISE EXCEPTION 'No se puede reclasificar una categoría usada en fotografías' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.etnia FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_otro_demografico();
CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.nivel_estudio FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_otro_demografico();
CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.ocupacion FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_otro_demografico();
COMMIT;

-- ===== Origen histórico: 116_validacion_ocupacion_otra.sql =====
-- Mantiene la validación histórica alineada con el marcador institucional.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.validar_foto_al_confirmar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NULL; END IF;
  IF NEW.estado='CONFIRMADA' AND EXISTS (
    SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica foto
    JOIN new_horizons.ocupacion o ON o.ocupacion_id=foto.ocupacion_id
    WHERE foto.ficha_atencion_id=NEW.id_ficha_atencion AND o.es_otro
      AND NULLIF(btrim(foto.ocupacion_otra),'') IS NULL
  ) THEN RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;
COMMIT;

-- ===== Origen histórico: 117_foto_seguimiento_detalles.sql =====
-- Conserva las categorías residenciales y discapacidades activas al iniciar seguimiento.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.inicializar_foto_seguimiento(p_ficha bigint) RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE destino new_horizons.ficha_atencion%ROWTYPE; fuente new_horizons.ficha_atencion_foto_demografica%ROWTYPE; resultado bigint;
BEGIN
  SELECT * INTO destino FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=p_ficha FOR UPDATE;
  IF NOT FOUND OR destino.tipo<>'SEGUIMIENTO' OR destino.estado<>'BORRADOR' THEN
    RAISE EXCEPTION 'La fotografía sólo puede inicializarse en un seguimiento en borrador' USING ERRCODE='23514';
  END IF;
  SELECT id INTO resultado FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=p_ficha;
  IF FOUND THEN RETURN resultado; END IF;
  SELECT foto.* INTO fuente FROM new_horizons.ficha_atencion f
    LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
    WHERE f.expediente_id=destino.expediente_id AND f.estado='CONFIRMADA'
      AND (f.creado_en,f.id_ficha_atencion)<(destino.creado_en,destino.id_ficha_atencion)
    ORDER BY f.creado_en DESC,f.id_ficha_atencion DESC LIMIT 1;
  IF NOT FOUND OR fuente.id IS NULL THEN RETURN NULL; END IF;
  -- La identificación usada corresponde a cada atención y se selecciona de nuevo.
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(
    ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,
    nacionalidad_pais_id,pais_origen_id,departamento_origen_id,municipio_origen_id,pais_residencia_id,
    departamento_residencia_id,municipio_residencia_id,ocupacion_otra,etnia_otra,nivel_estudio_otro)
  VALUES(p_ficha,fuente.nombre_atencion,fuente.nacionalidad_declarada,fuente.fecha_nacimiento,fuente.estado_civil_id,fuente.nivel_estudio_id,fuente.alfabetismo,
    fuente.ocupacion_id,fuente.etnia_id,fuente.nacionalidad_pais_id,fuente.pais_origen_id,fuente.departamento_origen_id,
    fuente.municipio_origen_id,fuente.pais_residencia_id,fuente.departamento_residencia_id,fuente.municipio_residencia_id,
    fuente.ocupacion_otra,fuente.etnia_otra,fuente.nivel_estudio_otro) RETURNING id INTO resultado;
  INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle)
    SELECT resultado,categoria_codigo,detalle FROM new_horizons.foto_categoria_residencial
    WHERE foto_demografica_id=fuente.id AND activo;
  INSERT INTO new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id,detalle_otra)
    SELECT resultado,tipo_discapacidad_id,detalle_otra FROM new_horizons.foto_discapacidad
    WHERE foto_demografica_id=fuente.id AND activo;
  RETURN resultado;
END $$;
COMMIT;

-- ===== Origen histórico: 118_secciones_narrativas.sql =====
-- Sólo las narrativas institucionales aprobadas permanecen en JSON.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion IN ACCESS EXCLUSIVE MODE;
CREATE FUNCTION new_horizons.seccion_contiene_solo_narrativa(seccion text, contenido jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT jsonb_typeof(contenido)='object' AND contenido - CASE seccion
    WHEN 'identificacion' THEN ARRAY['observacionesIdentificacion']
    WHEN 'motivo-consulta' THEN ARRAY['relato']
    WHEN 'analisis-riesgo' THEN ARRAY['analisis']
    WHEN 'plan-seguridad' THEN ARRAY['plan']
    WHEN 'entrevista-inicial' THEN ARRAY['detalle']
    WHEN 'observaciones' THEN ARRAY['detalle']
    ELSE ARRAY[]::text[]
  END = '{}'::jsonb
$$;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_seccion
    WHERE NOT new_horizons.seccion_contiene_solo_narrativa(seccion,contenido)) THEN
    RAISE EXCEPTION 'El contenido histórico de secciones requiere conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_secciones_solo_narrativa
  CHECK(new_horizons.seccion_contiene_solo_narrativa(seccion,contenido));
COMMIT;



