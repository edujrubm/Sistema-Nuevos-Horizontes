-- D-02: Administración adicional vigente puede asignar y revocar roles.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.validar_asignacion_seguridad() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE actor bigint; area_rol bigint;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.usuario WHERE id_usuario=actor AND activo) THEN
    RAISE EXCEPTION 'Actor autenticado activo requerido';
  END IF;
  IF NOT EXISTS (
    WITH roles_vigentes AS (
      SELECT e.rol_id FROM new_horizons.usuario u
      JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
      WHERE u.id_usuario=actor AND u.activo
      UNION
      SELECT a.rol_id FROM new_horizons.usuario_rol_asignacion a
      JOIN new_horizons.usuario u ON u.id_usuario=a.usuario_id AND u.activo
      JOIN new_horizons.rol r ON r.id_rol=a.rol_id AND r.id_area IS NOT DISTINCT FROM a.area_id
      WHERE a.usuario_id=actor AND a.revocado_en IS NULL
        AND a.vigente_desde<=CURRENT_TIMESTAMP
        AND (a.vigente_hasta IS NULL OR a.vigente_hasta>CURRENT_TIMESTAMP)
    )
    SELECT 1 FROM roles_vigentes v
    JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=v.rol_id
    JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
    JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
    WHERE p.tipo_permisos='asignar' AND r.tipo_recursos='roles_ambitos'
  ) THEN RAISE EXCEPTION 'Capacidad de asignacion requerida'; END IF;
  SELECT id_area INTO area_rol FROM new_horizons.rol WHERE id_rol=NEW.rol_id;
  IF area_rol IS NOT NULL AND NEW.area_id IS DISTINCT FROM area_rol THEN
    RAISE EXCEPTION 'Area incompatible con el rol';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.asignado_por IS DISTINCT FROM actor OR NEW.es_principal THEN
      RAISE EXCEPTION 'Asignacion adicional y autor autenticado requeridos';
    END IF;
  ELSE
    IF (to_jsonb(NEW)-ARRAY['revocado_en','revocado_por','motivo_revocacion'])
       IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['revocado_en','revocado_por','motivo_revocacion']) THEN
      RAISE EXCEPTION 'La asignacion historica no se sobrescribe';
    END IF;
    IF OLD.revocado_en IS NOT NULL OR NEW.revocado_en IS NULL OR NEW.revocado_por IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'Revocacion auditada requerida';
    END IF;
  END IF;
  RETURN NEW;
END $$;
COMMIT;
