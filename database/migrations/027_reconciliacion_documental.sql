-- =========================================================
-- NUEVOS HORIZONTES
-- MIGRACIÓN 027: RECONCILIACIÓN DOCUMENTAL
-- =========================================================
--
-- Reproduce las reglas documentales vigentes sin recuperar
-- el flujo de revisión eliminado por la migración 024.
--
-- Compatible con:
-- 1. Esquemas parcialmente actualizados.
-- 2. Esquemas posteriores a las migraciones 009 y 024.
-- 3. La base local que ya contiene estos ajustes.
--
-- No modifica documentos existentes ni borra registros.
-- Requiere revisión previa de datos y respaldo.
-- =========================================================

BEGIN;

-- =========================================================
-- 1. COLUMNAS DOCUMENTALES
-- =========================================================

ALTER TABLE new_horizons.documento_area
    ADD COLUMN IF NOT EXISTS fecha_documento date,
    ADD COLUMN IF NOT EXISTS descripcion text,
    ADD COLUMN IF NOT EXISTS nombre_documento text,
    ADD COLUMN IF NOT EXISTS version_registro integer NOT NULL DEFAULT 1;

-- =========================================================
-- 2. RESTRICCIONES
-- =========================================================

DO $$
BEGIN

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname = 'ck_documento_pdf_local'
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT ck_documento_pdf_local
            CHECK (mime = 'application/pdf');
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname = 'ck_documento_limite_local'
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT ck_documento_limite_local
            CHECK (tamano_bytes <= 20971520);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname = 'uq_documento_sucesor_local'
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT uq_documento_sucesor_local
            UNIQUE (documento_anterior_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname = 'uq_documento_form_local'
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT uq_documento_form_local
            UNIQUE (id, formulario_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname = 'fk_documento_previo_mismo_form'
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT fk_documento_previo_mismo_form
            FOREIGN KEY (documento_anterior_id, formulario_id)
            REFERENCES new_horizons.documento_area(id, formulario_id);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname IN (
              'ck_documento_nombre_local',
              'documento_area_nombre_documento_check'
          )
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT ck_documento_nombre_local
            CHECK (
                nombre_documento IS NULL
                OR length(btrim(nombre_documento)) > 0
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'new_horizons.documento_area'::regclass
          AND conname IN (
              'ck_documento_version_registro_local',
              'documento_area_version_registro_check'
          )
    ) THEN
        ALTER TABLE new_horizons.documento_area
            ADD CONSTRAINT ck_documento_version_registro_local
            CHECK (version_registro > 0);
    END IF;

END $$;

-- =========================================================
-- 3. PROTECCIÓN DE VERSIONES Y CONTENIDO
-- =========================================================

CREATE OR REPLACE FUNCTION new_horizons.local_proteger_documento()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    previo new_horizons.documento_area%ROWTYPE;
BEGIN

    IF TG_OP = 'UPDATE' THEN

        IF (
            NEW.formulario_id,
            NEW.objeto_privado,
            NEW.mime,
            NEW.tamano_bytes,
            NEW.sha256,
            NEW.version_documento,
            NEW.documento_anterior_id,
            NEW.cargado_por,
            NEW.cargado_en
        ) IS DISTINCT FROM (
            OLD.formulario_id,
            OLD.objeto_privado,
            OLD.mime,
            OLD.tamano_bytes,
            OLD.sha256,
            OLD.version_documento,
            OLD.documento_anterior_id,
            OLD.cargado_por,
            OLD.cargado_en
        ) THEN
            RAISE EXCEPTION 'Contenido documental inmutable';
        END IF;

        NEW.version_registro := OLD.version_registro + 1;

    ELSIF TG_OP = 'INSERT' THEN

        IF NEW.documento_anterior_id IS NULL THEN

            IF NEW.version_documento <> 1 THEN
                RAISE EXCEPTION 'Primera versión documental inválida';
            END IF;

        ELSE

            SELECT *
            INTO previo
            FROM new_horizons.documento_area
            WHERE id = NEW.documento_anterior_id
            FOR UPDATE;

            IF NOT FOUND
               OR previo.formulario_id <> NEW.formulario_id
               OR previo.anulado_en IS NOT NULL
               OR NEW.version_documento <> previo.version_documento + 1
            THEN
                RAISE EXCEPTION 'Cadena documental incompatible';
            END IF;

        END IF;

    END IF;

    RETURN NEW;

END;
$$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_trigger
        WHERE tgrelid = 'new_horizons.documento_area'::regclass
          AND tgname = 'local_documento_reglas'
          AND NOT tgisinternal
    ) THEN

        CREATE TRIGGER local_documento_reglas
        BEFORE INSERT OR UPDATE
        ON new_horizons.documento_area
        FOR EACH ROW
        EXECUTE FUNCTION new_horizons.local_proteger_documento();

    END IF;
END $$;

-- =========================================================
-- 4. CONVERSIÓN SEGURA DE IDENTIFICADORES BIGINT A JSON
-- =========================================================

CREATE OR REPLACE FUNCTION new_horizons.local_json_seguro(j jsonb)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT jsonb_object_agg(
        key,
        CASE
            WHEN (
                key = 'id'
                OR key LIKE '%\_id' ESCAPE '\'
            )
            AND value <> 'null'::jsonb
            THEN to_jsonb(value #>> '{}')
            ELSE value
        END
    )
    FROM jsonb_each(j);
$$;

COMMIT;