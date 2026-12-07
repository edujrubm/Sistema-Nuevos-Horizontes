-- Expediente directo, identidad y geografía.
-- Consolidación autorizada de las migraciones históricas 51-67.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 051_bitacora_expediente_area.sql =====
-- Dos formas excluyentes durante la transición: las entradas históricas
-- conservan su formulario; las nuevas pueden pertenecer directamente al área.
BEGIN;
ALTER TABLE new_horizons.entrada_evolutiva
  ALTER COLUMN formulario_id DROP NOT NULL,
  ADD COLUMN expediente_id bigint REFERENCES new_horizons.expediente(id_expediente),
  ADD COLUMN area_id bigint REFERENCES new_horizons.area(id_area),
  ADD CONSTRAINT ck_entrada_origen_exclusivo CHECK (
    (formulario_id IS NOT NULL AND expediente_id IS NULL AND area_id IS NULL)
    OR (formulario_id IS NULL AND expediente_id IS NOT NULL AND area_id IS NOT NULL
        AND tipo_accion_evolutiva_id IS NOT NULL)
  );

CREATE FUNCTION new_horizons.proteger_origen_entrada_area() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.expediente_id IS DISTINCT FROM OLD.expediente_id OR NEW.area_id IS DISTINCT FROM OLD.area_id THEN
    RAISE EXCEPTION 'No se permite trasladar una entrada entre expedientes o áreas';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER origen_area_inmutable BEFORE UPDATE ON new_horizons.entrada_evolutiva
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_entrada_area();
CREATE INDEX ix_entrada_expediente_area_fecha ON new_horizons.entrada_evolutiva(expediente_id,area_id,fecha_atencion)
  WHERE formulario_id IS NULL;

-- La función anterior se reemplaza sin alterar su firma ni sus permisos.
CREATE OR REPLACE FUNCTION new_horizons.reporteria_acciones_primera_atencion_periodo(inicio date,fin_exclusivo date)
RETURNS TABLE(expediente_id bigint,beneficiaria_id bigint,entrada_id bigint,area_id bigint,
  tipo_accion_evolutiva_id bigint,fecha_atencion timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT primera.expediente_id,primera.beneficiaria_id,entrada.id,
    coalesce(entrada.area_id,formulario.area_id),entrada.tipo_accion_evolutiva_id,entrada.fecha_atencion
  FROM new_horizons.reporteria_primera_atencion_periodo(inicio,fin_exclusivo) primera
  JOIN new_horizons.entrada_evolutiva entrada ON true
  LEFT JOIN new_horizons.formulario_area formulario ON formulario.id=entrada.formulario_id
  WHERE coalesce(entrada.expediente_id,formulario.expediente_id)=primera.expediente_id
    AND entrada.fecha_atencion >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
    AND entrada.fecha_atencion < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
$$;
COMMIT;

-- ===== Origen histórico: 052_vista_bitacora_expediente_area.sql =====
-- Conserva la firma histórica de la vista y agrega el tipo al final. Las
-- entradas antiguas siguen resolviendo expediente y área por su formulario.
BEGIN;
CREATE OR REPLACE VIEW new_horizons.v_hoja_evolutiva AS
SELECT e.id,e.formulario_id,e.accion,e.contenido,e.plan_seguimiento,e.resultado,
       e.fecha_atencion,e.registrado_en,e.profesional_id,e.capturado_por,e.version,
       e.motivo_cambio,e.actualizado_en,e.origen_sistema,e.origen_id,
       COALESCE(e.expediente_id,f.expediente_id) AS expediente_id,
       ex.beneficiaria_id,f.nino_id,COALESCE(e.area_id,f.area_id) AS area_id,
       e.tipo_accion_evolutiva_id
FROM new_horizons.entrada_evolutiva e
LEFT JOIN new_horizons.formulario_area f ON f.id=e.formulario_id
JOIN new_horizons.expediente ex ON ex.id_expediente=COALESCE(e.expediente_id,f.expediente_id);
COMMIT;

-- ===== Origen histórico: 053_clasificacion_ocupaciones.sql =====
-- Conserva cada etiqueta y su identificador: las equivalencias son datos
-- explícitos y las categorías ambiguas quedan pendientes de revisión.
BEGIN;
CREATE TABLE new_horizons.clasificacion_ocupacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ocupacion_original_id bigint NOT NULL UNIQUE REFERENCES new_horizons.ocupacion(ocupacion_id),
  ocupacion_canonica_id bigint REFERENCES new_horizons.ocupacion(ocupacion_id),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version>0),
  motivo_cambio text,
  CHECK (ocupacion_canonica_id IS NULL OR ocupacion_original_id<>ocupacion_canonica_id)
);

DO $$
DECLARE par record; original bigint; canonica bigint;
BEGIN
  FOR par IN SELECT * FROM (VALUES
    ('Costurera o modista','Costurería / modista'),
    ('Inspectora Microbus','Inspectora de microbús'),
    ('Administradora de empresas','Administradora de Empresas'),
    ('Dependiente de mostrador','Dependiente de Mostrador'),
    ('Ingeniera agronoma','Ingeniera agrónoma'),
    ('Perita contadora','Perita Contadora'),
    ('Procuradora juridica','Procuradora jurídica'),
    ('Secretaria oficinista','Secretaria Oficinista')
  ) AS pares(origen,destino)
  LOOP
    IF (SELECT count(*) FROM new_horizons.ocupacion WHERE nombre=par.origen)>1
       OR (SELECT count(*) FROM new_horizons.ocupacion WHERE nombre=par.destino)>1 THEN
      RAISE EXCEPTION 'Las etiquetas de ocupación requieren conciliación: % / %',par.origen,par.destino;
    END IF;
    SELECT ocupacion_id INTO original FROM new_horizons.ocupacion WHERE nombre=par.origen;
    SELECT ocupacion_id INTO canonica FROM new_horizons.ocupacion WHERE nombre=par.destino;
    IF original IS NOT NULL AND canonica IS NOT NULL THEN
      INSERT INTO new_horizons.clasificacion_ocupacion(ocupacion_original_id,ocupacion_canonica_id)
        VALUES(original,canonica);
    END IF;
  END LOOP;
  INSERT INTO new_horizons.clasificacion_ocupacion(ocupacion_original_id,ocupacion_canonica_id)
    SELECT ocupacion_id,NULL FROM new_horizons.ocupacion
    WHERE nombre IN ('Profesional con maestría','Profesional en Maestría');
