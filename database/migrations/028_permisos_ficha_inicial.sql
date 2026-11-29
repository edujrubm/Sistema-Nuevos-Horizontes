-- =========================================================
-- NUEVOS HORIZONTES
-- MIGRACIÓN 028: PERMISOS INSTITUCIONALES DE FICHA INICIAL
-- =========================================================
--
-- Todos los roles institucionales pueden consultar.
-- Administrador General, Directora y Secretaria:
-- exclusivamente lectura.
--
-- La confirmación requiere adicionalmente que el usuario
-- sea el creador de la ficha.
--
-- La actualización requiere autorización del coordinador,
-- que será implementada mediante un mecanismo independiente.
-- =========================================================

BEGIN;

-- 1. Permitir consultar a todos los roles existentes.
INSERT INTO new_horizons.rol_permisos_por_recurso (
    id_rol,
    id_permisos,
    id_recursos
)
SELECT
    r.id_rol,
    p.id_permisos,
    rec.id_recursos
FROM new_horizons.rol r
CROSS JOIN new_horizons.permisos p
CROSS JOIN new_horizons.recursos rec
WHERE p.tipo_permisos = 'consultar'
  AND rec.tipo_recursos = 'ficha_inicial'
ON CONFLICT (id_rol, id_permisos, id_recursos)
DO NOTHING;

-- 2. Retirar permisos de escritura a roles de solo lectura.
DELETE FROM new_horizons.rol_permisos_por_recurso rp
USING new_horizons.rol r,
      new_horizons.permisos p,
      new_horizons.recursos rec
WHERE rp.id_rol = r.id_rol
  AND rp.id_permisos = p.id_permisos
  AND rp.id_recursos = rec.id_recursos
  AND rec.tipo_recursos = 'ficha_inicial'
  AND r.tipo_rol IN (
      'administrador_general',
      'directora',
      'secretaria'
  )
  AND p.tipo_permisos <> 'consultar';

-- 3. Conceder registrar y confirmar a roles operativos.
INSERT INTO new_horizons.rol_permisos_por_recurso (
    id_rol,
    id_permisos,
    id_recursos
)
SELECT
    r.id_rol,
    p.id_permisos,
    rec.id_recursos
FROM new_horizons.rol r
CROSS JOIN new_horizons.permisos p
CROSS JOIN new_horizons.recursos rec
WHERE r.tipo_rol NOT IN (
    'administrador_general',
    'directora',
    'secretaria'
)
  AND p.tipo_permisos IN (
      'registrar',
      'confirmar'
  )
  AND rec.tipo_recursos = 'ficha_inicial'
ON CONFLICT (id_rol, id_permisos, id_recursos)
DO NOTHING;

-- 4. Evitar conceder actualización sin aprobación.
DELETE FROM new_horizons.rol_permisos_por_recurso rp
USING new_horizons.permisos p,
      new_horizons.recursos rec
WHERE rp.id_permisos = p.id_permisos
  AND rp.id_recursos = rec.id_recursos
  AND p.tipo_permisos = 'actualizar'
  AND rec.tipo_recursos = 'ficha_inicial';


-- 5. Permitir solicitudes de modificación a roles operativos.
INSERT INTO new_horizons.rol_permisos_por_recurso (
    id_rol,
    id_permisos,
    id_recursos
)
SELECT
    r.id_rol,
    p.id_permisos,
    rec.id_recursos
FROM new_horizons.rol r
CROSS JOIN new_horizons.permisos p
CROSS JOIN new_horizons.recursos rec
WHERE r.tipo_rol NOT IN (
    'administrador_general',
    'directora',
    'secretaria'
)
  AND p.tipo_permisos = 'solicitar_correccion'
  AND rec.tipo_recursos = 'ficha_inicial'
ON CONFLICT (id_rol, id_permisos, id_recursos)
DO NOTHING;

-- 6. Permitir resolución únicamente a coordinadores de área.
INSERT INTO new_horizons.rol_permisos_por_recurso (
    id_rol,
    id_permisos,
    id_recursos
)
SELECT
    r.id_rol,
    p.id_permisos,
    rec.id_recursos
FROM new_horizons.rol r
CROSS JOIN new_horizons.permisos p
CROSS JOIN new_horizons.recursos rec
WHERE r.tipo_rol IN (
    'coordinador_albergue',
    'coordinador_guarderia',
    'coordinador_legal',
    'coordinador_medicina',
    'coordinador_psicologia',
    'coordinador_trabajo_social'
)
  AND r.id_area IS NOT NULL
  AND p.tipo_permisos = 'resolver_correccion'
  AND rec.tipo_recursos = 'ficha_inicial'
ON CONFLICT (id_rol, id_permisos, id_recursos)
DO NOTHING;

COMMIT;