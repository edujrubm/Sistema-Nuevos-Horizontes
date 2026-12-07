-- Demografía, residencia y fuentes de reportes.
-- Consolidación autorizada de las migraciones históricas 39-50.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 039_nacionalidad_pais.sql =====
-- La nacionalidad usa el catálogo de países, sin sustituir el país de origen.
-- El texto declarado anterior se conserva hasta su conciliación revisada.
BEGIN;
ALTER TABLE new_horizons.beneficiaria
  ADD COLUMN nacionalidad_pais_id bigint REFERENCES new_horizons.pais(pais_id);
CREATE INDEX ix_beneficiaria_nacionalidad_pais
  ON new_horizons.beneficiaria(nacionalidad_pais_id);
COMMIT;

-- ===== Origen histórico: 040_acciones_entrada_evolutiva.sql =====
-- Versiona el catálogo de acciones ya acordado y el vínculo local existente.
-- No interpreta ni traslada entradas de la hoja evolutiva histórica.
BEGIN;

DO $$
DECLARE filas bigint;
BEGIN
  IF to_regclass('new_horizons.hoja_evolutiva') IS NOT NULL THEN
    LOCK TABLE new_horizons.hoja_evolutiva IN ACCESS EXCLUSIVE MODE;
    SELECT count(*) INTO filas FROM new_horizons.hoja_evolutiva;
    IF filas > 0 THEN
      RAISE EXCEPTION 'La hoja evolutiva histórica contiene % filas; requiere conciliación',filas;
    END IF;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS new_horizons.tipo_accion_evolutiva (
  tipo_accion_evolutiva_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo varchar(60) NOT NULL UNIQUE,
  nombre varchar(150) NOT NULL UNIQUE,
  activo boolean NOT NULL DEFAULT true,
  orden smallint NOT NULL CHECK (orden > 0)
);

DO $$
DECLARE item record; existente text;
BEGIN
  FOR item IN SELECT * FROM (VALUES
    ('ATENCION_INICIAL','Atención Inicial',1),
    ('AREA_LEGAL','Área Legal',2),
    ('AREA_PSICOLOGICA','Área Psicológica',3),
    ('AREA_TRABAJO_SOCIAL','Área de Trabajo Social',4),
    ('AREA_MEDICA','Área Médica',5),
    ('AREA_ALBERGUE_TEMPORAL','Área de Albergue Temporal',6),
    ('MUJERES_SEGUIMIENTO','Mujeres de Seguimiento',7),
    ('ACCIONES_MUJERES_SEGUIMIENTO','Acciones de Mujeres de Seguimiento',8),
    ('APOYO_MUJERES_TURNO','Apoyo a Mujeres en Horario de Turno',9),
    ('APOYO_TELEFONICO','Apoyo Telefónico',10),
    ('APOYO_TELEFONICO_TURNO','Apoyo Telefónico en Horario de Turno',11),
    ('REUNION_DISCUSION_PROCESOS','Reunión de Discusión de los Procesos',12),
    ('REUNION_GRUPO_FAMILIAR','Reuniones con el Grupo Familiar de las Mujeres',13),
    ('ACOMPANIAMIENTO','Acompañamientos',14),
    ('REUNION_COORDINADORAS_CAIMU','Reunión de Coordinadoras CAIMU',15),
    ('REUNION_EQUIPO_TRABAJO','Reunión con el Equipo de Trabajo',16),
    ('ACCIONES_ADMINISTRATIVAS','Acciones Administrativas',17),
    ('ESTRATEGIA_INTERVENCION','Estrategia de Intervención',18)
  ) AS aprobados(codigo,nombre,orden)
  LOOP
    SELECT nombre INTO existente FROM new_horizons.tipo_accion_evolutiva WHERE codigo=item.codigo;
    IF FOUND AND existente <> item.nombre THEN
      RAISE EXCEPTION 'El código de acción % tiene un nombre distinto',item.codigo;
    END IF;
    IF NOT FOUND THEN
      INSERT INTO new_horizons.tipo_accion_evolutiva(codigo,nombre,orden)
        VALUES(item.codigo,item.nombre,item.orden);
    END IF;
  END LOOP;
END $$;

ALTER TABLE new_horizons.entrada_evolutiva
  ADD COLUMN IF NOT EXISTS tipo_accion_evolutiva_id bigint;
