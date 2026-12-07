-- Integridad, Albergue e identidad histórica.
-- Consolidación autorizada de las migraciones históricas 80-98.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 080_coherencia_evento_movimiento_albergue.sql =====
-- Un evento sólo puede referirse a un movimiento de su propia estancia.
BEGIN;
LOCK TABLE new_horizons.evento_albergue, new_horizons.movimiento_albergue IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM new_horizons.evento_albergue e
    JOIN new_horizons.movimiento_albergue m ON m.movimiento_albergue_id=e.movimiento_id
    WHERE e.estancia_id <> m.activo_albergue_id
  ) THEN
    RAISE EXCEPTION 'Los eventos de Albergue con movimientos de otra estancia requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.movimiento_albergue
  ADD CONSTRAINT uq_movimiento_estancia UNIQUE (movimiento_albergue_id, activo_albergue_id);
ALTER TABLE new_horizons.evento_albergue
  ADD CONSTRAINT fk_evento_movimiento_misma_estancia
  FOREIGN KEY (movimiento_id, estancia_id)
  REFERENCES new_horizons.movimiento_albergue (movimiento_albergue_id, activo_albergue_id);
COMMIT;

-- ===== Origen histórico: 081_area_albergue_temporal.sql =====
-- D-46: Albergue Temporal es un área institucional independiente.
BEGIN;
LOCK TABLE new_horizons.area IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.area WHERE lower(btrim(nombre_area)) LIKE '%albergue%'
             AND lower(btrim(nombre_area)) <> 'albergue temporal') THEN
    RAISE EXCEPTION 'Existe un área de Albergue que requiere conciliación previa';
  END IF;
  IF (SELECT count(*) FROM new_horizons.area WHERE lower(btrim(nombre_area))='albergue temporal') > 1 THEN
    RAISE EXCEPTION 'Existen áreas de Albergue Temporal duplicadas';
  END IF;
END $$;
INSERT INTO new_horizons.area(nombre_area)
SELECT 'Albergue Temporal'
WHERE NOT EXISTS (SELECT 1 FROM new_horizons.area WHERE lower(btrim(nombre_area))='albergue temporal');
COMMIT;

-- ===== Origen histórico: 082_asignacion_movimiento_albergue.sql =====
-- D-47: cada salida tiene una persona interna o una persona externa identificada.
BEGIN;
LOCK TABLE new_horizons.movimiento_albergue IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.movimiento_albergue) THEN
    RAISE EXCEPTION 'Los movimientos anteriores requieren conciliación de la persona asignada';
  END IF;
END $$;
ALTER TABLE new_horizons.movimiento_albergue
  DROP COLUMN trabajador_asignado,
  ADD COLUMN usuario_asignado_id bigint REFERENCES new_horizons.usuario(id_usuario),
  ADD COLUMN persona_externa_nombre text,
  ADD CONSTRAINT ck_movimiento_persona_asignada CHECK (
    (usuario_asignado_id IS NOT NULL AND persona_externa_nombre IS NULL)
    OR (usuario_asignado_id IS NULL AND persona_externa_nombre IS NOT NULL AND length(btrim(persona_externa_nombre))>0)
  );
COMMENT ON COLUMN new_horizons.movimiento_albergue.usuario_asignado_id IS 'Cuenta de la persona interna asignada a la salida.';
COMMENT ON COLUMN new_horizons.movimiento_albergue.persona_externa_nombre IS 'Nombre de la persona externa asignada a la salida.';
COMMIT;