END $$;

CREATE FUNCTION new_horizons.validar_clasificacion_ocupacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Serializar cambios impide que se formen cadenas entre categorías canónicas.
  LOCK TABLE new_horizons.clasificacion_ocupacion IN SHARE ROW EXCLUSIVE MODE;
  IF TG_OP='UPDATE' AND NEW.ocupacion_original_id IS DISTINCT FROM OLD.ocupacion_original_id THEN
    RAISE EXCEPTION 'No se permite trasladar una clasificación entre ocupaciones';
  END IF;
  IF EXISTS(SELECT 1 FROM new_horizons.clasificacion_ocupacion c
       WHERE c.ocupacion_original_id=NEW.ocupacion_canonica_id AND c.id<>NEW.id)
    OR EXISTS(SELECT 1 FROM new_horizons.clasificacion_ocupacion c
       WHERE c.ocupacion_canonica_id=NEW.ocupacion_original_id AND c.id<>NEW.id) THEN
    RAISE EXCEPTION 'La ocupación canónica no puede ser una variante ni estar en revisión';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER clasificacion_valida BEFORE INSERT OR UPDATE ON new_horizons.clasificacion_ocupacion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_clasificacion_ocupacion();
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.clasificacion_ocupacion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.clasificacion_ocupacion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.clasificacion_ocupacion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

CREATE VIEW new_horizons.v_ocupacion_clasificada AS
SELECT o.ocupacion_id AS ocupacion_original_id,o.nombre AS nombre_original,
       CASE WHEN c.id IS NULL THEN o.ocupacion_id ELSE c.ocupacion_canonica_id END AS ocupacion_canonica_id,
       CASE WHEN c.id IS NULL THEN o.nombre ELSE destino.nombre END AS nombre_canonico,
       (c.id IS NOT NULL AND c.ocupacion_canonica_id IS NULL) AS requiere_revision
FROM new_horizons.ocupacion o
LEFT JOIN new_horizons.clasificacion_ocupacion c ON c.ocupacion_original_id=o.ocupacion_id
LEFT JOIN new_horizons.ocupacion destino ON destino.ocupacion_id=c.ocupacion_canonica_id;
REVOKE ALL ON new_horizons.v_ocupacion_clasificada FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 054_creador_ficha_nombre_padre.sql =====
-- Las filas históricas incompletas no se inventan ni se modifican.
BEGIN;
CREATE FUNCTION new_horizons.exigir_creador_ficha_nueva() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  -- El contexto auditado identifica al usuario técnico o autenticado que escribe.
  NEW.creado_por_usuario_id := coalesce(NEW.creado_por_usuario_id,actor);
  IF NEW.creado_por_usuario_id IS NULL THEN
    RAISE EXCEPTION 'La ficha nueva requiere usuario creador' USING ERRCODE='23502';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER creador_obligatorio BEFORE INSERT ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_creador_ficha_nueva();

CREATE FUNCTION new_horizons.exigir_nombre_padre_nuevo() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' AND NULLIF(btrim(NEW.nombre),'') IS NULL THEN
    RAISE EXCEPTION 'El registro nuevo de padre requiere nombre' USING ERRCODE='23514';
  END IF;
  -- Un nombre ya conocido no puede borrarse mediante una corrección.
  IF TG_OP='UPDATE' AND NULLIF(btrim(OLD.nombre),'') IS NOT NULL
      AND NULLIF(btrim(NEW.nombre),'') IS NULL THEN
    RAISE EXCEPTION 'El nombre del padre no puede quedar vacío' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER nombre_padre_obligatorio BEFORE INSERT OR UPDATE OF nombre ON new_horizons.padre_nino
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_nombre_padre_nuevo();
COMMIT;

-- ===== Origen histórico: 055_documentos_derivaciones_expediente_area.sql =====
-- Conserva formularios históricos y admite origen directo exclusivo para
-- documentos y derivaciones nuevos sin duplicar expediente ni área.
BEGIN;
ALTER TABLE new_horizons.documento_area
  ALTER COLUMN formulario_id DROP NOT NULL,
  ADD COLUMN expediente_id bigint REFERENCES new_horizons.expediente(id_expediente),
  ADD COLUMN area_id bigint REFERENCES new_horizons.area(id_area),
  ADD CONSTRAINT ck_documento_origen_exclusivo CHECK (
    (formulario_id IS NOT NULL AND expediente_id IS NULL AND area_id IS NULL)
    OR (formulario_id IS NULL AND expediente_id IS NOT NULL AND area_id IS NOT NULL)
  );
ALTER TABLE new_horizons.derivacion_area
  ALTER COLUMN formulario_id DROP NOT NULL,
  ADD COLUMN expediente_id bigint REFERENCES new_horizons.expediente(id_expediente),
  ADD COLUMN area_id bigint REFERENCES new_horizons.area(id_area),
  ADD CONSTRAINT ck_derivacion_origen_exclusivo CHECK (
    (formulario_id IS NOT NULL AND expediente_id IS NULL AND area_id IS NULL)
    OR (formulario_id IS NULL AND expediente_id IS NOT NULL AND area_id IS NOT NULL)
  );

CREATE FUNCTION new_horizons.proteger_origen_directo_area() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.expediente_id,NEW.area_id) IS DISTINCT FROM (OLD.expediente_id,OLD.area_id) THEN
    RAISE EXCEPTION 'No se permite trasladar el registro entre expedientes o áreas';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER origen_directo_inmutable BEFORE UPDATE ON new_horizons.documento_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_directo_area();
CREATE TRIGGER origen_directo_inmutable BEFORE UPDATE ON new_horizons.derivacion_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_directo_area();

CREATE FUNCTION new_horizons.validar_version_documento_directo() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE previo new_horizons.documento_area%ROWTYPE;
BEGIN
  IF NEW.formulario_id IS NULL AND NEW.documento_anterior_id IS NOT NULL THEN
    SELECT * INTO previo FROM new_horizons.documento_area WHERE id=NEW.documento_anterior_id FOR UPDATE;
    IF NOT FOUND OR previo.formulario_id IS NOT NULL
       OR previo.expediente_id IS DISTINCT FROM NEW.expediente_id
       OR previo.area_id IS DISTINCT FROM NEW.area_id
       OR previo.anulado_en IS NOT NULL OR NEW.version_documento<>previo.version_documento+1 THEN
      RAISE EXCEPTION 'La versión anterior debe pertenecer al mismo expediente y área';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER documento_origen_directo BEFORE INSERT ON new_horizons.documento_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_version_documento_directo();
