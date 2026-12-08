-- D-17: una beneficiaria puede tener como máximo un documento DPI/CUI.
-- No se elige ni elimina un documento histórico para resolver duplicados.
BEGIN;
LOCK TABLE new_horizons.documento_identificacion_beneficiaria IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM new_horizons.documento_identificacion_beneficiaria
    WHERE tipo_documento='DPI_CUI'
    GROUP BY beneficiaria_id HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Existen beneficiarias con varios DPI/CUI; se requiere conciliación previa'
      USING ERRCODE='23505';
  END IF;
END $$;
CREATE UNIQUE INDEX ux_documento_dpi_beneficiaria
  ON new_horizons.documento_identificacion_beneficiaria(beneficiaria_id)
  WHERE tipo_documento='DPI_CUI';
COMMIT;
