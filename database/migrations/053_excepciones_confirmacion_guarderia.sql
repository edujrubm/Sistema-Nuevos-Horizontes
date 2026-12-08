BEGIN;
ALTER TABLE new_horizons.ficha_guarderia
  ADD COLUMN excepcion_datos_madre text CHECK (excepcion_datos_madre IN ('No aplica', 'No disponible')),
  ADD COLUMN excepcion_datos_padre text CHECK (excepcion_datos_padre IN ('No aplica', 'No disponible')),
  ADD COLUMN excepcion_escolaridad text CHECK (excepcion_escolaridad IN ('No aplica', 'No disponible'));
COMMIT;