DO $$
DECLARE atributo smallint;
BEGIN
  SELECT attnum INTO STRICT atributo FROM pg_attribute
    WHERE attrelid='new_horizons.entrada_evolutiva'::regclass
      AND attname='tipo_accion_evolutiva_id' AND NOT attisdropped;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid='new_horizons.entrada_evolutiva'::regclass AND contype='f'
      AND conkey=ARRAY[atributo]::smallint[]
      AND confrelid='new_horizons.tipo_accion_evolutiva'::regclass AND convalidated) THEN
    ALTER TABLE new_horizons.entrada_evolutiva
      ADD CONSTRAINT fk_entrada_tipo_accion_evolutiva
      FOREIGN KEY(tipo_accion_evolutiva_id)
      REFERENCES new_horizons.tipo_accion_evolutiva(tipo_accion_evolutiva_id);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS ix_entrada_evolutiva_tipo_accion
  ON new_horizons.entrada_evolutiva(tipo_accion_evolutiva_id,fecha_atencion);

-- No se usa CASCADE: dependencias externas inesperadas revierten la operación.
DROP TABLE IF EXISTS new_horizons.hoja_evolutiva;
COMMIT;

-- ===== Origen histórico: 041_derivaciones_area.sql =====
-- Reproduce el registro local de derivaciones posteriores por área.
BEGIN;

CREATE TABLE IF NOT EXISTS new_horizons.derivacion_area (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  formulario_id bigint NOT NULL REFERENCES new_horizons.formulario_area(id),
  tipo_destino varchar(10) NOT NULL CHECK (tipo_destino IN ('INTERNA','EXTERNA')),
  referencia_interna_id bigint REFERENCES new_horizons.referencia_interna(referencia_interna_id),
  referencia_externa_id bigint REFERENCES new_horizons.referencia_externa(referencia_externa_id),
  motivo text NOT NULL CHECK (length(btrim(motivo)) > 0),
  fecha_derivacion timestamptz NOT NULL,
  registrado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  motivo_cambio text,
  CONSTRAINT ck_derivacion_area_destino CHECK (
    (tipo_destino='INTERNA' AND referencia_interna_id IS NOT NULL AND referencia_externa_id IS NULL)
    OR (tipo_destino='EXTERNA' AND referencia_interna_id IS NULL AND referencia_externa_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS ix_derivacion_area_formulario_fecha
  ON new_horizons.derivacion_area(formulario_id,fecha_derivacion DESC,id DESC);

CREATE OR REPLACE FUNCTION new_horizons.proteger_origen_derivacion_area()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.formulario_id IS DISTINCT FROM OLD.formulario_id THEN
    RAISE EXCEPTION 'No se permite trasladar una derivación entre formularios';
  END IF;
  RETURN NEW;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='new_horizons.derivacion_area'::regclass AND tgname='versionar' AND NOT tgisinternal) THEN
    CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='new_horizons.derivacion_area'::regclass AND tgname='auditoria' AND NOT tgisinternal) THEN
    CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='new_horizons.derivacion_area'::regclass AND tgname='sin_borrado' AND NOT tgisinternal) THEN
    CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='new_horizons.derivacion_area'::regclass AND tgname='origen_inmutable' AND NOT tgisinternal) THEN
    CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_derivacion_area();
  END IF;
END $$;
COMMIT;

-- ===== Origen histórico: 042_fotografia_demografica_ficha.sql =====
-- Fotografía de datos reportables al confirmar la atención. Los datos
-- anteriores no se inventan a partir del perfil vigente durante la migración.
BEGIN;

