-- D-23 (2026-12-08): opciones de período de agresión confirmadas por el equipo.
-- Conserva claves, opciones y datos históricos; incorpora sólo nombres ausentes.
BEGIN;
INSERT INTO new_horizons.duracion_agresion(nombre)
SELECT opcion.nombre
FROM (VALUES ('Varios días'), ('Varios meses'), ('Varios años'), ('Otro')) AS opcion(nombre)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.duracion_agresion existente WHERE existente.nombre=opcion.nombre
);
COMMIT;
