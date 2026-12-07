-- Catálogo de roles requerido por el lote privado de capacitación.
-- No concede permisos ni crea cuentas. Requiere las seis áreas institucionales.
-- Ejecutar con psql:
-- psql ... -v base_objetivo=NOMBRE_BD -f database/seeds/002_roles_capacitacion.sql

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
    RAISE EXCEPTION 'Base incorrecta: se esperaba % y la conexión usa %',
      current_setting('seed.base_objetivo'), current_database();
  END IF;
  IF (
    SELECT count(*) FROM new_horizons.area
    WHERE nombre_area IN (
      'Medicina','Legal','Psicología','Guardería','Trabajo Social','Albergue Temporal'
    )
  ) <> 6 THEN
    RAISE EXCEPTION 'Faltan áreas institucionales o existen nombres inesperados';
  END IF;
END $$;

CREATE TEMP TABLE seed_rol (
  tipo_rol varchar(60) PRIMARY KEY,
  descripcion varchar(20) NOT NULL,
  area_nombre varchar(60)
) ON COMMIT DROP;

INSERT INTO seed_rol(tipo_rol,descripcion,area_nombre) VALUES
  ('administrador_general','Administración',NULL),
  ('directora','Dirección',NULL),
  ('secretaria','Secretaría',NULL),
  ('digitalizador_ficha_inicial','Digitalización',NULL),
  ('medico','Medicina','Medicina'),
  ('psicologo','Psicología','Psicología'),
  ('abogado','Personal legal','Legal'),
  ('trabajador_social','Trabajo Social','Trabajo Social'),
  ('trabajador_albergue','Albergue','Albergue Temporal'),
  ('trabajador_guarderia','Guardería','Guardería'),
  ('coordinador_medicina','Coordinación','Medicina'),
  ('coordinador_psicologia','Coordinación','Psicología'),
  ('coordinador_legal','Coordinación','Legal'),
  ('coordinador_trabajo_social','Coordinación','Trabajo Social'),
  ('coordinador_albergue','Coordinación','Albergue Temporal'),
  ('coordinador_guarderia','Coordinación','Guardería'),
  ('digitalizador_medicina','Digitalización','Medicina'),
  ('digitalizador_psicologia','Digitalización','Psicología'),
  ('digitalizador_legal','Digitalización','Legal'),
  ('digitalizador_trabajo_social','Digitalización','Trabajo Social'),
  ('digitalizador_guarderia','Digitalización','Guardería'),
  ('digitalizador_albergue','Digitalización','Albergue Temporal');

INSERT INTO new_horizons.rol(tipo_rol,descripcion,id_area)
SELECT s.tipo_rol,s.descripcion,a.id_area
FROM seed_rol s
LEFT JOIN new_horizons.area a ON a.nombre_area=s.area_nombre
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.rol r
  WHERE r.tipo_rol=s.tipo_rol
    AND r.id_area IS NOT DISTINCT FROM a.id_area
);

DO $$
DECLARE encontrados integer;
BEGIN
  SELECT count(*) INTO encontrados
  FROM seed_rol s
  JOIN new_horizons.rol r ON r.tipo_rol=s.tipo_rol
  LEFT JOIN new_horizons.area a ON a.id_area=r.id_area
  WHERE a.nombre_area IS NOT DISTINCT FROM s.area_nombre;

  IF encontrados<>22 THEN
    RAISE EXCEPTION 'Catálogo de capacitación incompleto: % de 22 roles',encontrados;
  END IF;
END $$;

COMMIT;

SELECT r.tipo_rol,coalesce(a.nombre_area,'GENERAL') AS area
FROM new_horizons.rol r
LEFT JOIN new_horizons.area a ON a.id_area=r.id_area
WHERE r.tipo_rol IN (
  'administrador_general','directora','secretaria','digitalizador_ficha_inicial',
  'medico','psicologo','abogado','trabajador_social','trabajador_albergue',
  'trabajador_guarderia','coordinador_medicina','coordinador_psicologia',
  'coordinador_legal','coordinador_trabajo_social','coordinador_albergue',
  'coordinador_guarderia','digitalizador_medicina','digitalizador_psicologia',
  'digitalizador_legal','digitalizador_trabajo_social','digitalizador_guarderia',
  'digitalizador_albergue'
)
ORDER BY area,r.tipo_rol;
