BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM new_horizons.tipo_categoria_residencial
    WHERE codigo='MUNICIPIO' AND nombre='Municipio'
  ) THEN
    RAISE EXCEPTION 'Falta la categoría residencial Municipio';
  END IF;
  IF (SELECT count(*) FROM new_horizons.relacion_agresor
      WHERE codigo IN ('MUJER','DESCONOCIDO')) <> 2 THEN
    RAISE EXCEPTION 'Faltan relaciones de agresor para reportería';
  END IF;
END $$;
ROLLBACK;
