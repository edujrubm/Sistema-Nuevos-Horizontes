BEGIN;

CREATE TABLE new_horizons.limite_solicitudes_publicas (
    tipo_operacion VARCHAR(40) NOT NULL,

    identificador_origen VARCHAR(64) NOT NULL,

    solicitudes INTEGER NOT NULL DEFAULT 0,

    ventana_iniciada_en TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    ultimo_intento_en TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_limite_solicitudes_publicas
        PRIMARY KEY (
            tipo_operacion,
            identificador_origen
        ),

    CONSTRAINT chk_limite_solicitudes_cantidad
        CHECK (solicitudes >= 0),

    CONSTRAINT chk_limite_solicitudes_origen
        CHECK (
            identificador_origen ~ '^[0-9a-f]{64}$'
        ),

    CONSTRAINT chk_limite_solicitudes_fechas
        CHECK (
            ultimo_intento_en >= ventana_iniciada_en
        )
);

COMMENT ON TABLE new_horizons.limite_solicitudes_publicas IS
'Control de frecuencia de solicitudes públicas del módulo de Seguridad.';

COMMENT ON COLUMN new_horizons.limite_solicitudes_publicas.identificador_origen IS
'Identificador HMAC-SHA256 del origen de la solicitud. No almacena direcciones IP directamente.';

COMMIT;
