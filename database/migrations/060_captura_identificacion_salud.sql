BEGIN;

ALTER TABLE new_horizons.agresores_ficha_atencion
  DROP CONSTRAINT agresores_ficha_atencion_tipo_documento_atencion_check,
  ADD CONSTRAINT ck_agresor_tipo_documento_atencion CHECK (
    tipo_documento_atencion IN ('DPI_CUI','PASAPORTE','OTRO','SIN_DOCUMENTO')
  ),
  ADD CONSTRAINT ck_agresor_sin_documento CHECK (
    tipo_documento_atencion IS DISTINCT FROM 'SIN_DOCUMENTO'
    OR (documento_atencion IS NULL AND otro_tipo_documento_atencion IS NULL)
  );

ALTER TABLE new_horizons.residencia ADD COLUMN otra_relacion_persona_enlace text;
ALTER TABLE new_horizons.ficha_atencion ADD COLUMN sin_discapacidad boolean;

COMMIT;