CREATE INDEX ix_documento_expediente_area ON new_horizons.documento_area(expediente_id,area_id,cargado_en)
  WHERE formulario_id IS NULL;
CREATE INDEX ix_derivacion_expediente_area ON new_horizons.derivacion_area(expediente_id,area_id,fecha_derivacion)
  WHERE formulario_id IS NULL;
COMMIT;

-- ===== Origen histórico: 056_fuente_ocupacion_clasificada.sql =====
-- Expone la ocupación histórica y su categoría explícita únicamente para
-- fichas con fotografía; una clasificación pendiente sigue sin categoría.
BEGIN;
CREATE FUNCTION new_horizons.reporteria_ocupacion_periodo(inicio date,fin_exclusivo date)
RETURNS TABLE(beneficiaria_id bigint,ficha_atencion_id bigint,ocupacion_original_id bigint,
  nombre_original varchar,ocupacion_canonica_id bigint,nombre_canonico varchar,requiere_revision boolean)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT m.beneficiaria_id,m.ficha_atencion_id,m.ocupacion_id,
    o.nombre_original,o.ocupacion_canonica_id,o.nombre_canonico,o.requiere_revision
  FROM new_horizons.reporteria_demografia_periodo(inicio,fin_exclusivo) m
  LEFT JOIN new_horizons.v_ocupacion_clasificada o ON o.ocupacion_original_id=m.ocupacion_id
$$;
REVOKE ALL ON FUNCTION new_horizons.reporteria_ocupacion_periodo(date,date) FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 057_proteger_creador_ficha.sql =====
-- Una ficha histórica sin creador puede permanecer pendiente de revisión;
-- una vez registrado, el creador no puede quedar vacío de nuevo.
BEGIN;
CREATE FUNCTION new_horizons.proteger_creador_ficha() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.creado_por_usuario_id IS NOT NULL AND NEW.creado_por_usuario_id IS NULL THEN
    RAISE EXCEPTION 'No se puede eliminar el creador de la ficha' USING ERRCODE='23502';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER creador_no_se_elimina BEFORE UPDATE OF creado_por_usuario_id ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_creador_ficha();
COMMIT;

-- ===== Origen histórico: 058_reglas_geografia_origen_residencia.sql =====
-- La jerarquía se consulta en los catálogos, sin fijar IDs por ambiente.
-- No se reescriben ubicaciones históricas ni se bloquean borradores parciales.
BEGIN;
DO $$
BEGIN
  IF (SELECT count(*) FROM new_horizons.pais WHERE lower(btrim(nombre))='guatemala')<>1
     OR (SELECT count(*) FROM new_horizons.departamento d JOIN new_horizons.pais p ON p.pais_id=d.pais_id
         WHERE lower(btrim(p.nombre))='guatemala' AND lower(btrim(d.nombre))='quetzaltenango')<>1 THEN
    RAISE EXCEPTION 'Los catálogos de Guatemala y Quetzaltenango requieren conciliación';
  END IF;
END $$;

CREATE FUNCTION new_horizons.validar_municipio_origen() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id)
      IS NOT DISTINCT FROM (OLD.pais_origen_id,OLD.departamento_origen_id,OLD.municipio_origen_id) THEN
    RETURN NEW;
  END IF;
  IF NEW.municipio_origen_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM new_horizons.municipio m
    JOIN new_horizons.departamento d ON d.departamento_id=m.departamento_id
    JOIN new_horizons.pais p ON p.pais_id=d.pais_id
    WHERE m.municipio_id=NEW.municipio_origen_id AND d.departamento_id=NEW.departamento_origen_id
      AND lower(btrim(d.nombre))='quetzaltenango' AND lower(btrim(p.nombre))='guatemala'
  ) THEN
    RAISE EXCEPTION 'El municipio de origen sólo se registra para Quetzaltenango' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER municipio_origen_institucional BEFORE INSERT OR UPDATE OF pais_origen_id,departamento_origen_id,municipio_origen_id
  ON new_horizons.beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_municipio_origen();

CREATE FUNCTION new_horizons.validar_geografia_ficha_confirmada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ubicacion record;
BEGIN
  IF NEW.estado<>'CONFIRMADA' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NEW; END IF;
  SELECT b.municipio_origen_id,d.nombre AS departamento_origen,p.nombre AS pais_origen,
         r.municipio_residencia_id,pr.nombre AS pais_residencia
    INTO ubicacion
    FROM new_horizons.expediente e JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
    LEFT JOIN new_horizons.departamento d ON d.departamento_id=b.departamento_origen_id
    LEFT JOIN new_horizons.pais p ON p.pais_id=d.pais_id
    LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
    LEFT JOIN new_horizons.pais pr ON pr.pais_id=r.pais_residencia_id
    WHERE e.id_expediente=NEW.expediente_id;
  IF lower(btrim(ubicacion.pais_origen))='guatemala' AND lower(btrim(ubicacion.departamento_origen))='quetzaltenango'
     AND ubicacion.municipio_origen_id IS NULL THEN
    RAISE EXCEPTION 'El origen en Quetzaltenango requiere municipio al confirmar' USING ERRCODE='23514';
  END IF;
  IF lower(btrim(ubicacion.pais_residencia))='guatemala' AND ubicacion.municipio_residencia_id IS NULL THEN
    RAISE EXCEPTION 'La residencia en Guatemala requiere municipio al confirmar' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER geografia_confirmacion BEFORE INSERT OR UPDATE OF estado ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_geografia_ficha_confirmada();
COMMIT;

