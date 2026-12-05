BEGIN;

CREATE TABLE new_horizons.verificacion_correo (
    id_verificacion UUID PRIMARY KEY,

    id_usuario BIGINT NOT NULL
        REFERENCES new_horizons.usuario(id_usuario),

    correo_electronico VARCHAR(254) NOT NULL,

    token_hash VARCHAR(64) NOT NULL UNIQUE,

    creado_en TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    expira_en TIMESTAMPTZ NOT NULL,

    utilizado_en TIMESTAMPTZ,

    CONSTRAINT chk_verificacion_correo_fechas
        CHECK (expira_en > creado_en),

    CONSTRAINT chk_verificacion_correo_token
        CHECK (token_hash ~ '^[0-9a-f]{64}$'),

    CONSTRAINT chk_verificacion_correo_uso
        CHECK (
            utilizado_en IS NULL
            OR utilizado_en >= creado_en
        )
);

CREATE INDEX idx_verificacion_correo_usuario
ON new_horizons.verificacion_correo (
    id_usuario,
    expira_en
);

COMMENT ON TABLE new_horizons.verificacion_correo IS
'Solicitudes temporales de verificación de direcciones de correo electrónico.';

COMMIT;
