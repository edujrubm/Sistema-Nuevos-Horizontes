-- Dominios y vínculos directos de área.
-- Consolidación autorizada de las migraciones históricas 68-79.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 068_categorias_por_residencia_vacia.sql =====
-- Las categorías pertenecen a cada residencia. El cambio sólo admite la
-- estructura anterior vacía; los grupos existentes requieren conciliación.
BEGIN;
LOCK TABLE new_horizons.residencia, new_horizons.area_residencial,
  new_horizons.area_residencial_categoria IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.area_residencial)
     OR EXISTS (SELECT 1 FROM new_horizons.area_residencial_categoria)
     OR EXISTS (SELECT 1 FROM new_horizons.residencia WHERE area_residencial_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Las categorías residenciales existentes requieren conciliación antes de continuar';
  END IF;
END $$;

ALTER TABLE new_horizons.area_residencial_categoria
  ADD COLUMN residencia_id bigint NOT NULL REFERENCES new_horizons.residencia(id_residencia),
  ADD CONSTRAINT uq_categoria_por_residencia UNIQUE (residencia_id,categoria_codigo);

-- La vista mantiene sus columnas y permisos; Municipio sigue derivándose del catálogo.
CREATE OR REPLACE VIEW new_horizons.residencia_categoria_transicion AS
SELECT c.residencia_id,c.categoria_codigo::text AS codigo,c.detalle
FROM new_horizons.area_residencial_categoria c
WHERE c.activo AND length(btrim(c.detalle)) > 0
UNION ALL
SELECT r.id_residencia,'MUNICIPIO'::text,m.nombre::text
FROM new_horizons.residencia r JOIN new_horizons.municipio m ON m.municipio_id=r.municipio_residencia_id;

DROP TRIGGER identidad_inmutable ON new_horizons.area_residencial_categoria;
ALTER TABLE new_horizons.area_residencial_categoria DROP COLUMN area_residencial_id;
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON new_horizons.area_residencial_categoria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_identidad_categoria_residencial('residencia_id');
ALTER TABLE new_horizons.residencia DROP COLUMN area_residencial_id;
DROP TABLE new_horizons.area_residencial;
COMMENT ON TABLE new_horizons.area_residencial_categoria IS
  'Categorías independientes por residencia; admite una fila por categoría y residencia.';
COMMIT;

-- ===== Origen histórico: 069_unificar_tipos_violencia_vacio.sql =====
-- D-26: agresiones y tipos de violencia representan la misma clasificación.
-- El retiro sólo es automático si el catálogo y sus relaciones están vacíos.
BEGIN;
LOCK TABLE new_horizons.agresiones, new_horizons.ficha_atencion_agresion,
  new_horizons.tipo_violencia, new_horizons.ficha_atencion_tipo_violencia
  IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.agresiones)
     OR EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_agresion) THEN
    RAISE EXCEPTION 'Las agresiones existentes requieren conciliación con tipos de violencia antes de continuar';
  END IF;
END $$;

-- Sin CASCADE: una dependencia inesperada debe detener toda la transacción.
DROP TABLE new_horizons.ficha_atencion_agresion;
DROP TABLE new_horizons.agresiones;
COMMIT;

-- ===== Origen histórico: 070_validar_genero_nino_nuevo.sql =====
-- D-28: no interpretar ni reescribir códigos históricos desconocidos.
BEGIN;
CREATE FUNCTION new_horizons.validar_genero_nino_nuevo() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Una corrección de otros campos puede conservar el código histórico para revisión.
  IF TG_OP='UPDATE' AND NEW.genero IS NOT DISTINCT FROM OLD.genero THEN
    RETURN NEW;
  END IF;
  IF NEW.genero IS NOT NULL AND NEW.genero NOT IN ('F','M','O') THEN
    RAISE EXCEPTION 'El género nuevo debe ser F, M, O o quedar sin dato' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER genero_nino_nuevo BEFORE INSERT OR UPDATE OF genero ON new_horizons.nino
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_genero_nino_nuevo();
COMMIT;