-- ===== Origen histórico: 083_reporteria_ficha_mas_reciente.sql =====
-- D-49: la fecha de creación más reciente determina la ficha de cada desglose.
BEGIN;
CREATE FUNCTION new_horizons.reporteria_mujeres_por_tipo_periodo(inicio date, fin_exclusivo date, tipo_ficha text)
RETURNS TABLE (
  beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz,
  edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint,
  alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint,
  pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint,
  pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint,
  tiene_fotografia boolean
)
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
BEGIN
  IF inicio IS NULL OR fin_exclusivo IS NULL OR inicio >= fin_exclusivo THEN
    RAISE EXCEPTION 'El período requiere fechas válidas con inicio anterior al fin';
  END IF;
  IF tipo_ficha IS NOT NULL AND tipo_ficha NOT IN ('INICIAL','SEGUIMIENTO') THEN
    RAISE EXCEPTION 'El tipo de ficha no es válido';
  END IF;
  RETURN QUERY
  WITH reciente AS (
    SELECT DISTINCT ON (f.expediente_id) f.expediente_id,f.id_ficha_atencion,f.creado_en
    FROM new_horizons.ficha_atencion f
    WHERE f.estado='CONFIRMADA' AND f.tipo IN ('INICIAL','SEGUIMIENTO')
      AND (tipo_ficha IS NULL OR f.tipo=tipo_ficha)
      AND f.creado_en >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
      AND f.creado_en < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
    ORDER BY f.expediente_id,f.creado_en DESC,f.id_ficha_atencion DESC
  )
  SELECT e.beneficiaria_id,p.id_ficha_atencion,p.creado_en,
    CASE WHEN foto.fecha_nacimiento IS NOT NULL THEN extract(year FROM age(fin_exclusivo-1,foto.fecha_nacimiento))::integer END,
    foto.estado_civil_id,foto.nivel_estudio_id,foto.alfabetismo,foto.ocupacion_id,
    foto.etnia_id,foto.nacionalidad_pais_id,
    origen.pais_id,origen.departamento_id,origen.municipio_id,
    residencia.pais_id,residencia.departamento_id,residencia.municipio_id,foto.id IS NOT NULL
  FROM reciente p
  JOIN new_horizons.expediente e ON e.id_expediente=p.expediente_id
  LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=p.id_ficha_atencion
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_origen_id,foto.departamento_origen_id,foto.municipio_origen_id) origen
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_residencia_id,foto.departamento_residencia_id,foto.municipio_residencia_id) residencia;
END $$;
REVOKE ALL ON FUNCTION new_horizons.reporteria_mujeres_por_tipo_periodo(date,date,text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION new_horizons.reporteria_mujeres_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE (
  beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz,
  edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint,
  alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint,
  pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint,
  pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint,
  tiene_fotografia boolean
)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT * FROM new_horizons.reporteria_mujeres_por_tipo_periodo(inicio,fin_exclusivo,NULL)
$$;
COMMIT;

-- ===== Origen histórico: 084_tipo_detalle_formulario_normalizado.sql =====
-- El tipo pertenece a la cabecera; cada detalle comprueba su correspondencia.
BEGIN;
LOCK TABLE new_horizons.formulario_area, new_horizons.consulta_medica,
  new_horizons.ficha_guarderia, new_horizons.ficha_legal, new_horizons.ficha_social,
  new_horizons.psicologia_mujer, new_horizons.psicologia_ninez,
  new_horizons.referencia_legal IN ACCESS EXCLUSIVE MODE;

CREATE FUNCTION new_horizons.validar_tipo_detalle_area() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE tipo_cabecera text; tipos_admitidos text[];
BEGIN
  tipos_admitidos := CASE TG_TABLE_NAME
    WHEN 'consulta_medica' THEN ARRAY['MEDICINA_NINEZ','MEDICINA_ADOLESCENTE','MEDICINA_MUJER']
    WHEN 'ficha_guarderia' THEN ARRAY['GUARDERIA']
    WHEN 'ficha_legal' THEN ARRAY['LEGAL']
    WHEN 'ficha_social' THEN ARRAY['SOCIAL']
    WHEN 'psicologia_mujer' THEN ARRAY['PSICOLOGIA_MUJER']
    WHEN 'psicologia_ninez' THEN ARRAY['PSICOLOGIA_NINEZ']
    WHEN 'referencia_legal' THEN ARRAY['REFERENCIA_LEGAL']
    ELSE ARRAY[]::text[]
  END;
  SELECT f.tipo INTO tipo_cabecera FROM new_horizons.formulario_area f
    WHERE f.id=NEW.formulario_id FOR SHARE;
  IF NOT FOUND OR NOT (tipo_cabecera=ANY(tipos_admitidos)) THEN
    RAISE EXCEPTION 'El detalle no corresponde al tipo del formulario' USING ERRCODE='23503';
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE tabla text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['consulta_medica','ficha_guarderia','ficha_legal','ficha_social',
    'psicologia_mujer','psicologia_ninez','referencia_legal'] LOOP
    EXECUTE format('ALTER TABLE new_horizons.%I DROP CONSTRAINT %I',tabla,tabla||'_formulario_id_tipo_fkey');
    EXECUTE format('ALTER TABLE new_horizons.%I DROP COLUMN tipo',tabla);
    EXECUTE format('ALTER TABLE new_horizons.%I ADD CONSTRAINT %I FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id)',tabla,tabla||'_formulario_id_fkey');
    EXECUTE format('CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area()',tabla);
  END LOOP;
END $$;
COMMIT;

-- ===== Origen histórico: 085_identidad_historica_formulario.sql =====
-- D-51 y D-53: identidad declarada en la atención como campos individuales.
BEGIN;
LOCK TABLE new_horizons.formulario_area IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.formulario_area WHERE identidad_al_atender <> '{}'::jsonb) THEN
    RAISE EXCEPTION 'Las identidades históricas de formularios requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.formulario_area
  DROP COLUMN identidad_al_atender,
  ADD COLUMN nombre_atencion text CHECK (nombre_atencion IS NULL OR length(btrim(nombre_atencion)) > 0),
  ADD COLUMN documento_identificacion_atencion text CHECK (documento_identificacion_atencion IS NULL OR length(btrim(documento_identificacion_atencion)) > 0),
  ADD COLUMN fecha_nacimiento_atencion date;
COMMENT ON COLUMN new_horizons.formulario_area.nombre_atencion IS 'Nombre declarado de la persona en esta atención.';
COMMENT ON COLUMN new_horizons.formulario_area.documento_identificacion_atencion IS 'Documento de identificación declarado en esta atención.';
COMMENT ON COLUMN new_horizons.formulario_area.fecha_nacimiento_atencion IS 'Fecha de nacimiento declarada en esta atención.';
COMMIT;

-- ===== Origen histórico: 086_fotografia_agresor_ficha.sql =====
-- D-50: datos declarados del agresor en cada ficha, sin reconstruir historia.
BEGIN;
LOCK TABLE new_horizons.agresores_ficha_atencion IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.agresores_ficha_atencion) THEN
    RAISE EXCEPTION 'Los vínculos históricos de agresores requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.agresores_ficha_atencion
  ADD COLUMN nombre_atencion text CHECK (nombre_atencion IS NULL OR length(btrim(nombre_atencion))>0),
  ADD COLUMN tipo_documento_atencion varchar(20) CHECK (tipo_documento_atencion IS NULL OR tipo_documento_atencion IN ('DPI_CUI','PASAPORTE','OTRO')),
  ADD COLUMN documento_atencion text CHECK (documento_atencion IS NULL OR length(btrim(documento_atencion))>0),
  ADD COLUMN otro_tipo_documento_atencion varchar(100),
  ADD COLUMN edad_atencion smallint CHECK (edad_atencion BETWEEN 0 AND 130),
  ADD COLUMN ocupacion_atencion varchar(50),
  ADD COLUMN lugar_trabajo_atencion varchar(50),
  ADD COLUMN horario_trabajo_atencion varchar(50),
  ADD COLUMN ingreso_mensual_atencion numeric(12,2) CHECK (ingreso_mensual_atencion>=0),
  ADD COLUMN conocimiento_violencia_sexual_atencion varchar(15)
    CHECK (conocimiento_violencia_sexual_atencion IN ('CONOCIDA','DESCONOCIDA'));
