-- Relaciones tipadas de ficha inicial. Los detalles libres siguen en secciones.
BEGIN;

CREATE TABLE new_horizons.beneficiaria_discapacidad (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  beneficiaria_id bigint NOT NULL REFERENCES new_horizons.beneficiaria(id_beneficiaria),
  tipo_discapacidad_id bigint NOT NULL REFERENCES new_horizons.tipo_discapacidad(tipo_discapacidad_id),
  detalle_otra varchar(500),
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  CONSTRAINT ck_beneficiaria_discapacidad_otra CHECK (
    detalle_otra IS NULL OR length(btrim(detalle_otra)) > 0
  )
);
CREATE UNIQUE INDEX ux_beneficiaria_discapacidad_activa
  ON new_horizons.beneficiaria_discapacidad(beneficiaria_id,tipo_discapacidad_id) WHERE activo;

CREATE TABLE new_horizons.ficha_inicial_motivo_consulta (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_inicial_id bigint NOT NULL REFERENCES new_horizons.ficha_inicial(id_ficha_inicial),
  motivo_consulta_id bigint NOT NULL REFERENCES new_horizons.motivo_consulta(motivo_consulta_id),
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);
CREATE UNIQUE INDEX ux_ficha_motivo_consulta_activo
  ON new_horizons.ficha_inicial_motivo_consulta(ficha_inicial_id,motivo_consulta_id) WHERE activo;

CREATE TABLE new_horizons.ficha_inicial_situacion_socioeconomica (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_inicial_id bigint NOT NULL REFERENCES new_horizons.ficha_inicial(id_ficha_inicial),
  situacion_socioeconomica_id bigint NOT NULL REFERENCES new_horizons.situacion_socioeconomica(situacion_socioeconomica_id),
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);
CREATE UNIQUE INDEX ux_ficha_situacion_socioeconomica_activa
  ON new_horizons.ficha_inicial_situacion_socioeconomica(ficha_inicial_id,situacion_socioeconomica_id) WHERE activo;

ALTER TABLE new_horizons.ficha_inicial
  ADD COLUMN idioma_atencion_id bigint REFERENCES new_horizons.idioma_atencion(idioma_atencion_id),
  ADD COLUMN estado_migratorio_id bigint REFERENCES new_horizons.estado_migratorio(estado_migratorio_id),
  ADD COLUMN origen_referencia_id bigint REFERENCES new_horizons.origen_referencia(origen_referencia_id);

ALTER TABLE new_horizons.agresores_ficha_inicial
  ADD COLUMN relacion_agresor_id bigint REFERENCES new_horizons.relacion_agresor(relacion_agresor_id),
  ADD COLUMN detalle_otra_relacion varchar(500);

CREATE INDEX ix_ficha_inicial_idioma ON new_horizons.ficha_inicial(idioma_atencion_id);
CREATE INDEX ix_ficha_inicial_estado_migratorio ON new_horizons.ficha_inicial(estado_migratorio_id);
CREATE INDEX ix_ficha_inicial_origen_referencia ON new_horizons.ficha_inicial(origen_referencia_id);
CREATE INDEX ix_agresores_ficha_relacion ON new_horizons.agresores_ficha_inicial(relacion_agresor_id);

COMMIT;


