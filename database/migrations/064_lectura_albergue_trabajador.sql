BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.rol WHERE tipo_rol = 'trabajador_albergue')
     AND (NOT EXISTS (SELECT 1 FROM new_horizons.permisos WHERE tipo_permisos = 'gestionar')
       OR NOT EXISTS (SELECT 1 FROM new_horizons.recursos WHERE tipo_recursos = 'estancias_albergue')) THEN
    RAISE EXCEPTION 'Faltan las capacidades base de Albergue; revisar la matriz antes de continuar';
  END IF;
END $$;

-- El permiso vigente protege las consultas de estancias y el resumen del panel.
-- La matriz de instalación también lo incluye para instalaciones nuevas.
INSERT INTO new_horizons.rol_permisos_por_recurso (id_rol, id_permisos, id_recursos)
SELECT trabajador.id_rol, permiso.id_permisos, recurso.id_recursos
FROM new_horizons.rol trabajador
JOIN new_horizons.permisos permiso ON permiso.tipo_permisos = 'gestionar'
JOIN new_horizons.recursos recurso ON recurso.tipo_recursos = 'estancias_albergue'
WHERE trabajador.tipo_rol = 'trabajador_albergue'
ON CONFLICT (id_rol, id_permisos, id_recursos) DO NOTHING;

COMMIT;
