-- Regla confirmada el 2026-12-08: descarga del área y Dirección global.
-- Solo prepara capacidades; el servidor debe comprobar caso y ámbito efectivo.
-- Ejecución manual, nunca desde el inicio de la aplicación.
\if :{?base_objetivo}
\else
  \echo 'Falta -v base_objetivo=NOMBRE_BD'
  \quit 3
\endif

BEGIN;
SELECT set_config('seed.base_objetivo', :'base_objetivo', true);
DO $$
BEGIN
  IF current_database() <> current_setting('seed.base_objetivo') THEN
    RAISE EXCEPTION 'Base incorrecta';
  END IF;
END $$;

INSERT INTO new_horizons.permisos(tipo_permisos)
SELECT 'descargar' WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.permisos WHERE tipo_permisos='descargar'
);
INSERT INTO new_horizons.recursos(tipo_recursos)
SELECT recurso FROM (VALUES ('documentos_area'),('documentos_todas_areas')) v(recurso)
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.recursos r WHERE r.tipo_recursos=v.recurso);

INSERT INTO new_horizons.rol_permisos_por_recurso(id_rol,id_permisos,id_recursos)
SELECT r.id_rol,p.id_permisos,re.id_recursos
FROM new_horizons.rol r
JOIN new_horizons.permisos p ON p.tipo_permisos='descargar'
JOIN new_horizons.recursos re ON re.tipo_recursos=CASE
  WHEN r.tipo_rol='directora' THEN 'documentos_todas_areas'
  ELSE 'documentos_area' END
WHERE r.id_area IS NOT NULL OR r.tipo_rol='directora'
ON CONFLICT(id_rol,id_permisos,id_recursos) DO NOTHING;
COMMIT;