-- ===== Origen histórico: 059_resolver_jerarquia_geografica.sql =====
-- Reconstruye los niveles superiores desde el nivel más específico conocido.
-- Se aceptan temporalmente los tres campos anteriores y se verifica coherencia.
BEGIN;
CREATE FUNCTION new_horizons.resolver_jerarquia_geografica(p_pais bigint,p_departamento bigint,p_municipio bigint)
RETURNS TABLE(pais_id bigint,departamento_id bigint,municipio_id bigint)
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
DECLARE pais_resuelto bigint; departamento_resuelto bigint;
BEGIN
  IF p_municipio IS NOT NULL THEN
    SELECT d.pais_id,d.departamento_id INTO pais_resuelto,departamento_resuelto
    FROM new_horizons.municipio m JOIN new_horizons.departamento d ON d.departamento_id=m.departamento_id
    WHERE m.municipio_id=p_municipio;
    IF NOT FOUND THEN RAISE EXCEPTION 'Municipio inexistente' USING ERRCODE='23503'; END IF;
    IF (p_departamento IS NOT NULL AND p_departamento<>departamento_resuelto)
       OR (p_pais IS NOT NULL AND p_pais<>pais_resuelto) THEN
      RAISE EXCEPTION 'Jerarquía geográfica incompatible' USING ERRCODE='23514';
    END IF;
    RETURN QUERY SELECT pais_resuelto,departamento_resuelto,p_municipio;
  ELSIF p_departamento IS NOT NULL THEN
    SELECT d.pais_id INTO pais_resuelto FROM new_horizons.departamento d WHERE d.departamento_id=p_departamento;
    IF NOT FOUND THEN RAISE EXCEPTION 'Departamento inexistente' USING ERRCODE='23503'; END IF;
    IF p_pais IS NOT NULL AND p_pais<>pais_resuelto THEN
      RAISE EXCEPTION 'Jerarquía geográfica incompatible' USING ERRCODE='23514';
    END IF;
    RETURN QUERY SELECT pais_resuelto,p_departamento,NULL::bigint;
  ELSIF p_pais IS NOT NULL THEN
    IF NOT EXISTS(SELECT 1 FROM new_horizons.pais p WHERE p.pais_id=p_pais) THEN
      RAISE EXCEPTION 'País inexistente' USING ERRCODE='23503';
    END IF;
    RETURN QUERY SELECT p_pais,NULL::bigint,NULL::bigint;
  ELSE
    RETURN QUERY SELECT NULL::bigint,NULL::bigint,NULL::bigint;
  END IF;
END $$;
REVOKE ALL ON FUNCTION new_horizons.resolver_jerarquia_geografica(bigint,bigint,bigint) FROM PUBLIC;

-- La firma y permisos permanecen iguales: se preparan los reportes para
-- recibir sólo el nivel más específico cuando se transforme el almacenamiento.
CREATE OR REPLACE FUNCTION new_horizons.reporteria_mujeres_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE (
  beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz,
  edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint,
  alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint,
  pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint,
  pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint,
  tiene_fotografia boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
BEGIN
  IF inicio IS NULL OR fin_exclusivo IS NULL OR inicio >= fin_exclusivo THEN
    RAISE EXCEPTION 'El período requiere fechas válidas con inicio anterior al fin';
  END IF;
  RETURN QUERY
  WITH primera AS (
    SELECT DISTINCT ON (f.expediente_id) f.expediente_id,f.id_ficha_atencion,f.creado_en
    FROM new_horizons.ficha_atencion f
    WHERE f.estado='CONFIRMADA' AND f.tipo IN ('INICIAL','SEGUIMIENTO')
      AND f.creado_en >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
      AND f.creado_en < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
    ORDER BY f.expediente_id,f.creado_en,f.id_ficha_atencion
  )
  SELECT e.beneficiaria_id,p.id_ficha_atencion,p.creado_en,
    CASE WHEN foto.fecha_nacimiento IS NOT NULL THEN extract(year FROM age(fin_exclusivo-1,foto.fecha_nacimiento))::integer END,
    foto.estado_civil_id,foto.nivel_estudio_id,foto.alfabetismo,foto.ocupacion_id,
    foto.etnia_id,foto.nacionalidad_pais_id,
    origen.pais_id,origen.departamento_id,origen.municipio_id,
    residencia.pais_id,residencia.departamento_id,residencia.municipio_id,foto.id IS NOT NULL
  FROM primera p
  JOIN new_horizons.expediente e ON e.id_expediente=p.expediente_id
  LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=p.id_ficha_atencion
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_origen_id,foto.departamento_origen_id,foto.municipio_origen_id) origen
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_residencia_id,foto.departamento_residencia_id,foto.municipio_residencia_id) residencia;
END $$;
COMMIT;

-- ===== Origen histórico: 060_geografia_nivel_especifico.sql =====
-- Guarda sólo el nivel más específico; los catálogos reconstruyen sus padres.
-- Una base con datos a transformar exige actor de auditoría explícito.
BEGIN;
LOCK TABLE new_horizons.beneficiaria,new_horizons.residencia,
  new_horizons.ficha_atencion_foto_demografica IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF (EXISTS (SELECT 1 FROM new_horizons.beneficiaria WHERE
        (municipio_origen_id IS NOT NULL AND (departamento_origen_id IS NOT NULL OR pais_origen_id IS NOT NULL))
        OR (departamento_origen_id IS NOT NULL AND pais_origen_id IS NOT NULL))
      OR EXISTS (SELECT 1 FROM new_horizons.residencia WHERE
        (municipio_residencia_id IS NOT NULL AND (departamento_residencia_id IS NOT NULL OR pais_residencia_id IS NOT NULL))
        OR (departamento_residencia_id IS NOT NULL AND pais_residencia_id IS NOT NULL))
      OR EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE
        (municipio_origen_id IS NOT NULL AND (departamento_origen_id IS NOT NULL OR pais_origen_id IS NOT NULL))
        OR (departamento_origen_id IS NOT NULL AND pais_origen_id IS NOT NULL)
        OR (municipio_residencia_id IS NOT NULL AND (departamento_residencia_id IS NOT NULL OR pais_residencia_id IS NOT NULL))
        OR (departamento_residencia_id IS NOT NULL AND pais_residencia_id IS NOT NULL)))
     AND nullif(current_setting('new_horizons.actor_id',true),'') IS NULL THEN
    RAISE EXCEPTION 'La normalización de datos existentes requiere contexto de auditoría';
  END IF;
END $$;

-- Las restricciones compuestas antiguas obligaban a repetir los padres.
DO $$
DECLARE item record;
BEGIN
  FOR item IN SELECT c.oid::regclass AS tabla,k.conname
    FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='new_horizons' AND c.relname IN ('beneficiaria','residencia','ficha_atencion_foto_demografica')
      AND k.contype IN ('c','f') AND pg_get_constraintdef(k.oid) ~ '(pais_origen_id|departamento_origen_id|municipio_origen_id|pais_residencia_id|departamento_residencia_id|municipio_residencia_id)'
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I',item.tabla,item.conname);
  END LOOP;
END $$;

