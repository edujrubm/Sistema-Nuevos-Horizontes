BEGIN;

LOCK TABLE new_horizons.parentesco IN SHARE ROW EXCLUSIVE MODE;

INSERT INTO new_horizons.parentesco (nombre)
SELECT opcion.nombre
FROM (VALUES ('Madre'), ('Hija/o')) AS opcion(nombre)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.parentesco existente
  WHERE lower(btrim(existente.nombre)) = lower(opcion.nombre)
);

COMMIT;