COMMENT ON TABLE new_horizons.agresores_ficha_atencion IS
  'Relación por atención y fotografía de los datos declarados de la persona agresora.';
COMMIT;

-- ===== Origen histórico: 087_actualizar_agresor_confirmacion.sql =====
-- D-50, D-52 y D-55: al confirmar, la fotografía reciente actualiza datos vigentes.
BEGIN;
CREATE FUNCTION new_horizons.sincronizar_agresor_ficha(p_agresor bigint,p_ficha bigint)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  actual new_horizons.agresor%ROWTYPE;
  identidad new_horizons.persona_relacionada%ROWTYPE;
  foto new_horizons.agresores_ficha_atencion%ROWTYPE;
  ultima bigint;
  razon text;
BEGIN
  SELECT * INTO actual FROM new_horizons.agresor WHERE agresor_id=p_agresor FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT r.ficha_atencion_id INTO ultima
  FROM new_horizons.agresores_ficha_atencion r
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=r.ficha_atencion_id
  WHERE r.id_agresor=p_agresor AND f.estado='CONFIRMADA'
  ORDER BY f.creado_en DESC,f.id_ficha_atencion DESC LIMIT 1;
  IF ultima IS DISTINCT FROM p_ficha THEN RETURN; END IF;
  SELECT * INTO foto FROM new_horizons.agresores_ficha_atencion
    WHERE id_agresor=p_agresor AND ficha_atencion_id=p_ficha;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO identidad FROM new_horizons.persona_relacionada WHERE id=actual.persona_id FOR UPDATE;
  razon:=current_setting('new_horizons.motivo',true);
  IF nullif(btrim(razon),'') IS NULL THEN
    PERFORM set_config('new_horizons.motivo','Actualización desde ficha confirmada',true);
  END IF;
  UPDATE new_horizons.agresor SET
    edad=coalesce(foto.edad_atencion,edad),
    ocupacion=coalesce(nullif(btrim(foto.ocupacion_atencion),''),ocupacion),
    lugar_trabajo=coalesce(nullif(btrim(foto.lugar_trabajo_atencion),''),lugar_trabajo),
    horario_trabajo=coalesce(nullif(btrim(foto.horario_trabajo_atencion),''),horario_trabajo),
    ingreso_mensual=coalesce(foto.ingreso_mensual_atencion,ingreso_mensual),
    conocimiento_violencia_sexual=coalesce(foto.conocimiento_violencia_sexual_atencion,conocimiento_violencia_sexual)
  WHERE agresor_id=p_agresor AND
    (edad,ocupacion,lugar_trabajo,horario_trabajo,ingreso_mensual,conocimiento_violencia_sexual)
    IS DISTINCT FROM
    (coalesce(foto.edad_atencion,edad),coalesce(nullif(btrim(foto.ocupacion_atencion),''),ocupacion),
     coalesce(nullif(btrim(foto.lugar_trabajo_atencion),''),lugar_trabajo),coalesce(nullif(btrim(foto.horario_trabajo_atencion),''),horario_trabajo),
     coalesce(foto.ingreso_mensual_atencion,ingreso_mensual),coalesce(foto.conocimiento_violencia_sexual_atencion,conocimiento_violencia_sexual));
  UPDATE new_horizons.persona_relacionada SET
    nombre=coalesce(foto.nombre_atencion,nombre),
    cui=coalesce(foto.documento_atencion,cui),
    tipo_documento=CASE WHEN foto.documento_atencion IS NOT NULL THEN coalesce(foto.tipo_documento_atencion,tipo_documento) ELSE tipo_documento END,
    otro_tipo_documento=CASE
      WHEN foto.documento_atencion IS NULL OR foto.tipo_documento_atencion IS NULL THEN otro_tipo_documento
      WHEN foto.tipo_documento_atencion='OTRO' THEN coalesce(foto.otro_tipo_documento_atencion,otro_tipo_documento)
      ELSE NULL END
  WHERE id=actual.persona_id AND
    (nombre,cui,tipo_documento,otro_tipo_documento) IS DISTINCT FROM
    (coalesce(foto.nombre_atencion,nombre),coalesce(foto.documento_atencion,cui),
     CASE WHEN foto.documento_atencion IS NOT NULL THEN coalesce(foto.tipo_documento_atencion,tipo_documento) ELSE tipo_documento END,
     CASE WHEN foto.documento_atencion IS NULL OR foto.tipo_documento_atencion IS NULL THEN otro_tipo_documento
          WHEN foto.tipo_documento_atencion='OTRO' THEN coalesce(foto.otro_tipo_documento_atencion,otro_tipo_documento) ELSE NULL END);
  IF nullif(btrim(razon),'') IS NULL THEN PERFORM set_config('new_horizons.motivo',coalesce(razon,''),true); END IF;
END $$;
REVOKE ALL ON FUNCTION new_horizons.sincronizar_agresor_ficha(bigint,bigint) FROM PUBLIC;

CREATE FUNCTION new_horizons.sincronizar_agresor_al_guardar_relacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.id_agresor,NEW.ficha_atencion_id) IS DISTINCT FROM (OLD.id_agresor,OLD.ficha_atencion_id) THEN
    RAISE EXCEPTION 'No se puede trasladar la fotografía de agresor entre fichas';
  END IF;
  PERFORM new_horizons.sincronizar_agresor_ficha(NEW.id_agresor,NEW.ficha_atencion_id);
  RETURN NEW;
END $$;
CREATE TRIGGER sincronizar_agresor_confirmado AFTER INSERT OR UPDATE ON new_horizons.agresores_ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.sincronizar_agresor_al_guardar_relacion();