ALTER TABLE new_horizons.beneficiaria
  ADD CONSTRAINT fk_ben_pais_origen_nivel FOREIGN KEY(pais_origen_id) REFERENCES new_horizons.pais(pais_id),
  ADD CONSTRAINT fk_ben_depto_origen_nivel FOREIGN KEY(departamento_origen_id) REFERENCES new_horizons.departamento(departamento_id),
  ADD CONSTRAINT fk_ben_municipio_origen_nivel FOREIGN KEY(municipio_origen_id) REFERENCES new_horizons.municipio(municipio_id);
ALTER TABLE new_horizons.residencia
  ADD CONSTRAINT fk_res_pais_nivel FOREIGN KEY(pais_residencia_id) REFERENCES new_horizons.pais(pais_id),
  ADD CONSTRAINT fk_res_depto_nivel FOREIGN KEY(departamento_residencia_id) REFERENCES new_horizons.departamento(departamento_id),
  ADD CONSTRAINT fk_res_municipio_nivel FOREIGN KEY(municipio_residencia_id) REFERENCES new_horizons.municipio(municipio_id);
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD CONSTRAINT fk_foto_pais_origen_nivel FOREIGN KEY(pais_origen_id) REFERENCES new_horizons.pais(pais_id),
  ADD CONSTRAINT fk_foto_depto_origen_nivel FOREIGN KEY(departamento_origen_id) REFERENCES new_horizons.departamento(departamento_id),
  ADD CONSTRAINT fk_foto_municipio_origen_nivel FOREIGN KEY(municipio_origen_id) REFERENCES new_horizons.municipio(municipio_id),
  ADD CONSTRAINT fk_foto_pais_res_nivel FOREIGN KEY(pais_residencia_id) REFERENCES new_horizons.pais(pais_id),
  ADD CONSTRAINT fk_foto_depto_res_nivel FOREIGN KEY(departamento_residencia_id) REFERENCES new_horizons.departamento(departamento_id),
  ADD CONSTRAINT fk_foto_municipio_res_nivel FOREIGN KEY(municipio_residencia_id) REFERENCES new_horizons.municipio(municipio_id);

CREATE FUNCTION new_horizons.normalizar_nivel_geografico() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_TABLE_NAME IN ('beneficiaria','ficha_atencion_foto_demografica') THEN
    PERFORM * FROM new_horizons.resolver_jerarquia_geografica(NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id);
    IF NEW.municipio_origen_id IS NOT NULL THEN NEW.pais_origen_id:=NULL; NEW.departamento_origen_id:=NULL;
    ELSIF NEW.departamento_origen_id IS NOT NULL THEN NEW.pais_origen_id:=NULL; END IF;
  END IF;
  IF TG_TABLE_NAME IN ('residencia','ficha_atencion_foto_demografica') THEN
    PERFORM * FROM new_horizons.resolver_jerarquia_geografica(NEW.pais_residencia_id,NEW.departamento_residencia_id,NEW.municipio_residencia_id);
    IF NEW.municipio_residencia_id IS NOT NULL THEN NEW.pais_residencia_id:=NULL; NEW.departamento_residencia_id:=NULL;
    ELSIF NEW.departamento_residencia_id IS NOT NULL THEN NEW.pais_residencia_id:=NULL; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER aa_geografia_normalizada BEFORE INSERT OR UPDATE OF pais_origen_id,departamento_origen_id,municipio_origen_id ON new_horizons.beneficiaria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.normalizar_nivel_geografico();
CREATE TRIGGER aa_geografia_normalizada BEFORE INSERT OR UPDATE OF pais_residencia_id,departamento_residencia_id,municipio_residencia_id ON new_horizons.residencia
  FOR EACH ROW EXECUTE FUNCTION new_horizons.normalizar_nivel_geografico();
CREATE TRIGGER aa_geografia_normalizada BEFORE INSERT OR UPDATE OF pais_origen_id,departamento_origen_id,municipio_origen_id,pais_residencia_id,departamento_residencia_id,municipio_residencia_id ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.normalizar_nivel_geografico();

CREATE OR REPLACE FUNCTION new_horizons.validar_municipio_origen() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE geo record;
BEGIN
  -- Un municipio histórico no se reclasifica durante la normalización mecánica.
  IF TG_OP='UPDATE' AND NEW.municipio_origen_id IS NOT DISTINCT FROM OLD.municipio_origen_id THEN RETURN NEW; END IF;
  IF NEW.municipio_origen_id IS NOT NULL THEN
    SELECT * INTO geo FROM new_horizons.resolver_jerarquia_geografica(NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id);
    IF NOT EXISTS (SELECT 1 FROM new_horizons.departamento d JOIN new_horizons.pais p ON p.pais_id=d.pais_id
      WHERE d.departamento_id=geo.departamento_id AND lower(btrim(d.nombre))='quetzaltenango' AND lower(btrim(p.nombre))='guatemala') THEN
      RAISE EXCEPTION 'El municipio de origen sólo se registra para Quetzaltenango' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION new_horizons.validar_geografia_ficha_confirmada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ubicacion record;
BEGIN
  IF NEW.estado<>'CONFIRMADA' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NEW; END IF;
  SELECT origen.municipio_id AS municipio_origen_id,d.nombre AS departamento_origen,p.nombre AS pais_origen,
         residencia.municipio_id AS municipio_residencia_id,pr.nombre AS pais_residencia INTO ubicacion
  FROM new_horizons.expediente e JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
  LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id) origen
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id) residencia
  LEFT JOIN new_horizons.departamento d ON d.departamento_id=origen.departamento_id
  LEFT JOIN new_horizons.pais p ON p.pais_id=origen.pais_id
  LEFT JOIN new_horizons.pais pr ON pr.pais_id=residencia.pais_id
  WHERE e.id_expediente=NEW.expediente_id;
  IF lower(btrim(ubicacion.pais_origen))='guatemala' AND lower(btrim(ubicacion.departamento_origen))='quetzaltenango'
      AND ubicacion.municipio_origen_id IS NULL THEN
    RAISE EXCEPTION 'El origen en Quetzaltenango requiere municipio al confirmar' USING ERRCODE='23514';
  END IF;
  IF lower(btrim(ubicacion.pais_residencia))='guatemala' AND ubicacion.municipio_residencia_id IS NULL THEN
    RAISE EXCEPTION 'La residencia en Guatemala requiere municipio al confirmar' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;

-- Los triggers conservan la auditoría de cualquier fila histórica transformada.
UPDATE new_horizons.beneficiaria SET pais_origen_id=pais_origen_id
 WHERE num_nonnulls(pais_origen_id,departamento_origen_id,municipio_origen_id)>1;