-- ===== Origen histórico: 071_vista_familia_psicologia_ninez.sql =====
-- D-30: la madre se obtiene del expediente y cada padre del vínculo infantil.
BEGIN;
CREATE VIEW new_horizons.v_psicologia_ninez_familia
WITH (security_invoker=true) AS
SELECT p.formulario_id, n.nino_id, b.id_beneficiaria AS madre_id,
  b.nombre AS nombre_madre, padre.persona_id AS padre_persona_id,
  persona.nombre AS nombre_padre, padre.tipo_vinculo AS tipo_vinculo_padre
FROM new_horizons.psicologia_ninez p
JOIN new_horizons.formulario_area f ON f.id=p.formulario_id
JOIN new_horizons.nino n ON n.nino_id=f.nino_id AND n.expediente_id=f.expediente_id
JOIN new_horizons.expediente ex ON ex.id_expediente=f.expediente_id
JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=ex.beneficiaria_id
LEFT JOIN new_horizons.padre_nino padre ON padre.nino_id=n.nino_id
LEFT JOIN new_horizons.persona_relacionada persona ON persona.id=padre.persona_id;
COMMENT ON VIEW new_horizons.v_psicologia_ninez_familia IS
  'Datos familiares actuales: una fila por vínculo de padre; no es fotografía histórica.';
REVOKE ALL ON new_horizons.v_psicologia_ninez_familia FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 072_condicion_vida_nino.sql =====
-- D-32: la condición de vida no determina la activación del registro.
BEGIN;
ALTER TABLE new_horizons.nino
  ADD COLUMN condicion_vida varchar(10),
  ADD CONSTRAINT ck_nino_condicion_vida CHECK (condicion_vida IN ('VIVO','FALLECIDO'));
COMMENT ON COLUMN new_horizons.nino.condicion_vida IS
  'VIVO o FALLECIDO; NULL indica que no se conoce. Es independiente de activo.';
COMMIT;

-- ===== Origen histórico: 073_fotografia_hijos_psicologia.sql =====
-- D-29, D-31, D-33–D-35: la confirmación fotografía hijos activos del expediente.
BEGIN;
LOCK TABLE new_horizons.psicologia_mujer IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer
      WHERE hijos_vivos_reportados IS NOT NULL OR hijos_fallecidos_reportados IS NOT NULL) THEN
    RAISE EXCEPTION 'Los totales históricos de Psicología requieren conciliación antes de continuar';
  END IF;
END $$;

CREATE TABLE new_horizons.psicologia_mujer_foto_hijos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  formulario_id bigint NOT NULL UNIQUE REFERENCES new_horizons.psicologia_mujer(formulario_id),
  confirmado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  confirmado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);
CREATE TABLE new_horizons.psicologia_mujer_foto_hijo (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  foto_hijos_id bigint NOT NULL REFERENCES new_horizons.psicologia_mujer_foto_hijos(id),
  nino_id bigint NOT NULL REFERENCES new_horizons.nino(nino_id),
  edad_atencion integer CHECK (edad_atencion >= 0),
  condicion_vida varchar(10) CHECK (condicion_vida IN ('VIVO','FALLECIDO')),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  UNIQUE (foto_hijos_id,nino_id)
);

