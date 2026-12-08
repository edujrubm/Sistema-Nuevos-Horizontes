-- Datos ficticios para desarrollo y capacitación en una base aislada.
-- No crea cuentas, roles, permisos ni credenciales. Los documentos son ficticios.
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
  ('SYN-005','Persona Sintética Estrella','1978-09-30','F',true);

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

-- Los nombres técnicos permiten recuperar los datos relacionados sin utilizar
-- identificadores fijos de catálogo ni confundirlos con datos institucionales.
INSERT INTO new_horizons.lugar_ocupacion(nombre,direccion,telefono,persona_contacto,cargo_persona_contacto)
SELECT 'Ocupación sintética ' || s.clave,'Dirección ficticia ' || s.clave,
  '0000-0000','Contacto ficticio','Responsable ficticio'
FROM seed_beneficiaria s
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.lugar_ocupacion l WHERE l.nombre='Ocupación sintética ' || s.clave);

INSERT INTO new_horizons.residencia(direccion_actual,num_casa,num_celular,direccion_alternativa,
  persona_enlace,relacion_persona_enlace,urbano,municipio_residencia_id,
  telefono_casa,telefono_persona_enlace,celular_persona_enlace)
SELECT 'Residencia ficticia ' || s.clave,right(s.clave,3),'0000-0000',
  'Dirección alternativa ficticia ' || s.clave,'Enlace ficticio','Amistad',true,
  (SELECT municipio_id FROM new_horizons.municipio WHERE nombre='Mixco' LIMIT 1),
  '0000-0000','0000-0000','0000-0000'
FROM seed_beneficiaria s
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.residencia r WHERE r.direccion_actual='Residencia ficticia ' || s.clave);

UPDATE new_horizons.beneficiaria b SET
  alfabetismo=s.alfabetismo, enfermedad_permanente=true,
  nombre_enfermedad='Condición ficticia',tipo_tratamiento='Tratamiento ficticio',
  otros_padecimientos='Padecimiento ficticio',
  lugar_ocupacion_id=(SELECT lugar_ocupacion_id FROM new_horizons.lugar_ocupacion WHERE nombre='Ocupación sintética ' || s.clave),
  residencia_id=(SELECT id_residencia FROM new_horizons.residencia WHERE direccion_actual='Residencia ficticia ' || s.clave),
  estado_civil_id=(SELECT estado_civil_id FROM new_horizons.estado_civil WHERE nombre='Soltera'),
  ocupacion_id=(SELECT ocupacion_id FROM new_horizons.ocupacion WHERE nombre='Mesera'),
  nivel_estudio_id=(SELECT nivel_estudio_id FROM new_horizons.nivel_estudio WHERE nombre='Universidad completa'),
  etnia_id=(SELECT etnia_id FROM new_horizons.etnia WHERE nombre='Mestiza'),
  nacionalidad_pais_id=(SELECT pais_id FROM new_horizons.pais WHERE nombre='Guatemala'),
  municipio_origen_id=(SELECT municipio_id FROM new_horizons.municipio WHERE nombre='Quetzaltenango' LIMIT 1),
  estudia_actualmente=false
FROM seed_beneficiaria s
WHERE b.nombre=s.nombre AND b.fecha_nac=s.fecha_nac
  AND b.residencia_id IS NULL;

INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero,pais_emisor_id)
SELECT b.id_beneficiaria,'DPI_CUI','0000000000' || right(s.clave,3),
  (SELECT pais_id FROM new_horizons.pais WHERE nombre='Guatemala')
FROM seed_beneficiaria s JOIN new_horizons.beneficiaria b ON b.nombre=s.nombre AND b.fecha_nac=s.fecha_nac
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.documento_identificacion_beneficiaria d
  WHERE d.beneficiaria_id=b.id_beneficiaria AND d.tipo_documento='DPI_CUI');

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

-- La fotografía conserva los datos declarados en la atención inicial.
INSERT INTO new_horizons.ficha_atencion_foto_demografica(
  ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,
  estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,
  nacionalidad_pais_id,municipio_origen_id,municipio_residencia_id,
  tipo_documento_atencion,documento_identificacion_atencion
)
SELECT f.id_ficha_atencion,b.nombre,b.nacionalidad_declarada,b.fecha_nac,
  b.estado_civil_id,b.nivel_estudio_id,b.alfabetismo,b.ocupacion_id,b.etnia_id,
  b.nacionalidad_pais_id,b.municipio_origen_id,r.municipio_residencia_id,
  d.tipo_documento,d.numero
FROM seed_beneficiaria s
JOIN new_horizons.beneficiaria b ON b.nombre=s.nombre AND b.fecha_nac=s.fecha_nac
JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
JOIN new_horizons.documento_identificacion_beneficiaria d
  ON d.beneficiaria_id=b.id_beneficiaria AND d.tipo_documento='DPI_CUI'
JOIN new_horizons.ficha_atencion f ON f.correlativo='SYN-FI-' || right(s.clave,3)
WHERE f.estado='BORRADOR'
  AND f.creado_por_usuario_id=current_setting('new_horizons.actor_id')::bigint
  AND NOT EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica foto
    WHERE foto.ficha_atencion_id=f.id_ficha_atencion);

-- El esquema consolidado permite únicamente estas narrativas en JSON; los
-- datos estructurados deben registrarse en sus propias tablas.
INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
SELECT f.id_ficha_atencion, seccion.nombre,
  jsonb_build_object(seccion.campo, seccion.valor || ' ' || s.clave || '.')
FROM seed_beneficiaria s
JOIN new_horizons.ficha_atencion f
  ON f.correlativo='SYN-FI-' || right(s.clave,3)
CROSS JOIN (VALUES
  ('identificacion','observacionesIdentificacion','Identificación ficticia de prueba'),
  ('motivo-consulta','relato','Motivo de consulta ficticio para pruebas'),
  ('analisis-riesgo','analisis','Análisis ficticio para pruebas'),
  ('plan-seguridad','plan','Plan de seguridad ficticio para pruebas'),
  ('entrevista-inicial','detalle','Entrevista ficticia para pruebas'),
  ('observaciones','detalle','Observaciones ficticias para pruebas')
) AS seccion(nombre,campo,valor)
WHERE f.estado='BORRADOR'
  AND f.creado_por_usuario_id=current_setting('new_horizons.actor_id')::bigint
  AND NOT EXISTS (
    SELECT 1 FROM new_horizons.ficha_atencion_seccion existente
    WHERE existente.ficha_atencion_id=f.id_ficha_atencion
      AND existente.seccion=seccion.nombre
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
