-- =====================================================
-- NUEVOS HORIZONTES
-- MIGRACIÓN 025: ÁREA ALBERGUE
-- =====================================================
--
-- Objetivo:
-- Registrar Albergue como área institucional y
-- asociar los roles correspondientes.
--
-- No modifica las asignaciones de expedientes.
-- =====================================================

BEGIN;

-- 1. Registrar el área si todavía no existe.

INSERT INTO new_horizons.area (nombre_area)
SELECT 'Albergue'
WHERE NOT EXISTS (
    SELECT 1
    FROM new_horizons.area
    WHERE LOWER(nombre_area) = 'albergue'
);

-- 2. Asociar los roles con el área.

UPDATE new_horizons.rol
SET id_area = (
    SELECT id_area
    FROM new_horizons.area
    WHERE LOWER(nombre_area) = 'albergue'
)
WHERE tipo_rol IN (
    'coordinador_albergue',
    'trabajador_albergue'
)
AND id_area IS DISTINCT FROM (
    SELECT id_area
    FROM new_horizons.area
    WHERE LOWER(nombre_area) = 'albergue'
);

COMMIT;