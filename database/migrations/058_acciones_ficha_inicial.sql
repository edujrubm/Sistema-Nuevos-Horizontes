BEGIN;
ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN acciones_iniciales text[] NOT NULL DEFAULT '{}',
  ADD COLUMN otra_accion_inicial text,
  ADD CHECK (('OTRA' = ANY(acciones_iniciales)) = (nullif(btrim(otra_accion_inicial), '') IS NOT NULL));
COMMIT;