CREATE FUNCTION new_horizons.sincronizar_agresores_al_confirmar() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE item record;
BEGIN
  IF NEW.estado='CONFIRMADA' AND OLD.estado IS DISTINCT FROM NEW.estado THEN
    FOR item IN SELECT id_agresor FROM new_horizons.agresores_ficha_atencion
      WHERE ficha_atencion_id=NEW.id_ficha_atencion ORDER BY id_agresor LOOP
      PERFORM new_horizons.sincronizar_agresor_ficha(item.id_agresor,NEW.id_ficha_atencion);
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER sincronizar_agresores_confirmacion AFTER UPDATE OF estado ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.sincronizar_agresores_al_confirmar();
COMMIT;

-- ===== Origen histórico: 088_documentos_identificacion_beneficiaria.sql =====
-- D-54: documentos vigentes de la mujer y documento utilizado en cada atención.
BEGIN;
LOCK TABLE new_horizons.beneficiaria, new_horizons.ficha_atencion_seccion,
  new_horizons.ficha_atencion_foto_demografica, new_horizons.formulario_area IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.beneficiaria WHERE cui IS NOT NULL OR pais_cui_id IS NOT NULL)
     OR EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_seccion
       WHERE seccion='identificacion' AND (nullif(btrim(contenido->>'documentoAlternativo'),'') IS NOT NULL
         OR nullif(btrim(contenido->>'otroTipoDocumento'),'') IS NOT NULL)) THEN
    RAISE EXCEPTION 'Los documentos de identificación existentes requieren conciliación previa';
  END IF;
END $$;
CREATE TABLE new_horizons.documento_identificacion_beneficiaria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  beneficiaria_id bigint NOT NULL REFERENCES new_horizons.beneficiaria(id_beneficiaria),
  tipo_documento varchar(20) NOT NULL CHECK (tipo_documento IN ('DPI_CUI','PASAPORTE','OTRO')),
  numero text NOT NULL CHECK (length(btrim(numero))>0),
  otro_tipo_documento text,
  pais_emisor_id bigint REFERENCES new_horizons.pais(pais_id),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version>0),
  UNIQUE (beneficiaria_id,tipo_documento,numero)
);
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.documento_identificacion_beneficiaria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.documento_identificacion_beneficiaria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.documento_identificacion_beneficiaria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
-- La vista previa mostraba la identidad vigente; la atención conserva su propia fotografía.
DROP VIEW new_horizons.v_identidad_formulario;
ALTER TABLE new_horizons.beneficiaria DROP COLUMN cui, DROP COLUMN pais_cui_id;
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD COLUMN tipo_documento_atencion varchar(20) CHECK (tipo_documento_atencion IN ('DPI_CUI','PASAPORTE','OTRO')),
  ADD COLUMN documento_identificacion_atencion text CHECK (documento_identificacion_atencion IS NULL OR length(btrim(documento_identificacion_atencion))>0);
ALTER TABLE new_horizons.formulario_area
  ADD COLUMN tipo_documento_atencion varchar(20) CHECK (tipo_documento_atencion IN ('DPI_CUI','PASAPORTE','OTRO'));
CREATE VIEW new_horizons.v_identidad_formulario AS
  SELECT f.id AS formulario_id,f.expediente_id,e.beneficiaria_id,f.nino_id,
    f.nombre_atencion AS nombre,f.documento_identificacion_atencion AS documento,
    f.tipo_documento_atencion AS tipo_documento,f.fecha_nacimiento_atencion AS fecha_nac,
    CASE WHEN f.fecha_nacimiento_atencion IS NOT NULL THEN
      extract(year FROM age((f.fecha_atencion AT TIME ZONE 'America/Guatemala')::date,f.fecha_nacimiento_atencion))::integer
    END AS edad_a_la_atencion
  FROM new_horizons.formulario_area f
  JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id;
REVOKE ALL ON new_horizons.documento_identificacion_beneficiaria FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 089_prioridad_documento_identidad.sql =====
-- D-54: el DPI tiene prioridad sobre documentos alternativos, sin descartarlos.
BEGIN;
CREATE VIEW new_horizons.v_documentos_beneficiaria_priorizados WITH (security_invoker=true) AS
  SELECT d.id,d.beneficiaria_id,d.tipo_documento,d.numero,d.otro_tipo_documento,d.pais_emisor_id,
    CASE WHEN d.tipo_documento='DPI_CUI' THEN 0 ELSE 1 END AS prioridad
  FROM new_horizons.documento_identificacion_beneficiaria d;
REVOKE ALL ON new_horizons.v_documentos_beneficiaria_priorizados FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 090_identidad_responsable_guarderia.sql =====
-- D-56: una autorización conserva sus datos declarados y reutiliza la identidad conocida.
BEGIN;
LOCK TABLE new_horizons.guarderia_responsable IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.guarderia_responsable) THEN
    RAISE EXCEPTION 'Los responsables existentes requieren conciliación previa de identidad';
  END IF;
END $$;
ALTER TABLE new_horizons.guarderia_responsable
  ADD COLUMN persona_relacionada_id bigint REFERENCES new_horizons.persona_relacionada(id);

CREATE FUNCTION new_horizons.validar_identidad_responsable_guarderia() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE encontrada new_horizons.persona_relacionada%ROWTYPE;
BEGIN
  -- Se compara al crear o cambiar el vínculo; después la fotografía puede diferir del dato vigente.
  IF TG_OP='UPDATE' AND (NEW.persona_relacionada_id,NEW.cui) IS NOT DISTINCT FROM (OLD.persona_relacionada_id,OLD.cui) THEN
    RETURN NEW;
  END IF;
  SELECT * INTO encontrada FROM new_horizons.persona_relacionada p
    WHERE p.cui=NEW.cui AND (p.tipo_documento='DPI_CUI' OR p.tipo_documento IS NULL) FOR SHARE;
  IF FOUND THEN
    IF NEW.persona_relacionada_id IS NOT NULL AND NEW.persona_relacionada_id<>encontrada.id THEN
      RAISE EXCEPTION 'El DPI corresponde a otra identidad' USING ERRCODE='23514';
    END IF;
    NEW.persona_relacionada_id:=encontrada.id;
    IF NEW.nombre IS DISTINCT FROM encontrada.nombre
       OR (encontrada.telefono IS NOT NULL AND NEW.telefono IS DISTINCT FROM encontrada.telefono) THEN
      RAISE EXCEPTION 'Los datos no coinciden con la identidad existente' USING ERRCODE='23514';
    END IF;
  ELSIF NEW.persona_relacionada_id IS NOT NULL THEN
    RAISE EXCEPTION 'El DPI no corresponde a la identidad seleccionada' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER identidad_responsable BEFORE INSERT OR UPDATE ON new_horizons.guarderia_responsable
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_identidad_responsable_guarderia();
COMMIT;