CREATE TABLE new_horizons.ficha_atencion_foto_demografica (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL UNIQUE REFERENCES new_horizons.ficha_atencion(id_ficha_atencion),
  fecha_nacimiento date,
  estado_civil_id bigint REFERENCES new_horizons.estado_civil(estado_civil_id),
  nivel_estudio_id bigint REFERENCES new_horizons.nivel_estudio(nivel_estudio_id),
  alfabetismo boolean,
  ocupacion_id bigint REFERENCES new_horizons.ocupacion(ocupacion_id),
  etnia_id bigint REFERENCES new_horizons.etnia(etnia_id),
  nacionalidad_pais_id bigint REFERENCES new_horizons.pais(pais_id),
  pais_origen_id bigint REFERENCES new_horizons.pais(pais_id),
  departamento_origen_id bigint,
  municipio_origen_id bigint,
  pais_residencia_id bigint REFERENCES new_horizons.pais(pais_id),
  departamento_residencia_id bigint,
  municipio_residencia_id bigint,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  FOREIGN KEY(departamento_origen_id,pais_origen_id)
    REFERENCES new_horizons.departamento(departamento_id,pais_id),
  FOREIGN KEY(municipio_origen_id,departamento_origen_id)
    REFERENCES new_horizons.municipio(municipio_id,departamento_id),
  FOREIGN KEY(departamento_residencia_id,pais_residencia_id)
    REFERENCES new_horizons.departamento(departamento_id,pais_id),
  FOREIGN KEY(municipio_residencia_id,departamento_residencia_id)
    REFERENCES new_horizons.municipio(municipio_id,departamento_id),
  CHECK (departamento_origen_id IS NULL OR pais_origen_id IS NOT NULL),
  CHECK (municipio_origen_id IS NULL OR departamento_origen_id IS NOT NULL),
  CHECK (departamento_residencia_id IS NULL OR pais_residencia_id IS NOT NULL),
  CHECK (municipio_residencia_id IS NULL OR departamento_residencia_id IS NOT NULL)
);

CREATE FUNCTION new_horizons.proteger_origen_foto_demografica()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.ficha_atencion_id IS DISTINCT FROM OLD.ficha_atencion_id THEN
    RAISE EXCEPTION 'No se permite trasladar una fotografía entre fichas';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_foto_demografica();
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
COMMIT;

-- ===== Origen histórico: 043_residencia_categoria_municipio.sql =====
-- Municipio es una categoría adicional cuando la residencia tiene municipio;
-- las demás categorías declaradas permanecen independientes.
BEGIN;
CREATE OR REPLACE VIEW new_horizons.residencia_categoria_transicion AS
SELECT r.id_residencia AS residencia_id, categoria.codigo, categoria.detalle
FROM new_horizons.residencia r
JOIN new_horizons.area_residencial a ON a.id_area_residencial=r.area_residencial_id
CROSS JOIN LATERAL (VALUES
  ('COLONIA',a.colonia::text),('BARRIO_POPULAR',a.barrio_popular::text),
  ('ASENTAMIENTO',a.asentamiento::text),('ZONA',a.zona::text),
  ('ALDEA',a.aldea::text),('CASERIO',a.caserio::text),
  ('CANTON',a.canton::text),('OTRO',a.otro::text)
) AS categoria(codigo,detalle)
WHERE categoria.detalle IS NOT NULL AND length(btrim(categoria.detalle)) > 0
UNION ALL
SELECT r.id_residencia, 'MUNICIPIO'::text, m.nombre::text
FROM new_horizons.residencia r
JOIN new_horizons.municipio m ON m.municipio_id=r.municipio_residencia_id;
COMMIT;

-- ===== Origen histórico: 044_normalizar_categorias_residenciales.sql =====
-- Conserva la identidad del área residencial y normaliza sus categorías.
-- Municipio se obtiene de la clave geográfica, no se duplica en el catálogo.
BEGIN;
LOCK TABLE new_horizons.area_residencial IN ACCESS EXCLUSIVE MODE;
LOCK TABLE new_horizons.residencia IN ACCESS EXCLUSIVE MODE;

CREATE TABLE new_horizons.tipo_categoria_residencial (
  codigo varchar(30) PRIMARY KEY,
  nombre varchar(80) NOT NULL UNIQUE
);
INSERT INTO new_horizons.tipo_categoria_residencial(codigo,nombre) VALUES
  ('COLONIA','Colonia'),('BARRIO_POPULAR','Barrio Popular'),
  ('ASENTAMIENTO','Asentamiento'),('ZONA','Zona'),('ALDEA','Aldea'),
  ('CASERIO','Caserío'),('CANTON','Cantón'),('OTRO','Otro');

CREATE TABLE new_horizons.area_residencial_categoria (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  area_residencial_id bigint NOT NULL REFERENCES new_horizons.area_residencial(id_area_residencial),
  categoria_codigo varchar(30) NOT NULL REFERENCES new_horizons.tipo_categoria_residencial(codigo),
  detalle text NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version > 0),
  UNIQUE(area_residencial_id,categoria_codigo)
);

