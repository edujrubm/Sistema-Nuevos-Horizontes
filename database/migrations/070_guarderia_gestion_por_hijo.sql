BEGIN;

CREATE TABLE new_horizons.guarderia_responsable_nino (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nino_id bigint NOT NULL REFERENCES new_horizons.nino(nino_id),
  nombre text NOT NULL CHECK (length(btrim(nombre)) BETWEEN 1 AND 200),
  tipo_documento text NOT NULL CHECK (tipo_documento IN ('DPI_CUI','PASAPORTE','OTRO')),
  numero_documento text NOT NULL CHECK (length(btrim(numero_documento)) BETWEEN 1 AND 40),
  relacion text NOT NULL CHECK (length(btrim(relacion)) BETWEEN 1 AND 200),
  telefono text NOT NULL CHECK (length(btrim(telefono)) BETWEEN 1 AND 25),
  activo boolean NOT NULL DEFAULT true,
  version integer NOT NULL DEFAULT 1
);

-- Copia el contacto más reciente por niño y documento, a partir de fichas vigentes.
INSERT INTO new_horizons.guarderia_responsable_nino
  (nino_id,nombre,tipo_documento,numero_documento,relacion,telefono)
SELECT DISTINCT ON (f.nino_id,coalesce(d.tipo_documento,'DPI_CUI'),coalesce(d.numero_documento,r.cui))
  f.nino_id,r.nombre,coalesce(d.tipo_documento,'DPI_CUI'),coalesce(d.numero_documento,r.cui),
  r.relacion,r.telefono
FROM new_horizons.guarderia_responsable r
JOIN new_horizons.formulario_area f ON f.id=r.formulario_id
LEFT JOIN new_horizons.guarderia_responsable_documento_alterno d ON d.responsable_id=r.id
WHERE f.tipo='GUARDERIA' AND f.estado_codigo IN ('BORRADOR','CONFIRMADO')
  AND f.nino_id IS NOT NULL AND (r.cui ~ '^[0-9]{13}$' OR d.responsable_id IS NOT NULL)
ORDER BY f.nino_id,coalesce(d.tipo_documento,'DPI_CUI'),coalesce(d.numero_documento,r.cui),
  r.actualizado_en DESC,r.id DESC;

CREATE UNIQUE INDEX ux_guarderia_responsable_nino_activo
  ON new_horizons.guarderia_responsable_nino (nino_id,tipo_documento,upper(numero_documento))
  WHERE activo;

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.guarderia_responsable_nino
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();

CREATE TABLE new_horizons.guarderia_edicion_nino (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nino_id bigint NOT NULL REFERENCES new_horizons.nino(nino_id),
  version_nino integer NOT NULL,
  nombre varchar(60) NOT NULL,
  cui varchar(13) CHECK (cui ~ '^[0-9]{13}$'),
  fecha_nac date NOT NULL,
  motivo varchar(500) NOT NULL,
  solicitado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  solicitado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  estado text NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA')),
  resuelto_por bigint REFERENCES new_horizons.usuario(id_usuario),
  resuelto_en timestamptz,
  motivo_resolucion varchar(500),
  CHECK (
    (estado='PENDIENTE' AND resuelto_por IS NULL AND resuelto_en IS NULL AND motivo_resolucion IS NULL)
    OR (estado<>'PENDIENTE' AND resuelto_por IS NOT NULL AND resuelto_en IS NOT NULL AND motivo_resolucion IS NOT NULL)
  )
);

CREATE UNIQUE INDEX ux_guarderia_edicion_nino_pendiente
  ON new_horizons.guarderia_edicion_nino (nino_id) WHERE estado='PENDIENTE';

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.guarderia_edicion_nino
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();

COMMIT;
