-- D-02: el destino de la derivación interna se acredita con el área registrada.
-- Las derivaciones anteriores sin destino verificado no habilitan acceso.
BEGIN;

ALTER TABLE new_horizons.derivacion_area
  ADD COLUMN area_destino_id bigint REFERENCES new_horizons.area(id_area),
  ADD CONSTRAINT ck_derivacion_destino_area_interna CHECK (
    (tipo_destino = 'INTERNA' AND area_destino_id IS NOT NULL)
    OR (tipo_destino = 'EXTERNA' AND area_destino_id IS NULL)
  ) NOT VALID;

CREATE INDEX ix_derivacion_destino_area_caso
  ON new_horizons.derivacion_area (expediente_id, area_destino_id, fecha_derivacion)
  WHERE tipo_destino = 'INTERNA' AND area_destino_id IS NOT NULL;

COMMIT;
