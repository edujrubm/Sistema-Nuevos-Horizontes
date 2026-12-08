BEGIN;
CREATE FUNCTION new_horizons.validar_asignacion_seguridad() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE actor bigint; area_rol bigint;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.usuario WHERE id_usuario=actor AND activo) THEN
    RAISE EXCEPTION 'Actor autenticado activo requerido';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM new_horizons.usuario u JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
    JOIN new_horizons.rol_permisos_por_recurso rp ON rp.id_rol=e.rol_id
    JOIN new_horizons.permisos p ON p.id_permisos=rp.id_permisos
    JOIN new_horizons.recursos r ON r.id_recursos=rp.id_recursos
    WHERE u.id_usuario=actor AND p.tipo_permisos='asignar' AND r.tipo_recursos='roles_ambitos'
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
CREATE TRIGGER validar_asignacion BEFORE INSERT OR UPDATE ON new_horizons.usuario_rol_asignacion
FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_asignacion_seguridad();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.usuario_rol_asignacion
FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.usuario_rol_asignacion
FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
COMMIT;
