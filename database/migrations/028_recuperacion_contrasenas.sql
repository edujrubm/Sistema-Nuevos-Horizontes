BEGIN;

-- Correo electrónico asociado a cada cuenta.
ALTER TABLE new_horizons.usuario
ADD COLUMN correo_electronico VARCHAR(254);

-- Fecha de verificación del correo.
ALTER TABLE new_horizons.usuario
ADD COLUMN correo_verificado_en TIMESTAMPTZ;

-- Evitar correos duplicados, ignorando mayúsculas.
CREATE UNIQUE INDEX uq_usuario_correo_electronico
ON new_horizons.usuario (LOWER(correo_electronico))
WHERE correo_electronico IS NOT NULL;

-- Tokens de recuperación de contraseña.
CREATE TABLE new_horizons.recuperacion_contrasena (
    id_recuperacion UUID PRIMARY KEY,

    id_usuario BIGINT NOT NULL
        REFERENCES new_horizons.usuario(id_usuario),

    token_hash VARCHAR(64) NOT NULL UNIQUE,

    creado_en TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    expira_en TIMESTAMPTZ NOT NULL,

    utilizado_en TIMESTAMPTZ,

    CONSTRAINT chk_recuperacion_fechas
        CHECK (expira_en > creado_en),

    CONSTRAINT chk_recuperacion_uso
        CHECK (
            utilizado_en IS NULL
            OR utilizado_en >= creado_en
        ),

    CONSTRAINT chk_recuperacion_token_hash
        CHECK (token_hash ~ '^[0-9a-f]{64}$')
);

-- Facilitar la consulta de solicitudes por usuario.
CREATE INDEX idx_recuperacion_usuario
ON new_horizons.recuperacion_contrasena (
    id_usuario,
    expira_en
);

COMMENT ON TABLE new_horizons.recuperacion_contrasena IS
'Solicitudes de recuperación de contraseña mediante tokens temporales de un solo uso.';

COMMIT;