CREATE FUNCTION new_horizons.validar_foto_hijo_psicologia() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE fecha_nacimiento date; fecha_atencion date; vida varchar(10);
BEGIN
  IF TG_OP='UPDATE' AND (NEW.foto_hijos_id,NEW.nino_id) IS DISTINCT FROM (OLD.foto_hijos_id,OLD.nino_id) THEN
    RAISE EXCEPTION 'No se permite trasladar una fotografía entre fichas o hijos' USING ERRCODE='23514';
  END IF;
  SELECT n.fecha_nac,(f.fecha_atencion AT TIME ZONE 'America/Guatemala')::date,n.condicion_vida
    INTO fecha_nacimiento,fecha_atencion,vida
  FROM new_horizons.psicologia_mujer_foto_hijos h
  JOIN new_horizons.formulario_area f ON f.id=h.formulario_id
  JOIN new_horizons.nino n ON n.nino_id=NEW.nino_id AND n.expediente_id=f.expediente_id
  WHERE h.id=NEW.foto_hijos_id FOR UPDATE OF n;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La hija o hijo no pertenece al expediente de la ficha' USING ERRCODE='23514';
  END IF;
  IF TG_OP='INSERT' THEN
    NEW.edad_atencion := CASE WHEN fecha_nacimiento IS NOT NULL
      THEN extract(year FROM age(fecha_atencion,fecha_nacimiento))::integer END;
    NEW.condicion_vida := vida;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_expediente BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijo
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_hijo_psicologia();

CREATE FUNCTION new_horizons.proteger_expediente_nino_fotografiado() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.expediente_id IS DISTINCT FROM OLD.expediente_id AND EXISTS (
    SELECT 1 FROM new_horizons.psicologia_mujer_foto_hijo d
    JOIN new_horizons.psicologia_mujer_foto_hijos h ON h.id=d.foto_hijos_id
    JOIN new_horizons.formulario_area f ON f.id=h.formulario_id
    WHERE d.nino_id=OLD.nino_id AND f.expediente_id<>NEW.expediente_id
  ) THEN
    RAISE EXCEPTION 'No se puede trasladar una persona con fotografía en otro expediente' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER proteger_expediente_fotografia BEFORE UPDATE OF expediente_id ON new_horizons.nino
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_expediente_nino_fotografiado();

CREATE FUNCTION new_horizons.proteger_confirmacion_foto_hijos() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint;
BEGIN
  IF TG_OP='INSERT' THEN
    actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
    IF actor IS NULL OR NEW.confirmado_por IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'La confirmación requiere el usuario auditado' USING ERRCODE='23514';
    END IF;
    NEW.confirmado_en := clock_timestamp();
  ELSIF (NEW.formulario_id,NEW.confirmado_por,NEW.confirmado_en)
      IS DISTINCT FROM (OLD.formulario_id,OLD.confirmado_por,OLD.confirmado_en) THEN
    RAISE EXCEPTION 'No se permite cambiar el origen de la confirmación' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER confirmacion_inmutable BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijos
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_confirmacion_foto_hijos();

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.psicologia_mujer_foto_hijos
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijos
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer_foto_hijos
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.psicologia_mujer_foto_hijo
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijo
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer_foto_hijo
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