-- Se copia incluso texto vacío para no descartar silenciosamente datos antiguos.
INSERT INTO new_horizons.area_residencial_categoria(area_residencial_id,categoria_codigo,detalle)
SELECT a.id_area_residencial,c.codigo,c.detalle
FROM new_horizons.area_residencial a
CROSS JOIN LATERAL (VALUES
  ('COLONIA',a.colonia::text),('BARRIO_POPULAR',a.barrio_popular::text),
  ('ASENTAMIENTO',a.asentamiento::text),('ZONA',a.zona::text),
  ('ALDEA',a.aldea::text),('CASERIO',a.caserio::text),
  ('CANTON',a.canton::text),('OTRO',a.otro::text)
) AS c(codigo,detalle) WHERE c.detalle IS NOT NULL;

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.area_residencial_categoria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.area_residencial_categoria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.area_residencial_categoria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();

-- La vista conserva el mismo contrato mientras cambia su fuente a las filas normalizadas.
CREATE OR REPLACE VIEW new_horizons.residencia_categoria_transicion AS
SELECT r.id_residencia AS residencia_id,c.categoria_codigo::text AS codigo,c.detalle
FROM new_horizons.residencia r JOIN new_horizons.area_residencial_categoria c
  ON c.area_residencial_id=r.area_residencial_id
WHERE c.activo AND length(btrim(c.detalle)) > 0
UNION ALL
SELECT r.id_residencia,'MUNICIPIO'::text,m.nombre::text
FROM new_horizons.residencia r JOIN new_horizons.municipio m ON m.municipio_id=r.municipio_residencia_id;

ALTER TABLE new_horizons.area_residencial
  DROP COLUMN colonia, DROP COLUMN barrio_popular, DROP COLUMN asentamiento,
  DROP COLUMN zona, DROP COLUMN aldea, DROP COLUMN caserio,
  DROP COLUMN canton, DROP COLUMN otro;

CREATE TABLE new_horizons.foto_categoria_residencial (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  foto_demografica_id bigint NOT NULL REFERENCES new_horizons.ficha_atencion_foto_demografica(id),
  categoria_codigo varchar(30) NOT NULL REFERENCES new_horizons.tipo_categoria_residencial(codigo),
  detalle text NOT NULL,
  activo boolean NOT NULL DEFAULT true,
  creado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  actualizado_en timestamptz NOT NULL DEFAULT clock_timestamp(),
  version integer NOT NULL DEFAULT 1 CHECK(version > 0),
  UNIQUE(foto_demografica_id,categoria_codigo)
);
CREATE FUNCTION new_horizons.proteger_identidad_categoria_residencial()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF to_jsonb(NEW)->>TG_ARGV[0] IS DISTINCT FROM to_jsonb(OLD)->>TG_ARGV[0]
     OR NEW.categoria_codigo IS DISTINCT FROM OLD.categoria_codigo THEN
    RAISE EXCEPTION 'No se permite trasladar una categoría residencial';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON new_horizons.area_residencial_categoria
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_identidad_categoria_residencial('area_residencial_id');
CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON new_horizons.foto_categoria_residencial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_identidad_categoria_residencial('foto_demografica_id');
CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.foto_categoria_residencial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();
CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.foto_categoria_residencial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();
CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.foto_categoria_residencial
  FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();
COMMIT;

-- ===== Origen histórico: 045_fuente_mujeres_periodo.sql =====
-- Fuente interna para reportería; no concede permisos de consulta a usuarios.
-- Los límites son fechas locales de Guatemala: inicio inclusivo y fin exclusivo.
BEGIN;
CREATE FUNCTION new_horizons.reporteria_mujeres_periodo(inicio date, fin_exclusivo date)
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
  RETURN QUERY
  WITH primera AS (
    SELECT DISTINCT ON (f.expediente_id) f.expediente_id,f.id_ficha_atencion,f.creado_en
    FROM new_horizons.ficha_atencion f
    WHERE f.estado='CONFIRMADA' AND f.tipo IN ('INICIAL','SEGUIMIENTO')
      AND f.creado_en >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
      AND f.creado_en < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
    ORDER BY f.expediente_id,f.creado_en,f.id_ficha_atencion
  )
  SELECT e.beneficiaria_id,p.id_ficha_atencion,p.creado_en,
    CASE WHEN foto.fecha_nacimiento IS NOT NULL
      THEN extract(year FROM age(fin_exclusivo-1,foto.fecha_nacimiento))::integer END,
    foto.estado_civil_id,foto.nivel_estudio_id,foto.alfabetismo,foto.ocupacion_id,
    foto.etnia_id,foto.nacionalidad_pais_id,
    foto.pais_origen_id,foto.departamento_origen_id,foto.municipio_origen_id,
    foto.pais_residencia_id,foto.departamento_residencia_id,foto.municipio_residencia_id,
    foto.id IS NOT NULL
  FROM primera p
  JOIN new_horizons.expediente e ON e.id_expediente=p.expediente_id
  LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=p.id_ficha_atencion;
