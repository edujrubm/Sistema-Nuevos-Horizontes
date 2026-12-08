-- Estructura autorizada expresamente por Julio Tzicap el 2026-12-08.
-- No incluida todavía en el manifiesto; registrar la aplicación y hash exacto.
-- Procedencia: e43111e, 035_matriz_roles_autorizacion.sql.
-- Alcance B: estructura de asignaciones únicamente; no cambia roles,
-- permisos, cuentas, expedientes ni la autoridad de empleado.rol_id.
-- No ejecutar hasta aprobar conciliación inicial, transición y numeración.
BEGIN;

CREATE TABLE new_horizons.usuario_rol_asignacion (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  rol_id bigint NOT NULL REFERENCES new_horizons.rol(id_rol),
  area_id bigint REFERENCES new_horizons.area(id_area),
  es_principal boolean NOT NULL DEFAULT false,
  vigente_desde timestamptz NOT NULL DEFAULT clock_timestamp(),
  vigente_hasta timestamptz,
  asignado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  motivo text NOT NULL,
  revocado_en timestamptz,
  revocado_por bigint REFERENCES new_horizons.usuario(id_usuario),
  motivo_revocacion text,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT ck_usuario_rol_motivo CHECK (length(btrim(motivo)) > 0),
  CONSTRAINT ck_usuario_rol_vigencia CHECK (
    vigente_hasta IS NULL OR vigente_hasta > vigente_desde
  ),
  CONSTRAINT ck_usuario_rol_revocacion CHECK (
    (revocado_en IS NULL AND revocado_por IS NULL AND motivo_revocacion IS NULL)
    OR
    (revocado_en IS NOT NULL AND revocado_por IS NOT NULL
      AND length(btrim(motivo_revocacion)) > 0 AND revocado_en >= vigente_desde)
  )
);

CREATE UNIQUE INDEX uq_usuario_rol_principal_activo
  ON new_horizons.usuario_rol_asignacion(usuario_id)
  WHERE es_principal AND revocado_en IS NULL;
CREATE UNIQUE INDEX uq_usuario_rol_ambito_activo
  ON new_horizons.usuario_rol_asignacion(usuario_id,rol_id,coalesce(area_id,0))
  WHERE revocado_en IS NULL;
CREATE INDEX idx_usuario_rol_vigencia
  ON new_horizons.usuario_rol_asignacion(usuario_id,vigente_desde,vigente_hasta)
  WHERE revocado_en IS NULL;

-- Pendientes antes de habilitar: auditoría/inmutabilidad, coherencia entre
-- rol.id_area y área efectiva, renovación de vencidas, actor de conciliación,
-- sincronización del principal y revocación/expiración de sesiones.
-- No hay backfill, triggers de sesión ni cambios en catálogos en este borrador.
COMMIT;