-- ===== Origen histórico: 091_identificacion_fuera_json.sql =====
-- D-54: los documentos se almacenan estructurados; las secciones narrativas se conservan.
BEGIN;
LOCK TABLE new_horizons.ficha_atencion_seccion, new_horizons.documento_identificacion_beneficiaria IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_seccion WHERE seccion='identificacion'
      AND contenido ?| ARRAY['tipoDocumento','documentoAlternativo','otroTipoDocumento']) THEN
    RAISE EXCEPTION 'Los campos de identificación en JSON requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_seccion ADD CONSTRAINT ck_identificacion_documentos_fuera_json
  CHECK (seccion<>'identificacion' OR NOT (contenido ?| ARRAY['tipoDocumento','documentoAlternativo','otroTipoDocumento']));
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD COLUMN otro_tipo_documento_atencion text;
ALTER TABLE new_horizons.formulario_area
  ADD COLUMN otro_tipo_documento_atencion text;

CREATE FUNCTION new_horizons.registrar_otro_tipo_documento_beneficiaria() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE normalizado text;
BEGIN
  IF NEW.tipo_documento='OTRO' THEN
    normalizado:=new_horizons.normalizar_valor_otro(NEW.otro_tipo_documento);
    IF normalizado IS NOT NULL THEN
      INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
        VALUES('identificacion','otroTipoDocumento',normalizado)
        ON CONFLICT (seccion,campo,valor_normalizado) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER registrar_otro_tipo_documento AFTER INSERT OR UPDATE OF tipo_documento,otro_tipo_documento
  ON new_horizons.documento_identificacion_beneficiaria FOR EACH ROW
  EXECUTE FUNCTION new_horizons.registrar_otro_tipo_documento_beneficiaria();
COMMIT;

-- ===== Origen histórico: 092_vincular_responsable_identidad_posterior.sql =====
-- D-56: también se enlaza si la identidad compartida se registra después de la autorización.
BEGIN;
CREATE OR REPLACE FUNCTION new_horizons.validar_identidad_responsable_guarderia() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE encontrada new_horizons.persona_relacionada%ROWTYPE;
BEGIN
  IF TG_OP='UPDATE' AND (NEW.persona_relacionada_id,NEW.cui) IS NOT DISTINCT FROM (OLD.persona_relacionada_id,OLD.cui) THEN
    RETURN NEW;
  END IF;
  -- Ambas rutas serializan la comprobación aunque la identidad aún no exista.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.cui,0));
  SELECT * INTO encontrada FROM new_horizons.persona_relacionada p
    WHERE p.cui=NEW.cui AND (p.tipo_documento='DPI_CUI' OR p.tipo_documento IS NULL) FOR SHARE;
  IF FOUND THEN
    IF NEW.persona_relacionada_id IS NOT NULL AND NEW.persona_relacionada_id<>encontrada.id THEN
      RAISE EXCEPTION 'El DPI corresponde a otra identidad' USING ERRCODE='23514';
    END IF;
    NEW.persona_relacionada_id:=encontrada.id;
    IF NEW.nombre IS DISTINCT FROM encontrada.nombre
       OR (encontrada.telefono IS NOT NULL AND NEW.telefono IS DISTINCT FROM encontrada.telefono) THEN
      RAISE EXCEPTION 'Los datos no coinciden con la identidad existente' USING ERRCODE='23514';
    END IF;
  ELSIF NEW.persona_relacionada_id IS NOT NULL THEN
    RAISE EXCEPTION 'El DPI no corresponde a la identidad seleccionada' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION new_horizons.bloquear_identidad_dpi() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.cui IS NOT NULL AND btrim(NEW.cui)<>'' AND (NEW.tipo_documento='DPI_CUI' OR NEW.tipo_documento IS NULL) THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.cui,0));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER bloquear_identidad_responsable BEFORE INSERT OR UPDATE OF cui,tipo_documento
  ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.bloquear_identidad_dpi();

CREATE FUNCTION new_horizons.vincular_responsables_identidad() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE razon text;
BEGIN
  IF NEW.cui IS NULL OR btrim(NEW.cui)='' OR (NEW.tipo_documento IS NOT NULL AND NEW.tipo_documento<>'DPI_CUI') THEN
    RETURN NEW;
  END IF;
  razon:=current_setting('new_horizons.motivo',true);
  IF nullif(btrim(razon),'') IS NULL THEN
    PERFORM set_config('new_horizons.motivo','Vinculación de identidad existente',true);
  END IF;
  UPDATE new_horizons.guarderia_responsable SET persona_relacionada_id=NEW.id
    WHERE cui=NEW.cui AND persona_relacionada_id IS NULL;
  IF nullif(btrim(razon),'') IS NULL THEN PERFORM set_config('new_horizons.motivo',coalesce(razon,''),true); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER vincular_responsables AFTER INSERT OR UPDATE OF cui,tipo_documento
  ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.vincular_responsables_identidad();
COMMIT;

