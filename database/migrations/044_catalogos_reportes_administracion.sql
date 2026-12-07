-- Catálogos de reportes administrativos.
-- Consolidación autorizada de las migraciones históricas 119-119.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 119_categorias_reportes_administracion.sql =====
-- Categorías aprobadas para que los reportes no agrupen valores distintos como
-- "Otro". La captura de Ficha Inicial se adapta en una entrega posterior.
BEGIN;

INSERT INTO new_horizons.tipo_categoria_residencial(codigo,nombre)
SELECT 'MUNICIPIO','Municipio'
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.tipo_categoria_residencial
  WHERE codigo='MUNICIPIO' OR nombre='Municipio'
);

INSERT INTO new_horizons.relacion_agresor(codigo,nombre,orden)
SELECT codigo,nombre,orden
FROM (VALUES
  ('MUJER','Mujer',30),
  ('DESCONOCIDO','Desconocido',31)
) AS nuevos(codigo,nombre,orden)
WHERE NOT EXISTS (
  SELECT 1 FROM new_horizons.relacion_agresor existente
  WHERE existente.codigo=nuevos.codigo OR existente.nombre=nuevos.nombre
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM new_horizons.tipo_categoria_residencial
    WHERE codigo='MUNICIPIO' AND nombre='Municipio'
  ) OR NOT EXISTS (
    SELECT 1 FROM new_horizons.relacion_agresor
    WHERE codigo='MUJER' AND nombre='Mujer'
  ) OR NOT EXISTS (
    SELECT 1 FROM new_horizons.relacion_agresor
    WHERE codigo='DESCONOCIDO' AND nombre='Desconocido'
  ) THEN
    RAISE EXCEPTION 'Las categorías de reportería entran en conflicto con el catálogo existente';
  END IF;
END $$;

COMMIT;



