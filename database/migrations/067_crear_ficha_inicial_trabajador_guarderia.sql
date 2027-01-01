BEGIN;

-- D-31 permite al personal operativo crear el borrador de admisión.
INSERT INTO new_horizons.rol_permisos_por_recurso (id_rol, id_permisos, id_recursos)
SELECT r.id_rol, p.id_permisos, recurso.id_recursos
FROM new_horizons.rol r
JOIN new_horizons.permisos p ON p.tipo_permisos = 'crear'
JOIN new_horizons.recursos recurso ON recurso.tipo_recursos = 'ficha_inicial'
WHERE r.tipo_rol = 'trabajador_guarderia'
ON CONFLICT (id_rol, id_permisos, id_recursos) DO NOTHING;

COMMIT;
