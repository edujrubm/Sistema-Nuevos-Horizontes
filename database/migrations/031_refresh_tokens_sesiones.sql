BEGIN;

ALTER TABLE new_horizons.sesion_usuario
ADD COLUMN IF NOT EXISTS refresh_token_hash VARCHAR(64);

COMMENT ON COLUMN new_horizons.sesion_usuario.refresh_token_hash IS
'Hash SHA-256 del refresh token vigente de la sesión. Se reemplaza en cada renovación.';

ALTER TABLE new_horizons.sesion_usuario
ADD CONSTRAINT chk_sesion_refresh_token_hash
CHECK (
    refresh_token_hash IS NULL
    OR refresh_token_hash ~ '^[0-9a-f]{64}$'
);

COMMIT;
