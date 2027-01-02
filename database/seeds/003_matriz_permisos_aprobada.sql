-- Capacidades estáticas aprobadas para los roles institucionales.
-- El backend todavía debe comprobar ámbito, caso, autoría, referencia, estado,
-- vigencia y autorización personal de corrección en cada operación.
-- Ejecutar con psql:
-- psql ... -v base_objetivo=NOMBRE_BD -f database/seeds/003_matriz_permisos_aprobada.sql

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
      current_setting('seed.base_objetivo'),current_database();
  END IF;
  IF (SELECT count(*) FROM new_horizons.rol)<22 THEN
    RAISE EXCEPTION 'Debe cargar primero el catálogo completo de roles';
  END IF;
END $$;

CREATE TEMP TABLE seed_capacidad (
  tipo_rol varchar(60) NOT NULL,
  accion varchar(20) NOT NULL,
  recurso varchar(40) NOT NULL,
  PRIMARY KEY(tipo_rol,accion,recurso)
) ON COMMIT DROP;

-- Dirección General: lectura, impresión y reportería institucional.
INSERT INTO seed_capacidad VALUES
  ('directora','consultar','expediente_completo'),
  ('directora','imprimir','expediente_completo'),
  ('directora','consultar','reportes_institucionales'),
  ('directora','imprimir','reportes_institucionales'),
  ('directora','exportar','reportes_institucionales');

-- Administración General: administración sin acceso clínico ordinario.
INSERT INTO seed_capacidad VALUES
  ('administrador_general','crear','usuarios'),
  ('administrador_general','habilitar','usuarios'),
  ('administrador_general','inhabilitar','usuarios'),
  ('administrador_general','restablecer','usuarios'),
  ('administrador_general','restablecer','segundo_factor'),
  ('administrador_general','asignar','roles_ambitos'),
  ('administrador_general','gestionar','vigencias_asignacion'),
  ('administrador_general','gestionar','categorias_aprobadas'),
  ('administrador_general','consultar','auditoria_administrativa'),
  ('administrador_general','revelar_con_motivo','auditoria_contenido'),
  ('administrador_general','consultar','historial_accesos'),
  ('administrador_general','inactivar','expedientes'),
  ('administrador_general','restaurar','expedientes'),
  ('administrador_general','consultar','reportes_institucionales'),
  ('administrador_general','imprimir','reportes_institucionales'),
  ('administrador_general','exportar','reportes_institucionales');

-- Coordinaciones clínicas, Legal y Trabajo Social.
INSERT INTO seed_capacidad
SELECT rol,accion,recurso
FROM unnest(ARRAY[
  'coordinador_medicina','coordinador_psicologia',
  'coordinador_legal','coordinador_trabajo_social'
]) rol
CROSS JOIN (VALUES
  ('consultar','perfil_compartido'),
  ('crear','ficha_inicial'),('confirmar','ficha_inicial'),
  ('consultar','fichas_area'),('gestionar','fichas_area'),
  ('consultar','evolucion_area'),('gestionar','evolucion_area'),
  ('consultar','documentos_area'),('gestionar','documentos_area'),
  ('recibir','referencias'),('asignar','referencias'),
  ('aprobar','correcciones'),('revocar','correcciones'),
  ('anular','registros_area'),('restituir','registros_area'),
  ('consultar','reportes_area'),('exportar','reportes_area')
) capacidad(accion,recurso);

-- Profesionales de atención por área.
INSERT INTO seed_capacidad
SELECT rol,accion,recurso
FROM (VALUES
  ('medico','fichas_medicas','documentos_medicos','evolucion_medica'),
  ('psicologo','fichas_psicologicas','documentos_psicologicos','evolucion_psicologica'),
  ('abogado','fichas_legales','documentos_legales','evolucion_legal'),
  ('trabajador_social','fichas_sociales','documentos_sociales','evolucion_social')
) r(rol,fichas,documentos,evolucion)
CROSS JOIN LATERAL (VALUES
  ('consultar','perfil_compartido'),
  ('crear','ficha_inicial'),('confirmar','ficha_inicial'),
  ('consultar',r.fichas),('gestionar',r.fichas),
  ('consultar',r.documentos),('gestionar',r.documentos),
  ('consultar',r.evolucion),('gestionar',r.evolucion),
  ('solicitar_correccion','correcciones'),('corregir','registros_area')
) capacidad(accion,recurso);

INSERT INTO seed_capacidad VALUES
  ('medico','consultar','datos_infantiles'),
  ('medico','registrar','datos_infantiles'),
  ('psicologo','consultar','datos_infantiles'),
  ('psicologo','registrar','datos_infantiles'),
  ('abogado','gestionar','referencias');

-- Albergue no recibe capacidades documentales.
INSERT INTO seed_capacidad VALUES
  ('coordinador_albergue','consultar','perfil_compartido'),
  ('coordinador_albergue','crear','ficha_inicial'),
  ('coordinador_albergue','confirmar','ficha_inicial'),
  ('coordinador_albergue','consultar','fichas_area'),
  ('coordinador_albergue','gestionar','estancias_albergue'),
  ('coordinador_albergue','gestionar','movimientos_albergue'),
  ('coordinador_albergue','consultar','movimientos_albergue'),
  ('coordinador_albergue','registrar','nacimientos_albergue'),
  ('coordinador_albergue','gestionar','evolucion_albergue'),
  ('coordinador_albergue','confirmar_egreso','estancias_albergue'),
  ('coordinador_albergue','aprobar','correcciones'),
  ('coordinador_albergue','revocar','correcciones'),
  ('coordinador_albergue','consultar','reportes_area'),
  ('coordinador_albergue','exportar','reportes_area'),
  ('trabajador_albergue','consultar','perfil_compartido'),
  ('trabajador_albergue','crear','ficha_inicial'),
  ('trabajador_albergue','confirmar','ficha_inicial'),
  ('trabajador_albergue','gestionar','estancias_albergue'),
  ('trabajador_albergue','consultar','movimientos_albergue'),
  ('trabajador_albergue','registrar','ingresos_albergue'),
  ('trabajador_albergue','registrar','movimientos_albergue'),
  ('trabajador_albergue','registrar','nacimientos_albergue'),
  ('trabajador_albergue','registrar','evolucion_albergue'),
  ('trabajador_albergue','consultar','estancias_asignadas'),
  ('trabajador_albergue','solicitar_correccion','correcciones');