CREATE FUNCTION new_horizons.confirmar_foto_hijos_psicologia(p_formulario bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE expediente bigint; actor bigint; foto bigint;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF actor IS NULL THEN RAISE EXCEPTION 'La confirmación requiere un usuario auditado' USING ERRCODE='23502'; END IF;
  SELECT f.expediente_id INTO STRICT expediente
  FROM new_horizons.formulario_area f
  JOIN new_horizons.psicologia_mujer p ON p.formulario_id=f.id
  WHERE f.id=p_formulario FOR UPDATE OF f;
  -- Estos bloqueos estabilizan el conjunto de hijos y sus datos durante la captura.
  PERFORM 1 FROM new_horizons.expediente e WHERE e.id_expediente=expediente FOR UPDATE;
  PERFORM 1 FROM new_horizons.nino n WHERE n.expediente_id=expediente ORDER BY n.nino_id FOR UPDATE;
  INSERT INTO new_horizons.psicologia_mujer_foto_hijos(formulario_id,confirmado_por)
    VALUES(p_formulario,actor) RETURNING id INTO foto;
  INSERT INTO new_horizons.psicologia_mujer_foto_hijo(foto_hijos_id,nino_id)
  SELECT foto,n.nino_id
  FROM new_horizons.nino n WHERE n.expediente_id=expediente AND n.activo;
  RETURN foto;
END $$;
REVOKE ALL ON FUNCTION new_horizons.confirmar_foto_hijos_psicologia(bigint) FROM PUBLIC;

CREATE VIEW new_horizons.v_psicologia_mujer_hijos_resumen
WITH (security_invoker=true) AS
SELECT p.formulario_id,h.id AS foto_hijos_id,h.confirmado_en,
  CASE WHEN h.id IS NOT NULL THEN count(d.id) END AS total,
  CASE WHEN h.id IS NOT NULL THEN count(d.id) FILTER (WHERE d.condicion_vida='VIVO') END AS vivos,
  CASE WHEN h.id IS NOT NULL THEN count(d.id) FILTER (WHERE d.condicion_vida='FALLECIDO') END AS fallecidos,
  CASE WHEN h.id IS NOT NULL THEN count(d.id) FILTER (WHERE d.condicion_vida IS NULL) END AS sin_dato
FROM new_horizons.psicologia_mujer p
LEFT JOIN new_horizons.psicologia_mujer_foto_hijos h ON h.formulario_id=p.formulario_id
LEFT JOIN new_horizons.psicologia_mujer_foto_hijo d ON d.foto_hijos_id=h.id
GROUP BY p.formulario_id,h.id,h.confirmado_en;
REVOKE ALL ON new_horizons.v_psicologia_mujer_hijos_resumen FROM PUBLIC;

ALTER TABLE new_horizons.psicologia_mujer
  DROP COLUMN hijos_vivos_reportados, DROP COLUMN hijos_fallecidos_reportados;
COMMIT;

-- ===== Origen histórico: 074_conyuge_psicologia_vacio.sql =====
-- D-27 y D-36–D-38: el dato de cónyuge corresponde a la atención psicológica.
BEGIN;
LOCK TABLE new_horizons.familiar_declarado IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.familiar_declarado) THEN
    RAISE EXCEPTION 'Los familiares declarados existentes requieren conciliación antes de continuar';
  END IF;
END $$;

CREATE TABLE new_horizons.psicologia_mujer_conyuge (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  formulario_id bigint NOT NULL UNIQUE REFERENCES new_horizons.psicologia_mujer(formulario_id),
  persona_relacionada_id bigint REFERENCES new_horizons.persona_relacionada(id),
  nombre_atencion text CHECK (nombre_atencion IS NULL OR length(btrim(nombre_atencion))>0),
  edad_atencion integer CHECK (edad_atencion >= 0),
  religion_atencion text,
  ocupacion_id bigint REFERENCES new_horizons.ocupacion(ocupacion_id),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0)
);
COMMENT ON TABLE new_horizons.psicologia_mujer_conyuge IS
  'Datos declarados del cónyuge en una atención psicológica; la identidad compartida es opcional.';

CREATE FUNCTION new_horizons.validar_conyuge_psicologia() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE nombre_persona text;
BEGIN
  IF TG_OP='UPDATE' AND NEW.formulario_id IS DISTINCT FROM OLD.formulario_id THEN
    RAISE EXCEPTION 'No se permite trasladar un cónyuge entre fichas' USING ERRCODE='23514';
  END IF;
  IF NEW.persona_relacionada_id IS NOT NULL
      AND (TG_OP='INSERT' OR NEW.persona_relacionada_id IS DISTINCT FROM OLD.persona_relacionada_id) THEN
    SELECT nombre INTO nombre_persona FROM new_horizons.persona_relacionada
      WHERE id=NEW.persona_relacionada_id FOR SHARE;
    IF NOT FOUND OR NOT EXISTS (
      SELECT 1 FROM new_horizons.padre_nino WHERE persona_id=NEW.persona_relacionada_id
      UNION ALL SELECT 1 FROM new_horizons.agresor WHERE persona_id=NEW.persona_relacionada_id
    ) THEN
      RAISE EXCEPTION 'La identidad vinculada debe corresponder a un padre o una persona agresora existente' USING ERRCODE='23514';
    END IF;
    IF NEW.nombre_atencion IS NOT NULL AND NEW.nombre_atencion IS DISTINCT FROM nombre_persona THEN
      RAISE EXCEPTION 'El nombre declarado no coincide con la identidad vinculada' USING ERRCODE='23514';
    END IF;
    NEW.nombre_atencion := nombre_persona;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_conyuge BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer_conyuge
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_conyuge_psicologia();
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.psicologia_mujer_conyuge
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer_conyuge
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer_conyuge
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
REVOKE ALL ON new_horizons.psicologia_mujer_conyuge FROM PUBLIC;

