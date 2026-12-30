BEGIN;

CREATE OR REPLACE FUNCTION new_horizons.validar_municipio_origen()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE geo record;
BEGIN
  IF TG_OP = 'UPDATE'
     AND (NEW.pais_origen_id, NEW.departamento_origen_id, NEW.municipio_origen_id)
       IS NOT DISTINCT FROM
       (OLD.pais_origen_id, OLD.departamento_origen_id, OLD.municipio_origen_id) THEN
    RETURN NEW;
  END IF;

  IF NEW.municipio_origen_id IS NOT NULL THEN
    SELECT *
    INTO geo
    FROM new_horizons.resolver_jerarquia_geografica(
      NEW.pais_origen_id,
      NEW.departamento_origen_id,
      NEW.municipio_origen_id
    );

    IF NOT EXISTS (
      SELECT 1
      FROM new_horizons.departamento d
      JOIN new_horizons.pais p ON p.pais_id = d.pais_id
      WHERE d.departamento_id = geo.departamento_id
        AND lower(btrim(p.nombre)) = 'guatemala'
    ) THEN
      RAISE EXCEPTION 'El municipio de origen debe pertenecer a Guatemala'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END
$$;

COMMIT;