-- Secretaría y Guardería.
INSERT INTO seed_capacidad VALUES
  ('secretaria','consultar','perfil_compartido'),
  ('secretaria','crear','ficha_inicial'),
  ('secretaria','confirmar','ficha_inicial'),
  ('coordinador_guarderia','consultar','perfil_compartido'),
  ('coordinador_guarderia','crear','ficha_inicial'),
  ('coordinador_guarderia','confirmar','ficha_inicial'),
  ('coordinador_guarderia','consultar','fichas_area'),
  ('coordinador_guarderia','crear','fichas_guarderia'),
  ('coordinador_guarderia','editar','fichas_guarderia'),
  ('coordinador_guarderia','confirmar','fichas_guarderia'),
  ('coordinador_guarderia','inscribir','datos_infantiles'),
  ('coordinador_guarderia','gestionar','responsables_guarderia'),
  ('coordinador_guarderia','consultar','cui_responsables'),
  ('coordinador_guarderia','aprobar','correcciones'),
  ('coordinador_guarderia','revocar','correcciones'),
  ('coordinador_guarderia','consultar','reportes_area'),
  ('trabajador_guarderia','consultar','perfil_compartido'),
  ('trabajador_guarderia','crear','ficha_inicial'),
  ('trabajador_guarderia','crear','fichas_guarderia'),
  ('trabajador_guarderia','editar','fichas_guarderia'),
  ('trabajador_guarderia','confirmar','fichas_guarderia'),
  ('trabajador_guarderia','inscribir','datos_infantiles'),
  ('trabajador_guarderia','gestionar','responsables_guarderia'),
  ('trabajador_guarderia','consultar','responsables_guarderia'),
  ('trabajador_guarderia','consultar','cui_responsables');

-- Digitalización: el backend debe limitar a registros migrados por la cuenta,
-- ámbito vigente y sesiones no vencidas.
INSERT INTO seed_capacidad VALUES
  ('digitalizador_ficha_inicial','migrar','ficha_inicial'),
  ('digitalizador_ficha_inicial','editar','registros_migrados'),
  ('digitalizador_ficha_inicial','confirmar','registros_migrados'),
  ('digitalizador_ficha_inicial','consultar','capturas_propias'),
  ('digitalizador_ficha_inicial','solicitar_correccion','correcciones');

INSERT INTO seed_capacidad
SELECT rol,accion,recurso
FROM unnest(ARRAY[
  'digitalizador_medicina','digitalizador_psicologia','digitalizador_legal',
  'digitalizador_trabajo_social','digitalizador_guarderia','digitalizador_albergue'
]) rol
CROSS JOIN (VALUES
  ('migrar','registros_area'),('editar','registros_migrados'),
  ('confirmar','registros_migrados'),('consultar','capturas_propias'),
  ('solicitar_correccion','correcciones')
) capacidad(accion,recurso);

INSERT INTO new_horizons.permisos(tipo_permisos)
SELECT DISTINCT accion FROM seed_capacidad s
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.permisos p WHERE p.tipo_permisos=s.accion
);

INSERT INTO new_horizons.recursos(tipo_recursos)
SELECT DISTINCT recurso FROM seed_capacidad s
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.recursos r WHERE r.tipo_recursos=s.recurso
);

INSERT INTO new_horizons.rol_permisos_por_recurso(id_rol,id_permisos,id_recursos)
SELECT r.id_rol,p.id_permisos,re.id_recursos
FROM seed_capacidad s
JOIN new_horizons.rol r ON r.tipo_rol=s.tipo_rol
JOIN new_horizons.permisos p ON p.tipo_permisos=s.accion
JOIN new_horizons.recursos re ON re.tipo_recursos=s.recurso
ON CONFLICT(id_rol,id_permisos,id_recursos) DO NOTHING;

DO $$
DECLARE esperadas integer; instaladas integer;
BEGIN
  SELECT count(*) INTO esperadas FROM seed_capacidad;
  SELECT count(*) INTO instaladas
  FROM seed_capacidad s
  JOIN new_horizons.rol r ON r.tipo_rol=s.tipo_rol
  JOIN new_horizons.permisos p ON p.tipo_permisos=s.accion
  JOIN new_horizons.recursos re ON re.tipo_recursos=s.recurso
  JOIN new_horizons.rol_permisos_por_recurso rp
    ON rp.id_rol=r.id_rol AND rp.id_permisos=p.id_permisos
   AND rp.id_recursos=re.id_recursos;
  IF instaladas<>esperadas THEN
    RAISE EXCEPTION 'Matriz incompleta: % de % capacidades',instaladas,esperadas;
  END IF;
END $$;

COMMIT;

SELECT r.tipo_rol,count(*) AS capacidades
FROM new_horizons.rol r
JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=r.id_rol
GROUP BY r.tipo_rol
ORDER BY r.tipo_rol;