-- ===== Origen histórico: 093_estudia_actualmente_booleano.sql =====
-- D-58: el estado de estudio sí/no es un atributo, no un catálogo.
BEGIN;
LOCK TABLE new_horizons.beneficiaria, new_horizons.estado_estudio IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.beneficiaria WHERE estado_estudio_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Los estados de estudio registrados requieren conciliación previa';
  END IF;
  IF EXISTS(SELECT 1 FROM new_horizons.estado_estudio WHERE nombre IS NULL OR lower(btrim(nombre)) NOT IN ('sí','si','no')) THEN
    RAISE EXCEPTION 'El catálogo contiene estados de estudio adicionales que requieren revisión';
  END IF;
END $$;
ALTER TABLE new_horizons.beneficiaria
  ADD COLUMN estudia_actualmente boolean,
  DROP COLUMN estado_estudio_id;
DROP TABLE new_horizons.estado_estudio;
COMMENT ON COLUMN new_horizons.beneficiaria.estudia_actualmente IS
  'Indica si la mujer estudia actualmente; NULL significa sin dato.';
COMMIT;

-- ===== Origen histórico: 094_estado_albergue_derivado.sql =====
-- D-59: ingreso, egreso y movimientos son la fuente del estado de estancia.
BEGIN;
LOCK TABLE new_horizons.activos_albergue, new_horizons.movimiento_albergue,
  new_horizons.estado_albergue IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.activos_albergue WHERE estado_albergue_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Los estados de Albergue registrados requieren conciliación previa';
  END IF;
  IF EXISTS(SELECT 1 FROM new_horizons.estado_albergue WHERE nombre IS NULL OR lower(btrim(nombre))<>'inactivo') THEN
    RAISE EXCEPTION 'El catálogo contiene estados de Albergue que requieren revisión';
  END IF;
END $$;
ALTER TABLE new_horizons.activos_albergue DROP COLUMN estado_albergue_id;
DROP TABLE new_horizons.estado_albergue;
CREATE VIEW new_horizons.v_estado_estancia_albergue WITH (security_invoker=true) AS
  SELECT e.activo_albergue_id,e.fecha_ingreso,e.fecha_egreso,
    (e.fecha_egreso IS NULL) AS estancia_abierta,
    EXISTS(SELECT 1 FROM new_horizons.movimiento_albergue m
      WHERE m.activo_albergue_id=e.activo_albergue_id AND m.entrada IS NULL) AS salida_temporal_pendiente
  FROM new_horizons.activos_albergue e;
REVOKE ALL ON new_horizons.v_estado_estancia_albergue FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 095_acompanante_ficha_inicial.sql =====
-- D-60: el acompañante pertenece a la ficha y conserva su declaración.
BEGIN;
LOCK TABLE new_horizons.tipo_acompanante, new_horizons.beneficiaria IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS(SELECT 1 FROM new_horizons.tipo_acompanante)
     OR EXISTS(SELECT 1 FROM new_horizons.beneficiaria WHERE tipo_acompanante_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Los tipos de acompañante existentes requieren conciliación previa';
  END IF;
END $$;
ALTER TABLE new_horizons.beneficiaria DROP COLUMN tipo_acompanante_id;
DROP TABLE new_horizons.tipo_acompanante;

CREATE TABLE new_horizons.parentesco_acompanante (
  codigo varchar(20) PRIMARY KEY,
  nombre varchar(40) NOT NULL UNIQUE
);
INSERT INTO new_horizons.parentesco_acompanante(codigo,nombre) VALUES
  ('MADRE','Madre'),('PADRE','Padre'),('ABUELA','Abuela'),('ABUELO','Abuelo'),
  ('HERMANA','Hermana'),('HERMANO','Hermano'),('TIA','Tía'),('TIO','Tío'),('OTRO','Otro');

CREATE TABLE new_horizons.acompanante_ficha_inicial (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL UNIQUE REFERENCES new_horizons.ficha_atencion(id_ficha_atencion),
  persona_relacionada_id bigint REFERENCES new_horizons.persona_relacionada(id),
  nombre text CHECK (nombre IS NULL OR length(btrim(nombre))>0),
  dpi text CHECK (dpi IS NULL OR length(btrim(dpi))>0),
  parentesco_codigo varchar(20) REFERENCES new_horizons.parentesco_acompanante(codigo),
  otro_parentesco text CHECK (otro_parentesco IS NULL OR length(btrim(otro_parentesco))>0),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version>0)
);

CREATE FUNCTION new_horizons.validar_acompanante_inicial() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE existente new_horizons.persona_relacionada%ROWTYPE; tipo_ficha text;
BEGIN
  IF TG_OP='UPDATE' AND NEW.ficha_atencion_id IS DISTINCT FROM OLD.ficha_atencion_id THEN
    RAISE EXCEPTION 'No se puede trasladar el acompañante entre fichas' USING ERRCODE='23514';
  END IF;
  SELECT tipo INTO tipo_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id FOR SHARE;
  IF NOT FOUND OR tipo_ficha<>'INICIAL' THEN
    RAISE EXCEPTION 'El acompañante pertenece a una ficha inicial' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND (NEW.persona_relacionada_id,NEW.dpi) IS NOT DISTINCT FROM (OLD.persona_relacionada_id,OLD.dpi) THEN
    RETURN NEW;
  END IF;
  IF NEW.dpi IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.dpi,0));
    SELECT * INTO existente FROM new_horizons.persona_relacionada p
      WHERE p.cui=NEW.dpi AND (p.tipo_documento='DPI_CUI' OR p.tipo_documento IS NULL) FOR SHARE;
    IF FOUND THEN
      IF NEW.persona_relacionada_id IS NOT NULL AND NEW.persona_relacionada_id<>existente.id THEN
        RAISE EXCEPTION 'El DPI corresponde a otra identidad' USING ERRCODE='23514';
      END IF;
      NEW.persona_relacionada_id:=existente.id;
    END IF;
  END IF;
  IF NEW.persona_relacionada_id IS NOT NULL THEN
    SELECT * INTO existente FROM new_horizons.persona_relacionada WHERE id=NEW.persona_relacionada_id FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Identidad inexistente' USING ERRCODE='23503'; END IF;
    IF NEW.dpi IS NOT NULL AND existente.cui IS NOT NULL AND
       (existente.cui<>NEW.dpi OR (existente.tipo_documento IS NOT NULL AND existente.tipo_documento<>'DPI_CUI')) THEN
      RAISE EXCEPTION 'El DPI no corresponde a la identidad seleccionada' USING ERRCODE='23514';
    END IF;
    IF NEW.nombre IS NOT NULL AND NEW.nombre IS DISTINCT FROM existente.nombre THEN
      RAISE EXCEPTION 'El nombre no coincide con la identidad existente' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_acompanante BEFORE INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_acompanante_inicial();
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.acompanante_ficha_inicial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.acompanante_ficha_inicial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

