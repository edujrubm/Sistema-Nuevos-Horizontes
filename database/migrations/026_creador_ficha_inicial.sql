-- =====================================================
-- NUEVOS HORIZONTES
-- MIGRACIÓN 026: CREADOR DE FICHA INICIAL
-- =====================================================
-- Registra al usuario que creó originalmente cada ficha.
-- No modifica los estados de las fichas existentes.
-- =====================================================

BEGIN;

ALTER TABLE new_horizons.ficha_inicial
ADD COLUMN IF NOT EXISTS creado_por_usuario_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_ficha_inicial_usuario_creador'
          AND conrelid = 'new_horizons.ficha_inicial'::regclass
    ) THEN
        ALTER TABLE new_horizons.ficha_inicial
        ADD CONSTRAINT fk_ficha_inicial_usuario_creador
        FOREIGN KEY (creado_por_usuario_id)
        REFERENCES new_horizons.usuario(id_usuario);
    END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_ficha_inicial_usuario_creador
ON new_horizons.ficha_inicial(creado_por_usuario_id);

COMMENT ON COLUMN new_horizons.ficha_inicial.creado_por_usuario_id IS
'Usuario que registró originalmente la ficha inicial. No representa necesariamente al profesional responsable de la entrevista.';

COMMIT;