-- Reconstrucción EXCLUSIVA de una base PostgreSQL local sin datos institucionales.
-- No ejecutar en Neon, producción, ensayo compartido ni una base con expedientes.
-- Prerrequisitos: esquema new_horizons y migraciones 003, 026, 027 y 028 aplicadas.
-- La transacción se revierte por completo si detecta datos operativos heredados.

BEGIN;

-- 1. Protección: esta reconstrucción descarta únicamente estructuras heredadas
--    cuyo contenido no existe en el ambiente local autorizado.
DO $$
DECLARE
  tabla text;
  filas bigint;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'datos_generales_atencion', 'hoja_evolutiva', 'referencia',
    'apoyo_recibido', 'beneficiaria_etnia', 'agresor_agresiones',
    'agresor_objeto', 'ficha_inicial_ref_interna',
    'ficha_inicial_ref_externa', 'ficha_inicial', 'beneficiaria',
    'agresor', 'entrada_evolutiva', 'formulario_area'
  ] LOOP
    IF to_regclass(format('new_horizons.%I', tabla)) IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM new_horizons.%I', tabla) INTO filas;
      IF filas > 0 THEN
        RAISE EXCEPTION
          'La reconstrucción local requiere tablas operativas vacías: %.%',
          'new_horizons', tabla;
      END IF;
    END IF;
  END LOOP;
END $$;

-- 2. Se retira el bloque duplicado de Medicina. Los datos de identificación,
--    residencia, escolaridad, ocupación y estado civil pertenecen al perfil.
DROP TABLE IF EXISTS new_horizons.datos_generales_atencion;

-- 3. Se retira la hoja evolutiva histórica JSON. La bitácora vigente es
--    entrada_evolutiva, vinculada a formulario_area y auditada.
DROP TABLE IF EXISTS new_horizons.hoja_evolutiva;

-- 4. Ficha Inicial conserva únicamente el origen de ingreso estructurado
--    (origen_referencia_id de la migración 027). El apoyo se registra después
--    como acción en la bitácora y la tabla referencia era un intermediario libre.
ALTER TABLE new_horizons.ficha_inicial
  DROP COLUMN IF EXISTS apoyo_recibido_id,
  DROP COLUMN IF EXISTS referencia_id,
  DROP COLUMN IF EXISTS analisis_riesgo,
  DROP COLUMN IF EXISTS plan_seguridad,
  DROP COLUMN IF EXISTS entrevista_inicial,
  DROP COLUMN IF EXISTS seguimiento,
  DROP COLUMN IF EXISTS observaciones;
DROP TABLE IF EXISTS new_horizons.apoyo_recibido;
DROP TABLE IF EXISTS new_horizons.referencia;

-- Las referencias internas/externas ya no son selecciones de la Ficha Inicial.
-- Sus catálogos se conservan para las derivaciones posteriores por área.
DROP TABLE IF EXISTS new_horizons.ficha_inicial_ref_interna;
DROP TABLE IF EXISTS new_horizons.ficha_inicial_ref_externa;

-- 5. La autoidentificación étnica es única por beneficiaria.
ALTER TABLE new_horizons.beneficiaria
  ADD COLUMN IF NOT EXISTS etnia_id bigint
    REFERENCES new_horizons.etnia(etnia_id);
DROP TABLE IF EXISTS new_horizons.beneficiaria_etnia;
CREATE INDEX IF NOT EXISTS ix_beneficiaria_etnia
  ON new_horizons.beneficiaria(etnia_id);

-- 6. Agresiones y medios pertenecen a la Ficha Inicial, no al agresor global.
--    Una ficha puede contener múltiples tipos y múltiples medios.
DROP TABLE IF EXISTS new_horizons.agresor_agresiones;
DROP TABLE IF EXISTS new_horizons.agresor_objeto;

CREATE TABLE IF NOT EXISTS new_horizons.ficha_inicial_agresion (
  ficha_inicial_id bigint NOT NULL
    REFERENCES new_horizons.ficha_inicial(id_ficha_inicial),
  agresion_id bigint NOT NULL
    REFERENCES new_horizons.agresiones(agresiones_id),
  PRIMARY KEY (ficha_inicial_id, agresion_id)
);

CREATE TABLE IF NOT EXISTS new_horizons.ficha_inicial_objeto_agresion (
  ficha_inicial_id bigint NOT NULL
    REFERENCES new_horizons.ficha_inicial(id_ficha_inicial),
  objeto_agresor_id bigint NOT NULL
    REFERENCES new_horizons.objeto_agresor(objeto_agresor_id),
  PRIMARY KEY (ficha_inicial_id, objeto_agresor_id)
);

-- 7. Duración de agresión queda como catálogo de selección única en Ficha Inicial.
--    Se reinicia solo este catálogo local, que no contiene registros operativos.
ALTER TABLE new_horizons.duracion_agresion
  ADD COLUMN IF NOT EXISTS codigo varchar(30),
  ADD COLUMN IF NOT EXISTS activo boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS orden smallint;