END $$;
REVOKE ALL ON FUNCTION new_horizons.reporteria_mujeres_periodo(date,date) FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 046_fuentes_hijos_gestacion.sql =====
-- Fuentes internas sin permisos públicos; la clasificación de valores
-- desconocidos se decide en el reporte, no se infiere en la base de datos.
BEGIN;

CREATE FUNCTION new_horizons.reporteria_hijos_periodo(inicio date,fin_exclusivo date)
RETURNS TABLE(beneficiaria_id bigint,nino_id bigint,genero varchar)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT mujeres.beneficiaria_id,n.nino_id,n.genero
  FROM new_horizons.reporteria_mujeres_periodo(inicio,fin_exclusivo) mujeres
  JOIN new_horizons.expediente e ON e.beneficiaria_id=mujeres.beneficiaria_id
  JOIN new_horizons.nino n ON n.expediente_id=e.id_expediente AND n.activo
$$;

CREATE FUNCTION new_horizons.reporteria_gestacion_periodo(inicio date,fin_exclusivo date)
RETURNS TABLE(beneficiaria_id bigint,ficha_atencion_id bigint,en_gestacion boolean)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT mujeres.beneficiaria_id,f.id_ficha_atencion,f.en_gestacion
  FROM new_horizons.reporteria_mujeres_periodo(inicio,fin_exclusivo) mujeres
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=mujeres.ficha_atencion_id
$$;

REVOKE ALL ON FUNCTION new_horizons.reporteria_hijos_periodo(date,date) FROM PUBLIC;
REVOKE ALL ON FUNCTION new_horizons.reporteria_gestacion_periodo(date,date) FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 047_reporte_hijos_categorias.sql =====
-- Clasifica los códigos conocidos sin interpretar los valores históricos no reconocidos.
BEGIN;
CREATE FUNCTION new_horizons.reporteria_hijos_categoria_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE(beneficiaria_id bigint, nino_id bigint, genero varchar, categoria text)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT h.beneficiaria_id, h.nino_id, h.genero,
    CASE
      WHEN h.genero = 'F' THEN 'Hija'
      WHEN h.genero = 'M' THEN 'Hijo'
      WHEN h.genero = 'O' THEN 'Otro'
      WHEN h.genero IS NULL THEN 'Sin dato'
      ELSE NULL
    END
  FROM new_horizons.reporteria_hijos_periodo(inicio, fin_exclusivo) h
$$;
REVOKE ALL ON FUNCTION new_horizons.reporteria_hijos_categoria_periodo(date,date) FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 048_ocupacion_otra_fotografia.sql =====
-- La descripción sólo se exige al fotografiar una ficha confirmada;
-- los borradores pueden permanecer incompletos.
BEGIN;
DO $$
DECLARE secuencia text; ultimo bigint; maximo bigint;
BEGIN
  LOCK TABLE new_horizons.ocupacion IN ACCESS EXCLUSIVE MODE;
  IF (SELECT count(*) FROM new_horizons.ocupacion WHERE nombre='Otra') > 1 THEN
    RAISE EXCEPTION 'Existen varias ocupaciones Otra; requiere conciliación';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.ocupacion WHERE nombre='Otra') THEN
    -- El catálogo heredado puede contener IDs explícitos superiores a su secuencia.
    secuencia := pg_get_serial_sequence('new_horizons.ocupacion','ocupacion_id');
    IF secuencia IS NULL THEN RAISE EXCEPTION 'Ocupación no tiene secuencia'; END IF;
    EXECUTE format('SELECT last_value FROM %s',secuencia) INTO ultimo;
    SELECT coalesce(max(ocupacion_id),0) INTO maximo FROM new_horizons.ocupacion;
    IF ultimo <= maximo THEN
      EXECUTE format('ALTER SEQUENCE %s RESTART WITH %s',secuencia,maximo+1);
    END IF;
    INSERT INTO new_horizons.ocupacion(nombre) VALUES ('Otra');
  END IF;