CREATE OR REPLACE FUNCTION new_horizons.vincular_responsables_identidad() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE razon text;
BEGIN
  IF NEW.cui IS NULL OR btrim(NEW.cui)='' OR (NEW.tipo_documento IS NOT NULL AND NEW.tipo_documento<>'DPI_CUI') THEN
    RETURN NEW;
  END IF;
  razon:=current_setting('new_horizons.motivo',true);
  IF nullif(btrim(razon),'') IS NULL THEN PERFORM set_config('new_horizons.motivo','Vinculación de identidad existente',true); END IF;
  UPDATE new_horizons.guarderia_responsable SET persona_relacionada_id=NEW.id
    WHERE cui=NEW.cui AND persona_relacionada_id IS NULL;
  UPDATE new_horizons.acompanante_ficha_inicial SET persona_relacionada_id=NEW.id
    WHERE dpi=NEW.cui AND persona_relacionada_id IS NULL;
  IF nullif(btrim(razon),'') IS NULL THEN PERFORM set_config('new_horizons.motivo',coalesce(razon,''),true); END IF;
  RETURN NEW;
END $$;

CREATE VIEW new_horizons.v_aviso_dpi_acompanante WITH (security_invoker=true) AS
  SELECT ficha_atencion_id,(dpi IS NULL) AS falta_dpi FROM new_horizons.acompanante_ficha_inicial;
REVOKE ALL ON new_horizons.acompanante_ficha_inicial,new_horizons.parentesco_acompanante,
  new_horizons.v_aviso_dpi_acompanante FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 096_validar_acompanante_confirmacion.sql =====
-- D-60: clasificación de edad y requisito de acompañante al confirmar ficha inicial.
BEGIN;
ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN consideracion_edad varchar(5) CHECK (consideracion_edad IN ('MENOR','MAYOR')),
  ADD CONSTRAINT ck_consideracion_solo_ficha_inicial CHECK (tipo='INICIAL' OR consideracion_edad IS NULL);

CREATE FUNCTION new_horizons.clasificar_edad_ficha_inicial() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE nacimiento date; fecha_atencion date; esperada text;
BEGIN
  IF NEW.tipo<>'INICIAL' OR NEW.estado<>'CONFIRMADA' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NEW; END IF;
  SELECT b.fecha_nac INTO nacimiento FROM new_horizons.expediente e
    JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
    WHERE e.id_expediente=NEW.expediente_id;
  IF nacimiento IS NULL THEN RAISE EXCEPTION 'La fecha de nacimiento es necesaria para confirmar la ficha inicial' USING ERRCODE='23514'; END IF;
  IF NEW.fecha IS NULL THEN RAISE EXCEPTION 'La fecha de atención es necesaria para confirmar la ficha inicial' USING ERRCODE='23514'; END IF;
  fecha_atencion:=(NEW.fecha AT TIME ZONE 'America/Guatemala')::date;
  IF fecha_atencion<(nacimiento+interval '18 years')::date THEN esperada:='MENOR';
  ELSIF fecha_atencion>=(nacimiento+interval '19 years')::date THEN esperada:='MAYOR';
  ELSE
    IF NEW.consideracion_edad IS NULL THEN
      RAISE EXCEPTION 'Seleccione la consideración de edad durante el período de gracia' USING ERRCODE='23514';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.consideracion_edad IS NOT NULL AND NEW.consideracion_edad<>esperada THEN
    RAISE EXCEPTION 'La consideración de edad no corresponde a la fecha de atención' USING ERRCODE='23514';
  END IF;
  NEW.consideracion_edad:=esperada;
  RETURN NEW;
END $$;
CREATE TRIGGER clasificar_edad_inicial BEFORE INSERT OR UPDATE OF estado ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.clasificar_edad_ficha_inicial();

CREATE FUNCTION new_horizons.validar_acompanante_al_confirmar() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE fid bigint; f new_horizons.ficha_atencion%ROWTYPE; a new_horizons.acompanante_ficha_inicial%ROWTYPE;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NULL; END IF;
    fid:=NEW.id_ficha_atencion;
  ELSE fid:=NEW.ficha_atencion_id; END IF;
  SELECT * INTO f FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=fid;
  IF NOT FOUND OR f.tipo<>'INICIAL' OR f.estado<>'CONFIRMADA' THEN RETURN NULL; END IF;
  SELECT * INTO a FROM new_horizons.acompanante_ficha_inicial WHERE ficha_atencion_id=fid;
  IF a.id IS NOT NULL AND (a.nombre IS NULL OR a.parentesco_codigo IS NULL) THEN
    RAISE EXCEPTION 'El acompañante requiere nombre y parentesco' USING ERRCODE='23514';
  END IF;
  IF a.parentesco_codigo='OTRO' AND a.otro_parentesco IS NULL THEN
    RAISE EXCEPTION 'Especifique el parentesco del acompañante' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER validar_acompanante_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_acompanante_al_confirmar();