-- Sin CASCADE: una dependencia adicional obliga a revisar antes de retirar.
DROP TABLE new_horizons.familiar_declarado;
DROP FUNCTION new_horizons.validar_familiar();
COMMIT;

-- ===== Origen histórico: 075_ocupacion_conyuge_declarada.sql =====
-- D-39: la ocupación del cónyuge se conserva tal como se declaró en la atención.
BEGIN;
LOCK TABLE new_horizons.psicologia_mujer_conyuge IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_conyuge WHERE ocupacion_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Las ocupaciones de cónyuge existentes requieren conciliación antes de continuar';
  END IF;
END $$;
ALTER TABLE new_horizons.psicologia_mujer_conyuge
  ADD COLUMN ocupacion_atencion text,
  DROP COLUMN ocupacion_id;
COMMENT ON COLUMN new_horizons.psicologia_mujer_conyuge.ocupacion_atencion IS
  'Ocupación declarada para el cónyuge en esta atención; puede ser desconocida.';
COMMIT;

-- ===== Origen histórico: 076_parentesco_responsable_guarderia.sql =====
-- D-40/D-41: vínculo de responsables mediante catálogo y detalle para «Otro».
BEGIN;
LOCK TABLE new_horizons.guarderia_responsable, new_horizons.parentesco IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.guarderia_responsable) THEN
    RAISE EXCEPTION 'Los vínculos de responsables existentes requieren conciliación antes de continuar';
  END IF;
  IF (SELECT count(*) FROM new_horizons.parentesco WHERE lower(btrim(nombre))='otro')>1 THEN
    RAISE EXCEPTION 'El catálogo contiene varias categorías Otro; requiere conciliación';
  END IF;
END $$;

ALTER TABLE new_horizons.parentesco ADD COLUMN es_otro boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX uq_parentesco_otro ON new_horizons.parentesco(es_otro) WHERE es_otro;
DO $$
DECLARE secuencia text; ultimo bigint; maximo bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.parentesco WHERE lower(btrim(nombre))='otro') THEN
    UPDATE new_horizons.parentesco SET es_otro=true WHERE lower(btrim(nombre))='otro';
  ELSE
    secuencia := pg_get_serial_sequence('new_horizons.parentesco','parentesco_id');
    IF secuencia IS NULL THEN RAISE EXCEPTION 'El catálogo de parentesco no tiene secuencia'; END IF;
    EXECUTE format('SELECT last_value FROM %s',secuencia) INTO ultimo;
    SELECT coalesce(max(parentesco_id),0) INTO maximo FROM new_horizons.parentesco;
    IF maximo>=ultimo THEN PERFORM setval(secuencia::regclass,maximo,true); END IF;
    INSERT INTO new_horizons.parentesco(nombre,es_otro) VALUES ('Otro',true);
  END IF;
END $$;

ALTER TABLE new_horizons.guarderia_responsable
  DROP COLUMN relacion,
  ADD COLUMN parentesco_id bigint NOT NULL REFERENCES new_horizons.parentesco(parentesco_id),
  ADD COLUMN otro_parentesco text,
  ADD CONSTRAINT ck_responsable_otro_parentesco CHECK (
    otro_parentesco IS NULL OR length(btrim(otro_parentesco)) BETWEEN 1 AND 200
  );