END $$;
ALTER TABLE new_horizons.ficha_atencion_foto_demografica
  ADD COLUMN ocupacion_otra text;
CREATE FUNCTION new_horizons.validar_foto_ocupacion_otra()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.ocupacion WHERE ocupacion_id=NEW.ocupacion_id AND nombre='Otra')
     AND NULLIF(btrim(NEW.ocupacion_otra),'') IS NULL THEN
    RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validar_ocupacion_otra BEFORE INSERT OR UPDATE
  ON new_horizons.ficha_atencion_foto_demografica
  FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_ocupacion_otra();
COMMIT;

-- ===== Origen histórico: 049_fuentes_demografia_primera_atencion.sql =====
-- Fuentes separadas: el primer registro del período no siempre es la primera
-- atención histórica, y una fotografía ausente no debe inventarse.
BEGIN;
CREATE FUNCTION new_horizons.reporteria_demografia_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE (
  beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz,
  edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint,
  alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint,
  pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint,
  pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint,
  tiene_fotografia boolean
)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT * FROM new_horizons.reporteria_mujeres_periodo(inicio,fin_exclusivo)
  WHERE tiene_fotografia
$$;

CREATE FUNCTION new_horizons.reporteria_primera_atencion_periodo(inicio date, fin_exclusivo date)
RETURNS TABLE(expediente_id bigint, beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamptz)
LANGUAGE plpgsql STABLE SECURITY INVOKER AS $$
BEGIN
  IF inicio IS NULL OR fin_exclusivo IS NULL OR inicio >= fin_exclusivo THEN
    RAISE EXCEPTION 'El período requiere fechas válidas con inicio anterior al fin';
  END IF;
  RETURN QUERY
  WITH primera AS (
    SELECT DISTINCT ON (f.expediente_id) f.expediente_id,f.id_ficha_atencion,f.creado_en
    FROM new_horizons.ficha_atencion f
    WHERE f.estado='CONFIRMADA' AND f.tipo IN ('INICIAL','SEGUIMIENTO')
    ORDER BY f.expediente_id,f.creado_en,f.id_ficha_atencion
  )
  SELECT p.expediente_id,e.beneficiaria_id,p.id_ficha_atencion,p.creado_en
  FROM primera p JOIN new_horizons.expediente e ON e.id_expediente=p.expediente_id
  WHERE p.creado_en >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
    AND p.creado_en < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala');
END $$;
REVOKE ALL ON FUNCTION new_horizons.reporteria_demografia_periodo(date,date) FROM PUBLIC;
REVOKE ALL ON FUNCTION new_horizons.reporteria_primera_atencion_periodo(date,date) FROM PUBLIC;
COMMIT;

-- ===== Origen histórico: 050_fuente_acciones_primera_atencion.sql =====
-- Conserva entradas sin tipo para conciliación; no deduce su clasificación.
BEGIN;
CREATE FUNCTION new_horizons.reporteria_acciones_primera_atencion_periodo(inicio date,fin_exclusivo date)
RETURNS TABLE(expediente_id bigint,beneficiaria_id bigint,entrada_id bigint,area_id bigint,
  tipo_accion_evolutiva_id bigint,fecha_atencion timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER AS $$
  SELECT primera.expediente_id,primera.beneficiaria_id,entrada.id,formulario.area_id,
    entrada.tipo_accion_evolutiva_id,entrada.fecha_atencion
  FROM new_horizons.reporteria_primera_atencion_periodo(inicio,fin_exclusivo) primera
  JOIN new_horizons.formulario_area formulario ON formulario.expediente_id=primera.expediente_id
  JOIN new_horizons.entrada_evolutiva entrada ON entrada.formulario_id=formulario.id
  WHERE entrada.fecha_atencion >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
    AND entrada.fecha_atencion < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
$$;
REVOKE ALL ON FUNCTION new_horizons.reporteria_acciones_primera_atencion_periodo(date,date) FROM PUBLIC;
COMMIT;