CREATE CONSTRAINT TRIGGER validar_acompanante_confirmado AFTER INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_acompanante_al_confirmar();

CREATE FUNCTION new_horizons.validar_nombre_acompanante_borrador() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE nombre_vigente text; estado_ficha text;
BEGIN
  IF NEW.persona_relacionada_id IS NULL OR NEW.nombre IS NULL THEN RETURN NEW; END IF;
  SELECT estado INTO estado_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
  IF estado_ficha='BORRADOR' THEN
    SELECT nombre INTO nombre_vigente FROM new_horizons.persona_relacionada WHERE id=NEW.persona_relacionada_id;
    IF NEW.nombre IS DISTINCT FROM nombre_vigente THEN
      RAISE EXCEPTION 'El nombre no coincide con la identidad existente' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_nombre_borrador BEFORE INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_nombre_acompanante_borrador();

CREATE VIEW new_horizons.v_revision_edad_ficha_inicial WITH (security_invoker=true) AS
  SELECT f.id_ficha_atencion,f.consideracion_edad,
    CASE WHEN f.fecha IS NOT NULL AND coalesce(foto.fecha_nacimiento,b.fecha_nac) IS NOT NULL THEN
      (f.fecha AT TIME ZONE 'America/Guatemala')::date >= (coalesce(foto.fecha_nacimiento,b.fecha_nac)+interval '18 years')::date
      AND (f.fecha AT TIME ZONE 'America/Guatemala')::date < (coalesce(foto.fecha_nacimiento,b.fecha_nac)+interval '19 years')::date
    END AS verificar_informacion_gracia,
    CASE WHEN a.id IS NOT NULL THEN a.dpi IS NULL END AS falta_dpi_acompanante
  FROM new_horizons.ficha_atencion f JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
    JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
    LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
    LEFT JOIN new_horizons.acompanante_ficha_inicial a ON a.ficha_atencion_id=f.id_ficha_atencion
  WHERE f.tipo='INICIAL';
REVOKE ALL ON new_horizons.v_revision_edad_ficha_inicial FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 097_formulario_area_normalizada.sql =====
-- El área se obtiene del tipo de formulario; se conservan las reglas de integridad.
BEGIN;
LOCK TABLE new_horizons.formulario_area, new_horizons.tipo_formulario IN ACCESS EXCLUSIVE MODE;

-- La clave anterior impedía cambiar el área de un tipo usado; se preserva esa garantía.
CREATE FUNCTION new_horizons.proteger_area_tipo_formulario() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.area_id IS DISTINCT FROM OLD.area_id AND EXISTS
     (SELECT 1 FROM new_horizons.formulario_area WHERE tipo=OLD.codigo) THEN
    RAISE EXCEPTION 'No se puede cambiar el área de un tipo utilizado' USING ERRCODE='23503';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER area_tipo_inmutable BEFORE UPDATE OF area_id ON new_horizons.tipo_formulario
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_area_tipo_formulario();

ALTER TABLE new_horizons.formulario_area
  DROP CONSTRAINT formulario_area_tipo_area_id_fkey,
  DROP COLUMN area_id,
  ADD CONSTRAINT formulario_area_tipo_fkey FOREIGN KEY (tipo) REFERENCES new_horizons.tipo_formulario(codigo);

CREATE OR REPLACE FUNCTION new_horizons.proteger_cabecera() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (NEW.expediente_id,NEW.nino_id,NEW.tipo) IS DISTINCT FROM (OLD.expediente_id,OLD.nino_id,OLD.tipo) THEN
    RAISE EXCEPTION 'No se permite cambiar el expediente, sujeto o tipo';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION new_horizons.validar_firma() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.firma_documento_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM new_horizons.documento_area d
    JOIN new_horizons.tipo_formulario t ON t.codigo=NEW.tipo
    WHERE d.id=NEW.firma_documento_id AND d.expediente_id=NEW.expediente_id AND d.area_id=t.area_id
  ) THEN
    RAISE EXCEPTION 'La firma debe pertenecer al mismo expediente y área';
  END IF;
  RETURN NULL;
END $$;

CREATE INDEX ix_formulario_expediente ON new_horizons.formulario_area(expediente_id,tipo,fecha_atencion);
CREATE INDEX ix_formulario_nino ON new_horizons.formulario_area(nino_id,tipo,fecha_atencion) WHERE nino_id IS NOT NULL;
COMMIT;

-- ===== Origen histórico: 098_auditoria_albergue.sql =====
-- Auditoría transaccional de estancias, movimientos y eventos de Albergue.
BEGIN;
CREATE FUNCTION new_horizons.auditar_albergue() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint; razon text; fila jsonb; registro text;
BEGIN
  actor:=nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  razon:=nullif(btrim(current_setting('new_horizons.motivo',true)),'');
  IF actor IS NULL THEN RAISE EXCEPTION 'Se requiere SET LOCAL new_horizons.actor_id'; END IF;
  fila:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  registro:=fila->>TG_ARGV[0];
  IF registro IS NULL THEN RAISE EXCEPTION 'No se pudo identificar el registro auditado'; END IF;
  INSERT INTO new_horizons.revision_registro(tabla,registro_id,operacion,anterior,nuevo,actor_id,motivo)
    VALUES(TG_TABLE_NAME,registro,TG_OP,CASE WHEN TG_OP IN ('UPDATE','DELETE') THEN to_jsonb(OLD) END,
      CASE WHEN TG_OP IN ('INSERT','UPDATE') THEN to_jsonb(NEW) END,actor,razon);
  RETURN NULL;
END $$;
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE OR DELETE ON new_horizons.activos_albergue
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_albergue('activo_albergue_id');
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE OR DELETE ON new_horizons.movimiento_albergue
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_albergue('movimiento_albergue_id');
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE OR DELETE ON new_horizons.evento_albergue
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_albergue('id');
COMMIT;



