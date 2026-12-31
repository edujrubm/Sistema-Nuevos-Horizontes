BEGIN;

-- Mantener la consulta de quienes ya podían gestionar movimientos y añadir
-- la lectura general aprobada para el personal de Albergue.
INSERT INTO new_horizons.permisos (tipo_permisos)
SELECT 'consultar'
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.permisos WHERE tipo_permisos = 'consultar');

INSERT INTO new_horizons.recursos (tipo_recursos)
SELECT 'movimientos_albergue'
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.recursos WHERE tipo_recursos = 'movimientos_albergue');

INSERT INTO new_horizons.rol_permisos_por_recurso (id_rol, id_permisos, id_recursos)
SELECT rol.id_rol, consulta.id_permisos, recurso.id_recursos
FROM new_horizons.rol rol
JOIN new_horizons.permisos consulta ON consulta.tipo_permisos = 'consultar'
JOIN new_horizons.recursos recurso ON recurso.tipo_recursos = 'movimientos_albergue'
WHERE rol.tipo_rol IN ('trabajador_albergue', 'coordinador_albergue')
   OR EXISTS (
     SELECT 1 FROM new_horizons.rol_permisos_por_recurso anterior
     JOIN new_horizons.permisos gestion ON gestion.id_permisos = anterior.id_permisos
     WHERE anterior.id_rol = rol.id_rol AND anterior.id_recursos = recurso.id_recursos
       AND gestion.tipo_permisos = 'gestionar'
   )
ON CONFLICT (id_rol, id_permisos, id_recursos) DO NOTHING;

COMMIT;
