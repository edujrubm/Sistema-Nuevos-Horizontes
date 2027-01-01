BEGIN;

INSERT INTO new_horizons.rol_permisos_por_recurso (id_rol,id_permisos,id_recursos)
SELECT r.id_rol,p.id_permisos,recurso.id_recursos
FROM (VALUES
  ('crear','fichas_guarderia'),
  ('editar','fichas_guarderia'),
  ('confirmar','fichas_guarderia'),
  ('inscribir','datos_infantiles'),
  ('gestionar','responsables_guarderia')
) AS capacidad(accion,recurso)
JOIN new_horizons.permisos p ON p.tipo_permisos=capacidad.accion
JOIN new_horizons.recursos recurso ON recurso.tipo_recursos=capacidad.recurso
JOIN new_horizons.rol r ON r.tipo_rol='trabajador_guarderia'
ON CONFLICT (id_rol,id_permisos,id_recursos) DO NOTHING;

ALTER TABLE new_horizons.guarderia_responsable ALTER COLUMN cui DROP NOT NULL;

CREATE OR REPLACE FUNCTION new_horizons.exigir_responsable_al_confirmar_guarderia() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.tipo <> 'GUARDERIA' OR NEW.estado_codigo <> 'CONFIRMADO' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.estado_codigo = NEW.estado_codigo AND OLD.tipo = NEW.tipo THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM new_horizons.guarderia_responsable r
    LEFT JOIN new_horizons.guarderia_responsable_documento_alterno d ON d.responsable_id=r.id
    WHERE r.formulario_id=NEW.id AND lower(btrim(r.nombre)) NOT IN ('', 'no aplica', 'no disponible')
      AND (r.cui ~ '^[0-9]{13}$' OR d.responsable_id IS NOT NULL)
      AND lower(btrim(r.relacion)) NOT IN ('', 'no aplica', 'no disponible')
      AND lower(btrim(r.telefono)) NOT IN ('', 'no aplica', 'no disponible')
  ) THEN
    RAISE EXCEPTION 'La ficha de Guarderia requiere un responsable identificado' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

COMMIT;
