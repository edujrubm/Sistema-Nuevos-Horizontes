-- =========================================================
-- NUEVOS HORIZONTES
-- MIGRACIÓN 029: AUTORIZACIONES DE FICHA INICIAL
-- =========================================================

BEGIN;

-- =========================================================
-- 1. COORDINACIÓN DE USUARIOS SIN ÁREA
-- =========================================================

CREATE TABLE IF NOT EXISTS new_horizons.coordinacion_usuario (
    id_coordinacion bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    usuario_id bigint NOT NULL
        REFERENCES new_horizons.usuario(id_usuario),

    area_id bigint NOT NULL
        REFERENCES new_horizons.area(id_area),

    asignado_por bigint NOT NULL
        REFERENCES new_horizons.usuario(id_usuario),

    asignado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    revocado_en timestamptz,

    CONSTRAINT ck_coordinacion_fechas
        CHECK (
            revocado_en IS NULL
            OR revocado_en >= asignado_en
        )
);

-- Un usuario no puede tener dos coordinaciones activas.
CREATE UNIQUE INDEX IF NOT EXISTS uq_coordinacion_usuario_activa
ON new_horizons.coordinacion_usuario(usuario_id)
WHERE revocado_en IS NULL;

-- =========================================================
-- 2. SOLICITUDES DE MODIFICACIÓN DE FICHA INICIAL
-- =========================================================

CREATE TABLE IF NOT EXISTS new_horizons.autorizacion_modificacion_ficha (
    id_autorizacion bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    ficha_inicial_id bigint NOT NULL
        REFERENCES new_horizons.ficha_inicial(id_ficha_inicial),

    version_ficha integer NOT NULL,

    solicitante_usuario_id bigint NOT NULL
        REFERENCES new_horizons.usuario(id_usuario),

    area_id bigint NOT NULL
        REFERENCES new_horizons.area(id_area),

    motivo_solicitud text NOT NULL,

    estado varchar(20) NOT NULL DEFAULT 'PENDIENTE',

    solicitado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,

    resuelto_por_usuario_id bigint
        REFERENCES new_horizons.usuario(id_usuario),

    resuelto_en timestamptz,

    motivo_resolucion text,

    consumido_en timestamptz,

    CONSTRAINT ck_autorizacion_estado
        CHECK (
            estado IN (
                'PENDIENTE',
                'APROBADA',
                'RECHAZADA',
                'CONSUMIDA'
            )
        ),

    CONSTRAINT ck_autorizacion_version
        CHECK (version_ficha > 0),

    CONSTRAINT ck_autorizacion_motivo
        CHECK (length(btrim(motivo_solicitud)) > 0),

    CONSTRAINT ck_autorizacion_resolucion
        CHECK (
            (
                estado = 'PENDIENTE'
                AND resuelto_por_usuario_id IS NULL
                AND resuelto_en IS NULL
                AND motivo_resolucion IS NULL
            )
            OR
            (
                estado IN ('APROBADA', 'RECHAZADA', 'CONSUMIDA')
                AND resuelto_por_usuario_id IS NOT NULL
                AND resuelto_en IS NOT NULL
                AND motivo_resolucion IS NOT NULL
                AND length(btrim(motivo_resolucion)) > 0
            )
        ),

    CONSTRAINT ck_autorizacion_consumo
        CHECK (
            (estado = 'CONSUMIDA' AND consumido_en IS NOT NULL)
            OR
            (estado <> 'CONSUMIDA' AND consumido_en IS NULL)
        )
);

-- Impedir solicitudes pendientes duplicadas.
CREATE UNIQUE INDEX IF NOT EXISTS uq_autorizacion_ficha_pendiente
ON new_horizons.autorizacion_modificacion_ficha (
    ficha_inicial_id,
    solicitante_usuario_id
)
WHERE estado IN ('PENDIENTE', 'APROBADA');

CREATE INDEX IF NOT EXISTS idx_autorizacion_ficha_estado
ON new_horizons.autorizacion_modificacion_ficha (
    ficha_inicial_id,
    estado
);

CREATE INDEX IF NOT EXISTS idx_autorizacion_area_estado
ON new_horizons.autorizacion_modificacion_ficha (
    area_id,
    estado
);

COMMIT;
