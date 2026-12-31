BEGIN;

INSERT INTO new_horizons.tipo_violencia(tipo)
SELECT opcion.tipo
FROM (VALUES ('Trata'), ('Misoginia'), ('Femicidio')) AS opcion(tipo)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.tipo_violencia existente
  WHERE existente.tipo = opcion.tipo
);

COMMIT;
