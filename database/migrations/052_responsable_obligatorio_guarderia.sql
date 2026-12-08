BEGIN;

CREATE FUNCTION new_horizons.exigir_responsable_al_confirmar_guarderia() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF NEW.tipo <> 'GUARDERIA' OR NEW.estado_codigo <> 'CONFIRMADO' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.estado_codigo = NEW.estado_codigo
     AND OLD.tipo = NEW.tipo THEN
    RETURN NEW;
  END IF;

  -- Los cuatro datos del responsable deben identificar a una persona real.
  IF NOT EXISTS (
    SELECT 1 FROM new_horizons.guarderia_responsable r
    WHERE r.formulario_id = NEW.id
      AND lower(btrim(r.nombre)) NOT IN ('', 'no aplica', 'no disponible')
      AND lower(btrim(r.cui)) NOT IN ('', 'no aplica', 'no disponible')
      AND lower(btrim(r.relacion)) NOT IN ('', 'no aplica', 'no disponible')
      AND lower(btrim(r.telefono)) NOT IN ('', 'no aplica', 'no disponible')
  ) THEN
    RAISE EXCEPTION 'La ficha de Guardería requiere un responsable identificado'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER guarderia_responsable_al_confirmar
  BEFORE INSERT OR UPDATE OF estado_codigo, tipo ON new_horizons.formulario_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_responsable_al_confirmar_guarderia();

COMMIT;