UPDATE new_horizons.residencia SET pais_residencia_id=pais_residencia_id
 WHERE num_nonnulls(pais_residencia_id,departamento_residencia_id,municipio_residencia_id)>1;
UPDATE new_horizons.ficha_atencion_foto_demografica SET pais_origen_id=pais_origen_id,pais_residencia_id=pais_residencia_id
 WHERE num_nonnulls(pais_origen_id,departamento_origen_id,municipio_origen_id)>1
    OR num_nonnulls(pais_residencia_id,departamento_residencia_id,municipio_residencia_id)>1;

ALTER TABLE new_horizons.beneficiaria ADD CONSTRAINT ck_ben_origen_un_nivel
  CHECK(num_nonnulls(pais_origen_id,departamento_origen_id,municipio_origen_id)<=1);
ALTER TABLE new_horizons.residencia ADD CONSTRAINT ck_res_un_nivel
  CHECK(num_nonnulls(pais_residencia_id,departamento_residencia_id,municipio_residencia_id)<=1);
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD CONSTRAINT ck_foto_origen_un_nivel CHECK(num_nonnulls(pais_origen_id,departamento_origen_id,municipio_origen_id)<=1),
  ADD CONSTRAINT ck_foto_res_un_nivel CHECK(num_nonnulls(pais_residencia_id,departamento_residencia_id,municipio_residencia_id)<=1);
COMMIT;

-- ===== Origen histórico: 061_retirar_parentesco_global_agresor.sql =====
-- La relación aprobada pertenece a agresores_ficha_atencion. La equivalencia
-- entre los dos catálogos históricos no se deduce ni se descarta información.
BEGIN;
LOCK TABLE new_horizons.agresor IN ACCESS EXCLUSIVE MODE;
DO $$
DECLARE pendientes bigint;
BEGIN
  SELECT count(*) INTO pendientes FROM new_horizons.agresor WHERE parentesco_id IS NOT NULL;
  IF pendientes>0 THEN
    RAISE EXCEPTION 'Hay % relaciones globales históricas que requieren conciliación',pendientes;
  END IF;
END $$;
-- Sin CASCADE: cualquier dependencia no prevista cancela la migración.
ALTER TABLE new_horizons.agresor DROP COLUMN parentesco_id;
COMMIT;

-- ===== Origen histórico: 062_conciliacion_identidades.sql =====
-- Inventario dinámico sin exponer nombres ni números de identificación. Los
-- permisos de las tablas y de la vista se verifican con el usuario invocador.
BEGIN;
CREATE VIEW new_horizons.v_conciliacion_identidades
WITH (security_invoker=true) AS
WITH fuentes AS (
  SELECT 'PADRE'::text AS tipo,id AS registro_id,cui,nombre,telefono,direccion
  FROM new_horizons.padre_nino
  UNION ALL
  SELECT 'AGRESOR'::text,agresor_id,cui,nombre,telefono,lugar_residencia
  FROM new_horizons.agresor
), grupos AS (
  SELECT cui,
    count(*)::integer AS registros,
    coalesce(array_agg(registro_id ORDER BY registro_id) FILTER (WHERE tipo='PADRE'),'{}'::bigint[]) AS padres,
    coalesce(array_agg(registro_id ORDER BY registro_id) FILTER (WHERE tipo='AGRESOR'),'{}'::bigint[]) AS agresores,
    count(DISTINCT CASE WHEN nombre IS NULL OR btrim(nombre)='' THEN NULL ELSE nombre END)>1 AS conflicto_nombre,
    count(DISTINCT CASE WHEN telefono IS NULL OR btrim(telefono)='' THEN NULL ELSE telefono END)>1 AS conflicto_telefono,
    count(DISTINCT CASE WHEN direccion IS NULL OR btrim(direccion)='' THEN NULL ELSE direccion END)>1 AS conflicto_direccion
  FROM fuentes
  WHERE cui IS NOT NULL AND btrim(cui)<>''
  GROUP BY cui HAVING count(*)>1
)
SELECT registros,padres,agresores,conflicto_nombre,conflicto_telefono,conflicto_direccion,
  conflicto_nombre OR conflicto_telefono OR conflicto_direccion AS requiere_revision
FROM grupos;
REVOKE ALL ON new_horizons.v_conciliacion_identidades FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 063_conciliacion_solo_dpi_cui.sql =====
-- El número histórico sin tipo se trata como DPI/CUI por decisión expresa;
-- pasaporte y otros documentos no participan en la coincidencia por DPI/CUI.
BEGIN;
CREATE OR REPLACE VIEW new_horizons.v_conciliacion_identidades
WITH (security_invoker=true) AS
WITH fuentes AS (
  SELECT 'PADRE'::text AS tipo,id AS registro_id,cui,nombre,telefono,direccion
  FROM new_horizons.padre_nino
  UNION ALL
  SELECT 'AGRESOR'::text,agresor_id,CASE WHEN tipo_documento='DPI_CUI' OR tipo_documento IS NULL THEN cui END,
    nombre,telefono,lugar_residencia
  FROM new_horizons.agresor
), grupos AS (
  SELECT cui,
    count(*)::integer AS registros,
    coalesce(array_agg(registro_id ORDER BY registro_id) FILTER (WHERE tipo='PADRE'),'{}'::bigint[]) AS padres,
    coalesce(array_agg(registro_id ORDER BY registro_id) FILTER (WHERE tipo='AGRESOR'),'{}'::bigint[]) AS agresores,
    count(DISTINCT CASE WHEN nombre IS NULL OR btrim(nombre)='' THEN NULL ELSE nombre END)>1 AS conflicto_nombre,
    count(DISTINCT CASE WHEN telefono IS NULL OR btrim(telefono)='' THEN NULL ELSE telefono END)>1 AS conflicto_telefono,
    count(DISTINCT CASE WHEN direccion IS NULL OR btrim(direccion)='' THEN NULL ELSE direccion END)>1 AS conflicto_direccion
  FROM fuentes
  WHERE cui IS NOT NULL AND btrim(cui)<>''
  GROUP BY cui HAVING count(*)>1
)
SELECT registros,padres,agresores,conflicto_nombre,conflicto_telefono,conflicto_direccion,
  conflicto_nombre OR conflicto_telefono OR conflicto_direccion AS requiere_revision
FROM grupos;
COMMIT;