CREATE FUNCTION new_horizons.validar_parentesco_responsable() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE es_otro boolean;
BEGIN
  SELECT p.es_otro INTO es_otro FROM new_horizons.parentesco p
    WHERE p.parentesco_id=NEW.parentesco_id FOR SHARE;
  IF es_otro AND nullif(btrim(NEW.otro_parentesco),'') IS NULL THEN
    RAISE EXCEPTION 'El parentesco Otro requiere descripción' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_parentesco BEFORE INSERT OR UPDATE OF parentesco_id,otro_parentesco
  ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_parentesco_responsable();

CREATE FUNCTION new_horizons.proteger_tipo_parentesco_en_uso() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.es_otro IS DISTINCT FROM OLD.es_otro AND EXISTS (
    SELECT 1 FROM new_horizons.guarderia_responsable WHERE parentesco_id=OLD.parentesco_id
  ) THEN
    RAISE EXCEPTION 'No se puede cambiar el tipo de un parentesco en uso' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER tipo_parentesco_en_uso BEFORE UPDATE OF es_otro ON new_horizons.parentesco
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_tipo_parentesco_en_uso();
COMMENT ON COLUMN new_horizons.parentesco.es_otro IS 'Identifica la categoría que requiere descripción en Guardería.';
COMMENT ON COLUMN new_horizons.guarderia_responsable.otro_parentesco IS 'Descripción obligatoria cuando se selecciona la categoría Otro.';
COMMIT;

-- ===== Origen histórico: 077_relacion_libre_responsable_guarderia.sql =====
-- D-42 sustituye D-40/D-41: el vínculo se registra directamente como texto.
BEGIN;
LOCK TABLE new_horizons.guarderia_responsable, new_horizons.parentesco IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.guarderia_responsable) THEN
    RAISE EXCEPTION 'Los vínculos de responsables existentes requieren conciliación antes de volver a texto libre';
  END IF;
END $$;

DROP TRIGGER validar_parentesco ON new_horizons.guarderia_responsable;
DROP FUNCTION new_horizons.validar_parentesco_responsable();
DROP TRIGGER tipo_parentesco_en_uso ON new_horizons.parentesco;
DROP FUNCTION new_horizons.proteger_tipo_parentesco_en_uso();

ALTER TABLE new_horizons.guarderia_responsable
  DROP COLUMN parentesco_id,
  DROP COLUMN otro_parentesco,
  ADD COLUMN relacion text NOT NULL,
  ADD CONSTRAINT ck_guarderia_responsable_relacion CHECK (length(btrim(relacion)) BETWEEN 1 AND 200);
ALTER TABLE new_horizons.parentesco DROP COLUMN es_otro;
COMMENT ON COLUMN new_horizons.guarderia_responsable.relacion IS
  'Vínculo declarado libremente para la persona responsable de Guardería.';
COMMIT;

-- ===== Origen histórico: 078_derivaciones_expediente_area.sql =====
-- D-44: las derivaciones pertenecen directamente al expediente y al área.
BEGIN;
LOCK TABLE new_horizons.derivacion_area IN ACCESS EXCLUSIVE MODE;

-- Una instalación histórica necesita conciliar sus vínculos sin perder trazabilidad.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.derivacion_area WHERE formulario_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Las derivaciones vinculadas a fichas requieren conciliación previa';
  END IF;
END $$;

DROP TRIGGER origen_inmutable ON new_horizons.derivacion_area;
DROP FUNCTION new_horizons.proteger_origen_derivacion_area();
DROP INDEX new_horizons.ix_derivacion_area_formulario_fecha;
DROP INDEX new_horizons.ix_derivacion_expediente_area;
ALTER TABLE new_horizons.derivacion_area
  DROP CONSTRAINT ck_derivacion_origen_exclusivo,
  DROP COLUMN formulario_id,
  ALTER COLUMN expediente_id SET NOT NULL,
  ALTER COLUMN area_id SET NOT NULL;
