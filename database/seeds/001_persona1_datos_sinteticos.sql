-- Datos ficticios para desarrollo y capacitación en una base aislada.
-- No crea cuentas, roles, permisos, documentos de identidad ni credenciales.
-- Ejecutar con psql:
-- psql ... -v base_objetivo=NOMBRE_BD -v actor_usuario=USUARIO -f database/seeds/001_persona1_datos_sinteticos.sql

\if :{?base_objetivo}
\else
  \echo 'Falta -v base_objetivo=NOMBRE_BD'
  \quit 3
\endif

\if :{?actor_usuario}
\else
  \echo 'Falta -v actor_usuario=USUARIO'
  \quit 3
\endif

BEGIN;
SET LOCAL TIME ZONE 'UTC';

SELECT set_config('seed.base_objetivo', :'base_objetivo', true);
SELECT set_config('seed.actor_usuario', :'actor_usuario', true);

DO $$
DECLARE actor_id bigint;
BEGIN
  IF current_database() <> current_setting('seed.base_objetivo') THEN
    RAISE EXCEPTION 'Base incorrecta: se esperaba % y la conexión usa %',
      current_setting('seed.base_objetivo'), current_database();
  END IF;

  SELECT u.id_usuario INTO actor_id
  FROM new_horizons.usuario u
  WHERE lower(u.nombre_usuario) = lower(current_setting('seed.actor_usuario'))
    AND u.activo IS TRUE;

  IF actor_id IS NULL THEN
    RAISE EXCEPTION 'El actor de la semilla no existe o está inactivo';
  END IF;

  PERFORM set_config('new_horizons.actor_id', actor_id::text, true);
  PERFORM set_config(
    'new_horizons.motivo',
    'Carga idempotente de datos sintéticos para pruebas',
    true
  );
END $$;

CREATE TEMP TABLE seed_beneficiaria (
  clave text PRIMARY KEY,
  nombre varchar(60) NOT NULL,
  fecha_nac date,
  sexo varchar(1),
  alfabetismo boolean
) ON COMMIT DROP;

INSERT INTO seed_beneficiaria(clave,nombre,fecha_nac,sexo,alfabetismo) VALUES
  ('SYN-001','Persona Sintética Aurora','1992-02-10','F',true),
  ('SYN-002','Persona Sintética Brisa','1985-07-21','F',true),
  ('SYN-003','Persona Sintética Celeste','1999-11-05','F',false),
  ('SYN-004','Persona Sintética Dalia','2003-04-17','F',true),
  ('SYN-005','Persona Sintética Estrella','1978-09-30','F',NULL);

-- La clave SYN sólo identifica esta semilla; no se persiste como CUI.
INSERT INTO new_horizons.beneficiaria(
  nombre,
  fecha_nac,
  sexo_declarado,
  alfabetismo,
  nacionalidad_declarada
)
SELECT s.nombre,s.fecha_nac,s.sexo,s.alfabetismo,'Dato sintético'
FROM seed_beneficiaria s
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.beneficiaria b
  WHERE b.nombre=s.nombre AND b.fecha_nac IS NOT DISTINCT FROM s.fecha_nac
);

INSERT INTO new_horizons.expediente(beneficiaria_id)
SELECT b.id_beneficiaria
FROM seed_beneficiaria s
JOIN new_horizons.beneficiaria b
  ON b.nombre=s.nombre AND b.fecha_nac IS NOT DISTINCT FROM s.fecha_nac
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.expediente e
  WHERE e.beneficiaria_id=b.id_beneficiaria
);

INSERT INTO new_horizons.ficha_atencion(
  correlativo,lugar,fecha,expediente_id,estado,creado_por_usuario_id,
  tipo,en_gestacion,en_lactancia,sin_referencia_externa
)
SELECT
  'SYN-FI-' || right(s.clave,3),
  'Centro de pruebas',
  timestamptz '2026-01-15 09:00:00 America/Guatemala'
    + ((right(s.clave,3)::integer-1) * interval '1 day'),
  e.id_expediente,
  'BORRADOR',
  current_setting('new_horizons.actor_id')::bigint,
  'INICIAL',false,false,true
FROM seed_beneficiaria s
JOIN new_horizons.beneficiaria b
  ON b.nombre=s.nombre AND b.fecha_nac IS NOT DISTINCT FROM s.fecha_nac
JOIN new_horizons.expediente e ON e.beneficiaria_id=b.id_beneficiaria
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.ficha_atencion f
  WHERE f.correlativo='SYN-FI-' || right(s.clave,3)
);

DO $$
DECLARE beneficiarias integer; expedientes integer; fichas integer;
BEGIN
  SELECT count(*) INTO beneficiarias
  FROM new_horizons.beneficiaria b
  JOIN seed_beneficiaria s
    ON s.nombre=b.nombre AND s.fecha_nac IS NOT DISTINCT FROM b.fecha_nac;

  SELECT count(*) INTO expedientes
  FROM new_horizons.expediente e
  JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
  JOIN seed_beneficiaria s
    ON s.nombre=b.nombre AND s.fecha_nac IS NOT DISTINCT FROM b.fecha_nac;

  SELECT count(*) INTO fichas FROM new_horizons.ficha_atencion
  WHERE correlativo LIKE 'SYN-FI-%';

  IF beneficiarias<>5 OR expedientes<>5 OR fichas<5 THEN
    RAISE EXCEPTION
      'Semilla incompleta: beneficiarias %, expedientes %, fichas %',
      beneficiarias,expedientes,fichas;
  END IF;
END $$;

COMMIT;

SELECT count(*) AS fichas_sinteticas,min(fecha) AS primera_fecha,max(fecha) AS ultima_fecha
FROM new_horizons.ficha_atencion
WHERE correlativo LIKE 'SYN-FI-%';