-- No se usa TRUNCATE: ficha_inicial conserva una FK hacia este catálogo y
-- PostgreSQL bloquea TRUNCATE aun cuando ambas tablas estén vacías.
DELETE FROM new_horizons.duracion_agresion;
ALTER TABLE new_horizons.duracion_agresion
  ALTER COLUMN duracion_agresion_id RESTART WITH 1;
INSERT INTO new_horizons.duracion_agresion(codigo, nombre, descripcion, activo, orden)
VALUES
  ('VARIOS_DIAS', 'Varios días', 'La agresión ocurrió durante varios días.', true, 1),
  ('VARIOS_MESES', 'Varios meses', 'La agresión ocurrió durante varios meses.', true, 2),
  ('VARIOS_ANIOS', 'Varios años', 'La agresión ocurrió durante varios años.', true, 3),
  ('OTRO', 'Otro', 'Duración distinta que debe detallarse en la ficha.', true, 4);
ALTER TABLE new_horizons.duracion_agresion
  ALTER COLUMN codigo SET NOT NULL,
  ALTER COLUMN orden SET NOT NULL;
ALTER TABLE new_horizons.duracion_agresion
  DROP CONSTRAINT IF EXISTS uq_duracion_agresion_codigo,
  ADD CONSTRAINT uq_duracion_agresion_codigo UNIQUE (codigo),
  DROP CONSTRAINT IF EXISTS uq_duracion_agresion_orden,
  ADD CONSTRAINT uq_duracion_agresion_orden UNIQUE (orden),
  DROP CONSTRAINT IF EXISTS ck_duracion_agresion_orden,
  ADD CONSTRAINT ck_duracion_agresion_orden CHECK (orden > 0);

-- 8. La bitácora evolutiva conserva el texto de la acción y añade un tipo
--    institucional seleccionable. El detalle de lo realizado permanece en
--    accion y contenido; no se pierde expresividad narrativa.
CREATE TABLE IF NOT EXISTS new_horizons.tipo_accion_evolutiva (
  tipo_accion_evolutiva_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(60) NOT NULL UNIQUE,
  nombre varchar(150) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

INSERT INTO new_horizons.tipo_accion_evolutiva(codigo, nombre, orden)
VALUES
  ('ATENCION_INICIAL', 'Atención Inicial', 1),
  ('AREA_LEGAL', 'Área Legal', 2),
  ('AREA_PSICOLOGICA', 'Área Psicológica', 3),
  ('AREA_TRABAJO_SOCIAL', 'Área de Trabajo Social', 4),
  ('AREA_MEDICA', 'Área Médica', 5),
  ('AREA_ALBERGUE_TEMPORAL', 'Área de Albergue Temporal', 6),
  ('MUJERES_SEGUIMIENTO', 'Mujeres de Seguimiento', 7),
  ('ACCIONES_MUJERES_SEGUIMIENTO', 'Acciones de Mujeres de Seguimiento', 8),
  ('APOYO_MUJERES_TURNO', 'Apoyo a Mujeres en Horario de Turno', 9),
  ('APOYO_TELEFONICO', 'Apoyo Telefónico', 10),
  ('APOYO_TELEFONICO_TURNO', 'Apoyo Telefónico en Horario de Turno', 11),
  ('REUNION_DISCUSION_PROCESOS', 'Reunión de Discusión de los Procesos', 12),
  ('REUNION_GRUPO_FAMILIAR', 'Reuniones con el Grupo Familiar de las Mujeres', 13),
  ('ACOMPANIAMIENTO', 'Acompañamientos', 14),
  ('REUNION_COORDINADORAS_CAIMU', 'Reunión de Coordinadoras CAIMU', 15),
  ('REUNION_EQUIPO_TRABAJO', 'Reunión con el Equipo de Trabajo', 16),
  ('ACCIONES_ADMINISTRATIVAS', 'Acciones Administrativas', 17),
  ('ESTRATEGIA_INTERVENCION', 'Estrategia de Intervención', 18)
ON CONFLICT (codigo) DO UPDATE
SET nombre = EXCLUDED.nombre, orden = EXCLUDED.orden, activo = true;

ALTER TABLE new_horizons.entrada_evolutiva
  ADD COLUMN IF NOT EXISTS tipo_accion_evolutiva_id bigint
    REFERENCES new_horizons.tipo_accion_evolutiva(tipo_accion_evolutiva_id);
CREATE INDEX IF NOT EXISTS ix_entrada_evolutiva_tipo_accion
  ON new_horizons.entrada_evolutiva(tipo_accion_evolutiva_id, fecha_atencion);

-- 9. Las derivaciones posteriores pertenecen a un formulario de área. Cada una
--    registra si su destino es interno o externo, el destino de catálogo, el
--    motivo y la fecha. No reemplaza la referencia de ingreso de Ficha Inicial.
CREATE TABLE IF NOT EXISTS new_horizons.derivacion_area (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  formulario_id bigint NOT NULL REFERENCES new_horizons.formulario_area(id),
  tipo_destino varchar(10) NOT NULL
    CHECK (tipo_destino IN ('INTERNA', 'EXTERNA')),
  referencia_interna_id bigint
    REFERENCES new_horizons.referencia_interna(referencia_interna_id),
  referencia_externa_id bigint
    REFERENCES new_horizons.referencia_externa(referencia_externa_id),
  motivo text NOT NULL CHECK (length(btrim(motivo)) > 0),
  fecha_derivacion timestamptz NOT NULL,
  registrado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  motivo_cambio text,
  CONSTRAINT ck_derivacion_area_destino CHECK (
    (tipo_destino = 'INTERNA'
      AND referencia_interna_id IS NOT NULL
      AND referencia_externa_id IS NULL)
    OR
    (tipo_destino = 'EXTERNA'
      AND referencia_interna_id IS NULL
      AND referencia_externa_id IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS ix_derivacion_area_formulario_fecha
  ON new_horizons.derivacion_area(formulario_id, fecha_derivacion DESC, id DESC);

-- 10. Las nuevas relaciones operativas mantienen la misma auditoría, control de
--     versión y prohibición de borrado físico que el resto del expediente.
DO $$
DECLARE
  tabla text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'beneficiaria_discapacidad', 'ficha_inicial_motivo_consulta',
    'ficha_inicial_situacion_socioeconomica', 'derivacion_area'
  ] LOOP
    IF to_regclass(format('new_horizons.%I', tabla)) IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = format('new_horizons.%I', tabla)::regclass
          AND tgname = 'versionar' AND NOT tgisinternal
      ) THEN
        EXECUTE format(
          'CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.%I '
          'FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version()', tabla
        );
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = format('new_horizons.%I', tabla)::regclass
          AND tgname = 'auditoria' AND NOT tgisinternal
      ) THEN
        EXECUTE format(
          'CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.%I '
          'FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar()', tabla
        );
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = format('new_horizons.%I', tabla)::regclass
          AND tgname = 'sin_borrado' AND NOT tgisinternal
      ) THEN
        EXECUTE format(
          'CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.%I '
          'FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado()', tabla
        );
      END IF;
    END IF;
  END LOOP;