CREATE INDEX ix_derivacion_expediente_area
  ON new_horizons.derivacion_area (expediente_id, area_id, fecha_derivacion DESC, id DESC);
COMMIT;

-- ===== Origen histórico: 079_documentos_expediente_area.sql =====
-- D-44 y D-45: documento del expediente y área; firma referenciada desde la ficha.
BEGIN;
LOCK TABLE new_horizons.documento_area, new_horizons.formulario_area IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.documento_area WHERE formulario_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Los documentos vinculados a fichas requieren conciliación previa';
  END IF;
END $$;

DROP TRIGGER origen_inmutable ON new_horizons.documento_area;
DROP TRIGGER version_cabecera ON new_horizons.documento_area;
DROP TRIGGER documento_origen_directo ON new_horizons.documento_area;
DROP FUNCTION new_horizons.validar_version_documento_directo();
DROP INDEX new_horizons.ix_documento_expediente_area;
ALTER TABLE new_horizons.documento_area
  DROP CONSTRAINT ck_documento_origen_exclusivo,
  DROP CONSTRAINT fk_documento_previo_mismo_form,
  DROP CONSTRAINT uq_documento_form_local,
  DROP COLUMN formulario_id,
  ALTER COLUMN expediente_id SET NOT NULL,
  ALTER COLUMN area_id SET NOT NULL;
ALTER TABLE new_horizons.documento_area
  ADD CONSTRAINT uq_documento_expediente_area UNIQUE (id, expediente_id, area_id),
  ADD CONSTRAINT fk_documento_previo_expediente_area
    FOREIGN KEY (documento_anterior_id, expediente_id, area_id)
    REFERENCES new_horizons.documento_area (id, expediente_id, area_id);
CREATE INDEX ix_documento_expediente_area
  ON new_horizons.documento_area (expediente_id, area_id, cargado_en);

CREATE OR REPLACE FUNCTION new_horizons.local_proteger_documento() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE previo new_horizons.documento_area;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (NEW.objeto_privado,NEW.mime,NEW.tamano_bytes,NEW.sha256,NEW.version_documento,NEW.documento_anterior_id,NEW.cargado_por,NEW.cargado_en)
       IS DISTINCT FROM (OLD.objeto_privado,OLD.mime,OLD.tamano_bytes,OLD.sha256,OLD.version_documento,OLD.documento_anterior_id,OLD.cargado_por,OLD.cargado_en) THEN
      RAISE EXCEPTION 'Contenido documental inmutable';
    END IF;
    NEW.version_registro := OLD.version_registro + 1;
  ELSE
    IF NEW.documento_anterior_id IS NULL AND NEW.version_documento <> 1 THEN
      RAISE EXCEPTION 'Primera version documental invalida';
    END IF;
    IF NEW.documento_anterior_id IS NOT NULL THEN
      SELECT * INTO previo FROM new_horizons.documento_area WHERE id=NEW.documento_anterior_id FOR UPDATE;
      IF NOT FOUND OR previo.expediente_id IS DISTINCT FROM NEW.expediente_id
         OR previo.area_id IS DISTINCT FROM NEW.area_id OR previo.anulado_en IS NOT NULL
         OR NEW.version_documento <> previo.version_documento + 1 THEN
        RAISE EXCEPTION 'Cadena documental incompatible';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION new_horizons.validar_firma() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.firma_documento_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM new_horizons.documento_area d
    WHERE d.id=NEW.firma_documento_id AND d.expediente_id=NEW.expediente_id AND d.area_id=NEW.area_id
  ) THEN
    RAISE EXCEPTION 'La firma debe pertenecer al mismo expediente y área';
  END IF;
  RETURN NULL;
END $$;
COMMIT;