-- ===== Origen histórico: 064_identidad_compartida_vacia.sql =====
-- Normaliza una instalación de pruebas vacía. No transforma datos históricos:
-- los registros existentes deben conciliarse y archivarse mediante otro proceso.
BEGIN;
LOCK TABLE new_horizons.padre_nino, new_horizons.agresor IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.padre_nino)
     OR EXISTS (SELECT 1 FROM new_horizons.agresor) THEN
    RAISE EXCEPTION 'La identidad compartida requiere tablas vacías; conciliar datos históricos antes de continuar';
  END IF;
END $$;

DROP VIEW new_horizons.v_conciliacion_identidades;
DROP TRIGGER nombre_padre_obligatorio ON new_horizons.padre_nino;
DROP FUNCTION new_horizons.exigir_nombre_padre_nuevo();

CREATE TABLE new_horizons.persona_relacionada (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre text NOT NULL CHECK (length(btrim(nombre)) > 0),
  cui text,
  tipo_documento varchar(20) CHECK (tipo_documento IN ('DPI_CUI','PASAPORTE','OTRO')),
  otro_tipo_documento varchar(100),
  telefono text,
  direccion text,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);
-- Una identidad sin número puede tener homónimos; pasaportes no son DPI/CUI.
CREATE UNIQUE INDEX uq_persona_relacionada_dpi ON new_horizons.persona_relacionada(cui)
 WHERE cui IS NOT NULL AND btrim(cui) <> '' AND (tipo_documento = 'DPI_CUI' OR tipo_documento IS NULL);
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.persona_relacionada
 FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.persona_relacionada
 FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.persona_relacionada
 FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

ALTER TABLE new_horizons.padre_nino
 ADD COLUMN persona_id bigint NOT NULL REFERENCES new_horizons.persona_relacionada(id),
 DROP COLUMN nombre, DROP COLUMN cui, DROP COLUMN telefono, DROP COLUMN direccion,
 ADD CONSTRAINT uq_padre_persona_nino_tipo UNIQUE (persona_id,nino_id,tipo_vinculo);
COMMENT ON TABLE new_horizons.padre_nino IS 'Vínculo de paternidad por niño; no concede autorización de traslado.';

ALTER TABLE new_horizons.agresor
 ADD COLUMN persona_id bigint NOT NULL UNIQUE REFERENCES new_horizons.persona_relacionada(id),
 DROP COLUMN nombre, DROP COLUMN cui, DROP COLUMN telefono, DROP COLUMN lugar_residencia,
 DROP COLUMN tipo_documento, DROP COLUMN otro_tipo_documento;
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.agresor
 FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha('agresor_id','persona_id');
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.agresor
 FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

REVOKE ALL ON new_horizons.persona_relacionada FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 065_estados_formulario_confirmados.sql =====
-- Estados vigentes confirmados en la guía técnica; no altera transiciones.
BEGIN;
INSERT INTO new_horizons.estado_formulario (codigo, descripcion) VALUES
  ('BORRADOR', 'BORRADOR'),
  ('CONFIRMADO', 'CONFIRMADO'),
  ('DESCARTADO', 'Borrador descartado de forma lógica')
ON CONFLICT (codigo) DO NOTHING;
COMMIT;

-- ===== Origen histórico: 066_paises_miembros_onu.sql =====
-- Estados miembros ONU, consulta 2026-12-02: https://www.un.org/es/about-us/member-states/
-- La identidad existente de Guatemala se conserva para mantener la geografía vinculada.
BEGIN;
WITH paises(nombre) AS (VALUES
  ('Afganistán'),
  ('Albania'),
  ('Alemania'),
  ('Andorra'),
  ('Angola'),
  ('Antigua y Barbuda'),
  ('Arabia Saudita'),
  ('Argelia'),
  ('Argentina'),
  ('Armenia'),
  ('Australia'),
  ('Austria'),
  ('Azerbaiyán'),
  ('Bahamas (Las)'),
  ('Bahrein'),
  ('Bangladesh'),
  ('Barbados'),
  ('Belarús'),
  ('Bélgica'),
  ('Belice'),
  ('Benin'),
  ('Bhután'),
  ('Bolivia (Estado Plurinacional de)'),
  ('Bosnia y Herzegovina'),
  ('Botswana'),
  ('Brasil'),
  ('Brunei Darussalam'),
  ('Bulgaria'),
  ('Burkina Faso'),
  ('Burundi'),
  ('Cabo Verde'),
  ('Camboya'),
  ('Camerún'),
  ('Canadá'),
  ('Chad'),
  ('Chequia'),
  ('Chile'),
  ('China'),
  ('Chipre'),
  ('Colombia'),
  ('Comoras'),
  ('Congo'),
  ('Costa Rica'),
  ('Côte D''Ivoire'),
  ('Croacia'),
  ('Cuba'),
  ('Dinamarca'),
  ('Djibouti'),
  ('Dominica'),
  ('Ecuador'),
  ('Egipto'),
  ('El Salvador'),
  ('Emiratos Árabes Unidos'),
  ('Eritrea'),
  ('Eslovaquia'),
  ('Eslovenia'),
  ('España'),
  ('Estados Unidos de América'),
  ('Estonia'),
  ('Eswatini'),
  ('Etiopía'),
  ('Federación de Rusia'),
  ('Fiji'),
  ('Filipinas'),
  ('Finlandia'),
  ('Francia'),
  ('Gabón'),
  ('Gambia (República de)'),
  ('Georgia'),
  ('Ghana'),
  ('Granada'),
  ('Grecia'),
  ('Guatemala'),
  ('Guinea'),
  ('Guinea Bissau'),
  ('Guinea Ecuatorial'),
  ('Guyana'),
  ('Haití'),
  ('Honduras'),
  ('Hungría'),
  ('India'),
  ('Indonesia'),
  ('Irán (República Islámica del)'),
  ('Iraq'),
  ('Irlanda'),
  ('Islandia'),
  ('Islas Marshall'),
  ('Islas Salomón'),
  ('Israel'),
  ('Italia'),
  ('Jamaica'),
  ('Japón'),
  ('Jordania'),
  ('Kazajstán'),
  ('Kenya'),
  ('Kirguistán'),
  ('Kiribati'),
  ('Kuwait'),
  ('Lesotho'),
  ('Letonia'),
  ('Líbano'),
  ('Liberia'),
  ('Libia'),
  ('Liechtenstein'),
  ('Lituania'),
  ('Luxemburgo'),
  ('Macedonia del Norte'),
  ('Madagascar'),
  ('Malasia'),
  ('Malawi'),
  ('Maldivas'),
  ('Malí'),
  ('Malta'),
  ('Marruecos'),
  ('Mauricio'),
  ('Mauritania'),
  ('México'),
  ('Micronesia (Estados Federados de)'),
  ('Mónaco'),
  ('Mongolia'),
  ('Montenegro'),
  ('Mozambique'),
  ('Myanmar'),
  ('Namibia'),
  ('Naoero'),
  ('Nepal'),
  ('Nicaragua'),
  ('Niger'),
  ('Nigeria'),
  ('Noruega'),
  ('Nueva Zelandia'),
  ('Omán'),
  ('Países Bajos (Reino de los)'),
  ('Pakistán'),
  ('Palau'),
  ('Panamá'),
  ('Papua Nueva Guinea'),
  ('Paraguay'),
  ('Perú'),
  ('Polonia'),
  ('Portugal'),
  ('Qatar'),
  ('Reino Unido de Gran Bretaña e Irlanda del Norte'),
  ('República Árabe Siria'),
  ('República Centroafricana'),
  ('República de Corea'),
  ('República de Moldova'),
  ('República Democrática del Congo'),
  ('República Democrática Popular Lao'),
  ('República Dominicana'),
  ('República Popular Democrática de Corea'),
  ('República Unida de Tanzanía'),
  ('Rumanía'),
  ('Rwanda'),
  ('Saint Kitts y Nevis'),
  ('Samoa'),
  ('San Marino'),
  ('San Vicente y las Granadinas'),
  ('Santa Lucía'),
  ('Santo Tomé y Príncipe'),
  ('Senegal'),
  ('Serbia'),
  ('Seychelles'),
  ('Sierra Leona'),
  ('Singapur'),
  ('Somalia'),
  ('Sri Lanka'),
  ('Sudáfrica'),
  ('Sudán'),
  ('Sudán del Sur'),
  ('Suecia'),
  ('Suiza'),
  ('Suriname'),
  ('Tailandia'),
  ('Tayikistán'),
  ('Timor-Leste'),
  ('Togo'),
  ('Tonga'),
  ('Trinidad y Tabago'),
  ('Túnez'),
  ('Turkmenistán'),
  ('Türkiye'),
  ('Tuvalu'),
  ('Ucrania'),
  ('Uganda'),
  ('Uruguay'),
  ('Uzbekistán'),
  ('Vanuatu'),
  ('Venezuela (República Bolivariana de)'),
  ('Viet Nam'),
  ('Yemen'),
  ('Zambia'),
  ('Zimbabwe')
)
INSERT INTO new_horizons.pais(nombre)
SELECT nombre FROM paises p
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.pais existente WHERE lower(existente.nombre)=lower(p.nombre));
COMMIT;