END $$;

-- El formulario de origen de una derivación no se puede trasladar por edición.
CREATE OR REPLACE FUNCTION new_horizons.proteger_origen_derivacion_area()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.formulario_id IS DISTINCT FROM OLD.formulario_id THEN
    RAISE EXCEPTION 'No se permite trasladar una derivación entre formularios';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS origen_inmutable ON new_horizons.derivacion_area;
CREATE TRIGGER origen_inmutable
  BEFORE UPDATE ON new_horizons.derivacion_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_derivacion_area();

-- Verificación final: las tablas retiradas no permanecen y las nuevas existen.
DO $$
DECLARE
  tabla text;
  trigger_requerido text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'datos_generales_atencion', 'hoja_evolutiva', 'referencia',
    'apoyo_recibido', 'beneficiaria_etnia', 'agresor_agresiones',
    'agresor_objeto', 'ficha_inicial_ref_interna',
    'ficha_inicial_ref_externa'
  ] LOOP
    IF to_regclass(format('new_horizons.%I', tabla)) IS NOT NULL THEN
      RAISE EXCEPTION 'La tabla heredada % continúa presente', tabla;
    END IF;
  END LOOP;
  FOREACH tabla IN ARRAY ARRAY[
    'ficha_inicial_agresion', 'ficha_inicial_objeto_agresion',
    'tipo_accion_evolutiva', 'derivacion_area'
  ] LOOP
    IF to_regclass(format('new_horizons.%I', tabla)) IS NULL THEN
      RAISE EXCEPTION 'No se creó la tabla requerida %', tabla;
    END IF;
  END LOOP;

  -- No se considera terminada la reconstrucción si una tabla relacional queda
  -- sin la misma protección de versión, auditoría y no borrado del expediente.
  FOREACH tabla IN ARRAY ARRAY[
    'beneficiaria_discapacidad', 'ficha_inicial_motivo_consulta',
    'ficha_inicial_situacion_socioeconomica', 'derivacion_area'
  ] LOOP
    FOREACH trigger_requerido IN ARRAY ARRAY['versionar', 'auditoria', 'sin_borrado'] LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgrelid = format('new_horizons.%I', tabla)::regclass
          AND tgname = trigger_requerido
          AND NOT tgisinternal
      ) THEN
        RAISE EXCEPTION 'Falta el trigger % en new_horizons.%', trigger_requerido, tabla;
      END IF;
    END LOOP;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_trigger
    WHERE tgrelid = 'new_horizons.derivacion_area'::regclass
      AND tgname = 'origen_inmutable'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Falta el trigger origen_inmutable en new_horizons.derivacion_area';
  END IF;
END $$;

COMMIT;
