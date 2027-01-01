BEGIN;

-- El DPI/CUI histórico se conserva en cui. Los documentos alternativos
-- se almacenan aparte para evitar que el disparador de identidad los trate como DPI.
CREATE TABLE new_horizons.guarderia_responsable_documento_alterno (
  responsable_id bigint PRIMARY KEY REFERENCES new_horizons.guarderia_responsable(id),
  tipo_documento text NOT NULL CHECK (tipo_documento IN ('PASAPORTE', 'OTRO')),
  numero_documento text NOT NULL CHECK (length(btrim(numero_documento)) BETWEEN 1 AND 40)
);

-- Un retiro termina la inscripción específica y conserva su ficha histórica.
CREATE TABLE new_horizons.guarderia_retiro (
  formulario_id bigint PRIMARY KEY REFERENCES new_horizons.ficha_guarderia(formulario_id),
  retirado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  retirado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  motivo text NOT NULL CHECK (length(btrim(motivo)) > 0)
);

-- El expediente original queda como referencia histórica. Una aprobación
-- cierra el vínculo vigente sin perder las referencias de formularios previos.
CREATE TABLE new_horizons.nino_desvinculacion_expediente (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nino_id bigint NOT NULL REFERENCES new_horizons.nino(nino_id),
  expediente_id bigint NOT NULL REFERENCES new_horizons.expediente(id_expediente),
  solicitado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  solicitado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  motivo text NOT NULL CHECK (length(btrim(motivo)) > 0),
  estado text NOT NULL DEFAULT 'PENDIENTE'
    CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
  resuelto_por bigint REFERENCES new_horizons.usuario(id_usuario),
  resuelto_en timestamptz,
  motivo_resolucion text,
  CHECK (resuelto_en IS NULL OR resuelto_en >= solicitado_en),
  CHECK (
    (estado = 'PENDIENTE' AND resuelto_por IS NULL AND resuelto_en IS NULL
      AND motivo_resolucion IS NULL)
    OR
    (estado IN ('APROBADA', 'RECHAZADA') AND resuelto_por IS NOT NULL
      AND resuelto_en IS NOT NULL AND coalesce(length(btrim(motivo_resolucion)), 0) > 0)
  )
);

CREATE UNIQUE INDEX ux_nino_desvinculacion_pendiente
  ON new_horizons.nino_desvinculacion_expediente (nino_id, expediente_id)
  WHERE estado = 'PENDIENTE';

COMMIT;