-- ===== Origen histórico: 067_bitacora_expediente_directa.sql =====
-- Instalación de pruebas vacía: el expediente y el área son el origen común.
BEGIN;
LOCK TABLE new_horizons.entrada_evolutiva IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.entrada_evolutiva) THEN
    RAISE EXCEPTION 'La bitácora contiene entradas; requiere conciliación antes de retirar el formulario';
  END IF;
END $$;

ALTER TABLE new_horizons.entrada_evolutiva
  ADD COLUMN nino_id bigint,
  ADD CONSTRAINT fk_entrada_nino_expediente FOREIGN KEY (nino_id,expediente_id)
    REFERENCES new_horizons.nino(nino_id,expediente_id);

-- Se conserva la forma de la vista para lectores antiguos, sin volver a guardar
-- una referencia de formulario que ya no determina la identidad de la bitácora.
CREATE OR REPLACE VIEW new_horizons.v_hoja_evolutiva AS
SELECT e.id,NULL::bigint AS formulario_id,e.accion,e.contenido,e.plan_seguimiento,e.resultado,
       e.fecha_atencion,e.registrado_en,e.profesional_id,e.capturado_por,e.version,
       e.motivo_cambio,e.actualizado_en,e.origen_sistema,e.origen_id,
       e.expediente_id,ex.beneficiaria_id,e.nino_id,e.area_id,e.tipo_accion_evolutiva_id
FROM new_horizons.entrada_evolutiva e
JOIN new_horizons.expediente ex ON ex.id_expediente=e.expediente_id;

CREATE OR REPLACE FUNCTION new_horizons.reporteria_acciones_primera_atencion_periodo(inicio date,fin_exclusivo date)
RETURNS TABLE(expediente_id bigint,beneficiaria_id bigint,entrada_id bigint,area_id bigint,
  tipo_accion_evolutiva_id bigint,fecha_atencion timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT primera.expediente_id,primera.beneficiaria_id,entrada.id,entrada.area_id,
    entrada.tipo_accion_evolutiva_id,entrada.fecha_atencion
  FROM new_horizons.reporteria_primera_atencion_periodo(inicio,fin_exclusivo) primera
  JOIN new_horizons.entrada_evolutiva entrada ON entrada.expediente_id=primera.expediente_id
  WHERE entrada.fecha_atencion >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
    AND entrada.fecha_atencion < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
$$;

DROP TRIGGER origen_inmutable ON new_horizons.entrada_evolutiva;
DROP TRIGGER version_cabecera ON new_horizons.entrada_evolutiva;
ALTER TABLE new_horizons.entrada_evolutiva
  DROP CONSTRAINT ck_entrada_origen_exclusivo,
  DROP COLUMN formulario_id,
  ALTER COLUMN expediente_id SET NOT NULL,
  ALTER COLUMN area_id SET NOT NULL,
  ALTER COLUMN tipo_accion_evolutiva_id SET NOT NULL;
CREATE INDEX ix_entrada_expediente_area_fecha ON new_horizons.entrada_evolutiva(expediente_id,area_id,fecha_atencion);

CREATE FUNCTION new_horizons.proteger_autoria_entrada() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint;
BEGIN
  IF TG_OP='INSERT' THEN
    actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
    IF actor IS NULL OR NEW.capturado_por IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'El usuario capturador debe ser quien registra la entrada' USING ERRCODE='23514';
    END IF;
  ELSIF NEW.capturado_por IS DISTINCT FROM OLD.capturado_por THEN
    RAISE EXCEPTION 'No se permite cambiar la autoría de la entrada' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER autoria_entrada BEFORE INSERT OR UPDATE ON new_horizons.entrada_evolutiva
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_autoria_entrada();
COMMIT;



