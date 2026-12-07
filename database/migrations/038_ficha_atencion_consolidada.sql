-- Ficha de atención, auditoría y retiro heredado.
-- Consolidación autorizada de las migraciones históricas 28-38.
-- Los bloques conservan su orden y sus transacciones para mantener las validaciones de datos.

-- ===== Origen histórico: 028_ficha_inicial_columnas_especificas.sql =====
-- Columnas atómicas sin FK para perfil, residencia y atención inicial.
BEGIN;

ALTER TABLE new_horizons.beneficiaria
  ADD COLUMN sexo_declarado varchar(1),
  ADD COLUMN nacionalidad_declarada varchar(100),
  ADD CONSTRAINT ck_beneficiaria_sexo_declarado
    CHECK (sexo_declarado IS NULL OR sexo_declarado IN ('F','M','O'));

ALTER TABLE new_horizons.residencia
  ADD COLUMN telefono_casa varchar(25),
  ADD COLUMN telefono_persona_enlace varchar(25),
  ADD COLUMN celular_persona_enlace varchar(25);

ALTER TABLE new_horizons.agresor
  ADD COLUMN tipo_documento varchar(20),
  ADD COLUMN otro_tipo_documento varchar(100),
  ADD COLUMN sexo_declarado varchar(1),
  ADD COLUMN conocimiento_violencia_sexual varchar(15),
  ADD CONSTRAINT ck_agresor_tipo_documento CHECK (
    tipo_documento IS NULL OR tipo_documento IN ('DPI_CUI','PASAPORTE','OTRO')
  ),
  ADD CONSTRAINT ck_agresor_sexo_declarado CHECK (
    sexo_declarado IS NULL OR sexo_declarado IN ('F','M','O')
  ),
  ADD CONSTRAINT ck_agresor_conocimiento_violencia_sexual CHECK (
    conocimiento_violencia_sexual IS NULL OR conocimiento_violencia_sexual IN ('CONOCIDA','DESCONOCIDA')
  );

ALTER TABLE new_horizons.ficha_inicial
  ADD COLUMN en_gestacion boolean,
  ADD COLUMN en_lactancia boolean,
  ADD COLUMN sin_referencia_externa boolean,
  ADD COLUMN detalle_otra_duracion_agresion varchar(500),
  ADD CONSTRAINT ck_ficha_inicial_condicion_materna CHECK (
    NOT (en_gestacion IS TRUE AND en_lactancia IS TRUE)
  );

COMMIT;

-- ===== Origen histórico: 029_retirar_narrativas_heredadas_ficha_inicial.sql =====
-- Las narrativas de ingreso viven en ficha_inicial_seccion.contenido (JSONB).
-- El seguimiento posterior pertenece exclusivamente a entrada_evolutiva.
BEGIN;

-- Nunca eliminar información silenciosamente. Un ambiente con contenido heredado
-- debe migrarlo de forma revisada antes de retirar estas columnas.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM new_horizons.ficha_inicial
    WHERE to_jsonb(ficha_inicial) ->> 'analisis_riesgo' IS NOT NULL
       OR to_jsonb(ficha_inicial) ->> 'plan_seguridad' IS NOT NULL
       OR to_jsonb(ficha_inicial) ->> 'entrevista_inicial' IS NOT NULL
       OR to_jsonb(ficha_inicial) ->> 'seguimiento' IS NOT NULL
       OR to_jsonb(ficha_inicial) ->> 'observaciones' IS NOT NULL
  ) THEN
    RAISE EXCEPTION
      'No se retiran narrativas heredadas: ficha_inicial contiene información que requiere migración revisada';
  END IF;
END $$;

ALTER TABLE new_horizons.ficha_inicial
  DROP COLUMN IF EXISTS analisis_riesgo,
  DROP COLUMN IF EXISTS plan_seguridad,
  DROP COLUMN IF EXISTS entrevista_inicial,
  DROP COLUMN IF EXISTS seguimiento,
  DROP COLUMN IF EXISTS observaciones;

COMMIT;

-- ===== Origen histórico: 030_auditoria_identificadores_ficha.sql =====
-- Mantiene la auditoría durante la transición entre ambos nombres de ficha.
-- No instala la nueva cabecera ni cambia las reglas de autorización.
BEGIN;

CREATE OR REPLACE FUNCTION new_horizons.auditar() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE actor bigint; razon text; reg text;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id', true), '')::bigint;
  razon := nullif(btrim(current_setting('new_horizons.motivo', true)), '');
  IF actor IS NULL THEN
    RAISE EXCEPTION 'Se requiere SET LOCAL new_horizons.actor_id';
  END IF;
  IF TG_OP = 'UPDATE' AND razon IS NULL THEN
    RAISE EXCEPTION 'Se requiere motivo de correccion';
  END IF;
  reg := coalesce(
    to_jsonb(NEW)->>'id',
    to_jsonb(NEW)->>'id_expediente',
    to_jsonb(NEW)->>'id_beneficiaria',
    to_jsonb(NEW)->>'id_ficha_inicial',
    to_jsonb(NEW)->>'id_ficha_atencion',
    to_jsonb(NEW)->>'nino_id',
    to_jsonb(NEW)->>'formulario_id'
  );
  IF reg IS NULL THEN
    RAISE EXCEPTION 'No se pudo identificar el registro auditado de %', TG_TABLE_NAME;
  END IF;
  INSERT INTO new_horizons.revision_registro(
    tabla, registro_id, operacion, anterior, nuevo, actor_id, motivo
  ) VALUES (
    TG_TABLE_NAME, reg, TG_OP,
    CASE WHEN TG_OP = 'UPDATE' THEN to_jsonb(OLD) END,
    to_jsonb(NEW), actor, razon
  );
  RETURN NEW;
END $$;

COMMIT;

-- ===== Origen histórico: 031_proteger_relaciones_ficha.sql =====
-- La reconstrucción local ya usa ficha_atencion; la instalación versionada
-- anterior todavía usa ficha_inicial. Se protege la familia activa presente.
-- No elimina ni transforma datos históricos de las tablas paralelas.
BEGIN;

-- Estas dos relaciones son necesarias incluso en instalaciones nuevas donde
-- todavía no se ejecutó la reconstrucción local de ficha inicial.
DO $$
DECLARE cabecera text; clave text; columna text;
BEGIN
  IF to_regclass('new_horizons.ficha_atencion') IS NOT NULL THEN
    cabecera := 'ficha_atencion'; clave := 'id_ficha_atencion';
  ELSE
    cabecera := 'ficha_inicial'; clave := 'id_ficha_inicial';
  END IF;
  columna := cabecera || '_id';
  IF to_regclass('new_horizons.ficha_atencion_agresion') IS NULL
     AND to_regclass('new_horizons.ficha_inicial_agresion') IS NULL THEN
    EXECUTE format('CREATE TABLE new_horizons.%I (%I bigint NOT NULL REFERENCES new_horizons.%I(%I), agresion_id bigint NOT NULL REFERENCES new_horizons.agresiones(agresiones_id), PRIMARY KEY(%I, agresion_id))',
      cabecera || '_agresion', columna, cabecera, clave, columna);
  END IF;
  IF to_regclass('new_horizons.ficha_atencion_objeto_agresion') IS NULL
     AND to_regclass('new_horizons.ficha_inicial_objeto_agresion') IS NULL THEN
    EXECUTE format('CREATE TABLE new_horizons.%I (%I bigint NOT NULL REFERENCES new_horizons.%I(%I), objeto_agresor_id bigint NOT NULL REFERENCES new_horizons.objeto_agresor(objeto_agresor_id), PRIMARY KEY(%I, objeto_agresor_id))',
      cabecera || '_objeto_agresion', columna, cabecera, clave, columna);
  END IF;
END $$;

-- Identificador compuesto y contenido anterior/nuevo permanecen en auditoría.
CREATE OR REPLACE FUNCTION new_horizons.auditar_relacion_ficha()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint; razon text; anterior jsonb; nuevo jsonb; fila jsonb; identificador jsonb;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id', true), '')::bigint;
  razon := nullif(btrim(current_setting('new_horizons.motivo', true)), '');
  IF actor IS NULL THEN RAISE EXCEPTION 'Se requiere SET LOCAL new_horizons.actor_id'; END IF;
  IF TG_OP IN ('UPDATE', 'DELETE') AND razon IS NULL THEN
    RAISE EXCEPTION 'Se requiere SET LOCAL new_horizons.motivo para modificar o eliminar';
  END IF;
  IF TG_OP <> 'INSERT' THEN anterior := to_jsonb(OLD); END IF;
  IF TG_OP <> 'DELETE' THEN nuevo := to_jsonb(NEW); END IF;
  fila := coalesce(nuevo, anterior);
  IF fila->>TG_ARGV[0] IS NULL OR fila->>TG_ARGV[1] IS NULL THEN
    RAISE EXCEPTION 'No se pudo identificar la relación auditada de %', TG_TABLE_NAME;
  END IF;
  identificador := jsonb_build_object(TG_ARGV[0], fila->>TG_ARGV[0], TG_ARGV[1], fila->>TG_ARGV[1]);
  INSERT INTO new_horizons.revision_registro(tabla, registro_id, operacion, anterior, nuevo, actor_id, motivo)
  VALUES (TG_TABLE_NAME, identificador::text, TG_OP, anterior, nuevo, actor, razon);
  RETURN NULL;
END $$;

DO $$
DECLARE tabla text; pareja text[]; columna_ficha text; columna_otro text;
BEGIN
  FOREACH pareja SLICE 1 IN ARRAY ARRAY[
    ARRAY['agresores_ficha_inicial','agresores_ficha_atencion','id_agresor'],
    ARRAY['ficha_inicial_agresion','ficha_atencion_agresion','agresion_id'],
    ARRAY['ficha_inicial_objeto_agresion','ficha_atencion_objeto_agresion','objeto_agresor_id'],
    ARRAY['ficha_inicial_sit_riesgo','ficha_atencion_sit_riesgo','situacion_riesgo_id'],
    ARRAY['ficha_inicial_tipo_violencia','ficha_atencion_tipo_violencia','tipo_violencia_id']
  ] LOOP
    tabla := CASE WHEN to_regclass(format('new_horizons.%I', pareja[2])) IS NOT NULL THEN pareja[2] ELSE pareja[1] END;
    IF to_regclass(format('new_horizons.%I', tabla)) IS NULL THEN
      RAISE EXCEPTION 'Falta la relación de ficha %', tabla;
    END IF;
    SELECT column_name INTO columna_ficha FROM information_schema.columns
    WHERE table_schema='new_horizons' AND table_name=tabla
      AND column_name IN ('ficha_atencion_id','ficha_inicial_id','id_ficha_inicial','ficha_id');
    columna_otro := pareja[3];
    IF columna_ficha IS NULL THEN RAISE EXCEPTION 'No se identifica la ficha en %', tabla; END IF;
    EXECUTE format('ALTER TABLE new_horizons.%I ADD COLUMN IF NOT EXISTS activo boolean NOT NULL DEFAULT true', tabla);
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=format('new_horizons.%I', tabla)::regclass AND tgname='auditoria' AND NOT tgisinternal) THEN
      EXECUTE format('CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha(%L,%L)', tabla, columna_ficha, columna_otro);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=format('new_horizons.%I', tabla)::regclass AND tgname='sin_borrado' AND NOT tgisinternal) THEN
      EXECUTE format('CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado()', tabla);
    END IF;
  END LOOP;
END $$;

COMMIT;

-- ===== Origen histórico: 032_vista_categorias_residencia.sql =====
-- Adaptador de lectura durante la normalización de residencia. El modelo
-- anterior sigue siendo la única fuente hasta migrar todos sus consumidores.
BEGIN;

CREATE VIEW new_horizons.residencia_categoria_transicion AS
SELECT r.id_residencia AS residencia_id, categoria.codigo, categoria.detalle
FROM new_horizons.residencia r
JOIN new_horizons.area_residencial a
  ON a.id_area_residencial = r.area_residencial_id
CROSS JOIN LATERAL (VALUES
  ('COLONIA', a.colonia::text),
  ('BARRIO_POPULAR', a.barrio_popular::text),
  ('ASENTAMIENTO', a.asentamiento::text),
  ('ZONA', a.zona::text),
  ('ALDEA', a.aldea::text),
  ('CASERIO', a.caserio::text),
  ('CANTON', a.canton::text),
  ('OTRO', a.otro::text)
) AS categoria(codigo, detalle)
WHERE categoria.detalle IS NOT NULL AND length(btrim(categoria.detalle)) > 0;

COMMENT ON VIEW new_horizons.residencia_categoria_transicion IS
  'Vista temporal de las categorías declaradas; no representa una fotografía histórica.';

COMMIT;

-- ===== Origen histórico: 033_retirar_indices_seccion_duplicados.sql =====
-- El índice de la restricción UNIQUE ya cubre exactamente estas búsquedas.
-- Sólo se retira cada índice cuando PostgreSQL confirma su equivalencia.
BEGIN;

DO $$
DECLARE candidato text; indice oid;
BEGIN
  FOREACH candidato IN ARRAY ARRAY['ix_ficha_seccion_ficha','ix_ficha_atencion_seccion'] LOOP
    SELECT c.oid INTO indice FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='new_horizons' AND c.relname=candidato AND c.relkind='i';
    IF indice IS NULL THEN CONTINUE; END IF;
    IF EXISTS (
      SELECT 1 FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid
      WHERE i.indexrelid=indice AND t.relname IN ('ficha_inicial_seccion','ficha_atencion_seccion')
        AND NOT i.indisunique AND i.indisvalid
        AND NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conindid=i.indexrelid)
        AND EXISTS (
          SELECT 1 FROM pg_index u
          WHERE u.indrelid=i.indrelid AND u.indexrelid<>i.indexrelid
            AND u.indisunique AND u.indisvalid AND u.indisready
            AND u.indkey=i.indkey AND u.indclass=i.indclass
            AND u.indcollation=i.indcollation AND u.indoption=i.indoption
            AND u.indnkeyatts=i.indnkeyatts AND u.indnatts=i.indnatts
            AND u.indexprs IS NOT DISTINCT FROM i.indexprs
            AND u.indpred IS NOT DISTINCT FROM i.indpred
        )
    ) THEN
      EXECUTE format('DROP INDEX new_horizons.%I', candidato);
    ELSE
      RAISE EXCEPTION 'No se comprobó la equivalencia del índice %', candidato;
    END IF;
  END LOOP;
END $$;

COMMIT;

-- ===== Origen histórico: 034_consolidar_ficha_atencion.sql =====
-- Transición versionada desde la cabecera histórica a ficha_atencion.
-- Si ambas familias coexisten, no se combinan filas por inferencia.
BEGIN;

DO $$
DECLARE pareja text[]; origen regclass; destino regclass; filas bigint;
BEGIN
  FOREACH pareja SLICE 1 IN ARRAY ARRAY[
    ARRAY['ficha_inicial','ficha_atencion'],
    ARRAY['ficha_inicial_seccion','ficha_atencion_seccion'],
    ARRAY['agresores_ficha_inicial','agresores_ficha_atencion'],
    ARRAY['ficha_inicial_agresion','ficha_atencion_agresion'],
    ARRAY['ficha_inicial_objeto_agresion','ficha_atencion_objeto_agresion'],
    ARRAY['ficha_inicial_sit_riesgo','ficha_atencion_sit_riesgo'],
    ARRAY['ficha_inicial_tipo_violencia','ficha_atencion_tipo_violencia'],
    ARRAY['ficha_inicial_motivo_consulta','ficha_atencion_motivo_consulta'],
    ARRAY['ficha_inicial_situacion_socioeconomica','ficha_atencion_situacion_socioeconomica']
  ] LOOP
    origen := to_regclass(format('new_horizons.%I',pareja[1]));
    destino := to_regclass(format('new_horizons.%I',pareja[2]));
    IF origen IS NOT NULL AND destino IS NOT NULL THEN
      EXECUTE format('SELECT count(*) FROM new_horizons.%I',pareja[1]) INTO filas;
      IF filas > 0 THEN
        RAISE EXCEPTION 'Coexisten % y % con datos en el origen; requiere conciliación',pareja[1],pareja[2];
      END IF;
    ELSIF origen IS NOT NULL THEN
      EXECUTE format('ALTER TABLE new_horizons.%I RENAME TO %I',pareja[1],pareja[2]);
    ELSIF destino IS NULL THEN
      RAISE EXCEPTION 'No existe ninguna de las relaciones % o %',pareja[1],pareja[2];
    END IF;
  END LOOP;
END $$;

-- Los cambios de nombre preservan las FK e índices por identidad de objeto.
DO $$
DECLARE tabla text; anterior text; cambio text[];
BEGIN
  FOREACH cambio SLICE 1 IN ARRAY ARRAY[
    ARRAY['ficha_atencion','id_ficha_inicial','id_ficha_atencion'],
    ARRAY['ficha_atencion','correlativo_ficha','correlativo'],
    ARRAY['ficha_atencion_seccion','ficha_inicial_id','ficha_atencion_id'],
    ARRAY['agresores_ficha_atencion','id_ficha_inicial','ficha_atencion_id'],
    ARRAY['ficha_atencion_agresion','ficha_inicial_id','ficha_atencion_id'],
    ARRAY['ficha_atencion_objeto_agresion','ficha_inicial_id','ficha_atencion_id'],
    ARRAY['ficha_atencion_sit_riesgo','id_ficha_inicial','ficha_atencion_id'],
    ARRAY['ficha_atencion_tipo_violencia','id_ficha_inicial','ficha_atencion_id'],
    ARRAY['ficha_atencion_motivo_consulta','ficha_inicial_id','ficha_atencion_id'],
    ARRAY['ficha_atencion_situacion_socioeconomica','ficha_inicial_id','ficha_atencion_id']
  ] LOOP
    tabla := cambio[1]; anterior := cambio[2];
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name=tabla AND column_name=anterior) THEN
      IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name=tabla AND column_name=cambio[3]) THEN
        RAISE EXCEPTION 'Columnas antiguas y nuevas coexisten en %',tabla;
      END IF;
      EXECUTE format('ALTER TABLE new_horizons.%I RENAME COLUMN %I TO %I',tabla,anterior,cambio[3]);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name=tabla AND column_name=cambio[3]) THEN
      RAISE EXCEPTION 'Falta columna %.%',tabla,cambio[3];
    END IF;
  END LOOP;
END $$;

ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN IF NOT EXISTS tipo varchar(20) NOT NULL DEFAULT 'INICIAL',
  ADD COLUMN IF NOT EXISTS area_registradora_id bigint REFERENCES new_horizons.area(id_area);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='new_horizons.ficha_atencion'::regclass AND conname='ck_ficha_atencion_tipo') THEN
    ALTER TABLE new_horizons.ficha_atencion ADD CONSTRAINT ck_ficha_atencion_tipo CHECK (tipo IN ('INICIAL','SEGUIMIENTO'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='new_horizons.ficha_atencion'::regclass AND conname='ck_ficha_atencion_area_seguimiento') THEN
    ALTER TABLE new_horizons.ficha_atencion ADD CONSTRAINT ck_ficha_atencion_area_seguimiento CHECK (
      (tipo='INICIAL' AND area_registradora_id IS NULL) OR (tipo='SEGUIMIENTO' AND area_registradora_id IS NOT NULL)
    );
  END IF;
END $$;

-- La regla anterior impedía un borrador de seguimiento por área.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('new_horizons.ux_ficha_inicial_borrador_expediente') AND indrelid='new_horizons.ficha_atencion'::regclass) THEN
    DROP INDEX new_horizons.ux_ficha_inicial_borrador_expediente;
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS ux_ficha_atencion_inicial_expediente
  ON new_horizons.ficha_atencion(expediente_id) WHERE tipo='INICIAL';
CREATE UNIQUE INDEX IF NOT EXISTS ux_ficha_atencion_borrador_seguimiento_area
  ON new_horizons.ficha_atencion(expediente_id,area_registradora_id)
  WHERE tipo='SEGUIMIENTO' AND estado='BORRADOR';

-- TG_ARGV conserva texto literal tras RENAME COLUMN: actualizar únicamente
-- los triggers de auditoría compuesta a los nombres canónicos de sus claves.
DO $$
DECLARE par text[]; tabla text;
BEGIN
  FOREACH par SLICE 1 IN ARRAY ARRAY[
    ARRAY['agresores_ficha_atencion','id_agresor'],
    ARRAY['ficha_atencion_agresion','agresion_id'],
    ARRAY['ficha_atencion_objeto_agresion','objeto_agresor_id'],
    ARRAY['ficha_atencion_sit_riesgo','situacion_riesgo_id'],
    ARRAY['ficha_atencion_tipo_violencia','tipo_violencia_id']
  ] LOOP
    tabla := par[1];
    IF NOT EXISTS (SELECT 1 FROM pg_trigger t JOIN pg_proc p ON p.oid=t.tgfoid
      WHERE t.tgrelid=format('new_horizons.%I',tabla)::regclass AND t.tgname='auditoria'
        AND NOT t.tgisinternal AND p.oid='new_horizons.auditar_relacion_ficha()'::regprocedure) THEN
      RAISE EXCEPTION 'Auditoría compuesta inesperada o ausente en %',tabla;
    END IF;
    EXECUTE format('DROP TRIGGER auditoria ON new_horizons.%I',tabla);
    EXECUTE format('CREATE TRIGGER auditoria AFTER INSERT OR UPDATE OR DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha(%L,%L)',tabla,'ficha_atencion_id',par[2]);
  END LOOP;
END $$;

COMMIT;

-- ===== Origen histórico: 035_retirar_fichas_heredadas_vacias.sql =====
-- Retira exclusivamente tablas históricas de fichas sin filas. La información
-- debe migrarse y conciliarse explícitamente cuando estas tablas no estén vacías.
BEGIN;

DO $$
DECLARE tabla text; filas bigint;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'ficha_inicial_seccion',
    'agresores_ficha_inicial',
    'ficha_inicial_agresion',
    'ficha_inicial_objeto_agresion',
    'ficha_inicial_sit_riesgo',
    'ficha_inicial_tipo_violencia',
    'ficha_inicial_motivo_consulta',
    'ficha_inicial_situacion_socioeconomica',
    'ficha_inicial_ref_interna',
    'ficha_inicial_ref_externa',
    'ficha_inicial'
  ] LOOP
    IF to_regclass(format('new_horizons.%I',tabla)) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE new_horizons.%I IN ACCESS EXCLUSIVE MODE',tabla);
      EXECUTE format('SELECT count(*) FROM new_horizons.%I',tabla) INTO filas;
      IF filas <> 0 THEN
        RAISE EXCEPTION 'No se retira new_horizons.%: contiene % filas',tabla,filas;
      END IF;
    END IF;
  END LOOP;

  -- No se usa CASCADE: cualquier dependencia ajena detiene toda la migración.
  FOREACH tabla IN ARRAY ARRAY[
    'ficha_inicial_seccion',
    'agresores_ficha_inicial',
    'ficha_inicial_agresion',
    'ficha_inicial_objeto_agresion',
    'ficha_inicial_sit_riesgo',
    'ficha_inicial_tipo_violencia',
    'ficha_inicial_motivo_consulta',
    'ficha_inicial_situacion_socioeconomica',
    'ficha_inicial_ref_interna',
    'ficha_inicial_ref_externa',
    'ficha_inicial'
  ] LOOP
    IF to_regclass(format('new_horizons.%I',tabla)) IS NOT NULL THEN
      EXECUTE format('DROP TABLE new_horizons.%I',tabla);
    END IF;
  END LOOP;
END $$;

COMMIT;

-- ===== Origen histórico: 036_ficha_creador.sql =====
-- Versiona la referencia al creador ya instalada en la base local.
-- La identidad autenticada y la obligación de informarla se resuelven aparte.
BEGIN;

ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN IF NOT EXISTS creado_por_usuario_id bigint;

DO $$
DECLARE atributo smallint;
BEGIN
  SELECT attnum INTO STRICT atributo FROM pg_attribute
    WHERE attrelid='new_horizons.ficha_atencion'::regclass
      AND attname='creado_por_usuario_id' AND NOT attisdropped;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='new_horizons.ficha_atencion'::regclass AND contype='f'
      AND conkey=ARRAY[atributo]::smallint[]
      AND confrelid='new_horizons.usuario'::regclass
      AND confkey=ARRAY[(SELECT attnum FROM pg_attribute
        WHERE attrelid='new_horizons.usuario'::regclass
          AND attname='id_usuario' AND NOT attisdropped)]::smallint[]
      AND convalidated
  ) THEN
    ALTER TABLE new_horizons.ficha_atencion
      ADD CONSTRAINT fk_ficha_atencion_usuario_creador
      FOREIGN KEY (creado_por_usuario_id) REFERENCES new_horizons.usuario(id_usuario);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_ficha_atencion_creador
  ON new_horizons.ficha_atencion(creado_por_usuario_id);

COMMIT;

-- ===== Origen histórico: 037_gestion_expediente_auditada.sql =====
-- Reproduce las estructuras manuales locales de coordinación, asignación y
-- solicitudes de corrección. No implementa autenticación ni autorización efectiva.
BEGIN;

DO $$
DECLARE existentes integer;
BEGIN
  SELECT count(*) INTO existentes FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='new_horizons' AND c.relkind='r'
      AND c.relname IN ('asignacion_expediente','coordinacion_usuario','autorizacion_modificacion_ficha');
  IF existentes NOT IN (0,3) THEN
    RAISE EXCEPTION 'El esquema de gestión está parcialmente instalado; requiere revisión';
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS new_horizons.asignacion_expediente (
  id_asignacion bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id bigint NOT NULL REFERENCES new_horizons.empleado(id_empleado),
  expediente_id bigint NOT NULL REFERENCES new_horizons.expediente(id_expediente),
  area_id bigint NOT NULL REFERENCES new_horizons.area(id_area),
  fecha_inicio timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_fin timestamptz,
  asignado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  CONSTRAINT chk_asignacion_fechas CHECK (fecha_fin IS NULL OR fecha_fin > fecha_inicio)
);

CREATE TABLE IF NOT EXISTS new_horizons.coordinacion_usuario (
  id_coordinacion bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  area_id bigint NOT NULL REFERENCES new_horizons.area(id_area),
  asignado_por bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  asignado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revocado_en timestamptz,
  CONSTRAINT ck_coordinacion_fechas CHECK (revocado_en IS NULL OR revocado_en >= asignado_en)
);

CREATE TABLE IF NOT EXISTS new_horizons.autorizacion_modificacion_ficha (
  id_autorizacion bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ficha_atencion_id bigint NOT NULL REFERENCES new_horizons.ficha_atencion(id_ficha_atencion),
  version_ficha integer NOT NULL CHECK (version_ficha > 0),
  solicitante_usuario_id bigint NOT NULL REFERENCES new_horizons.usuario(id_usuario),
  area_id bigint NOT NULL REFERENCES new_horizons.area(id_area),
  motivo_solicitud text NOT NULL CHECK (length(btrim(motivo_solicitud)) > 0),
  estado varchar(20) NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE','APROBADA','RECHAZADA','CONSUMIDA')),
  solicitado_en timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resuelto_por_usuario_id bigint REFERENCES new_horizons.usuario(id_usuario),
  resuelto_en timestamptz,
  motivo_resolucion text,
  consumido_en timestamptz,
  CONSTRAINT ck_autorizacion_consumo CHECK ((estado='CONSUMIDA' AND consumido_en IS NOT NULL) OR (estado<>'CONSUMIDA' AND consumido_en IS NULL)),
  CONSTRAINT ck_autorizacion_resolucion CHECK (
    (estado='PENDIENTE' AND resuelto_por_usuario_id IS NULL AND resuelto_en IS NULL AND motivo_resolucion IS NULL)
    OR (estado IN ('APROBADA','RECHAZADA','CONSUMIDA') AND resuelto_por_usuario_id IS NOT NULL
      AND resuelto_en IS NOT NULL AND motivo_resolucion IS NOT NULL AND length(btrim(motivo_resolucion)) > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_asignacion_empleado ON new_horizons.asignacion_expediente(empleado_id,expediente_id,area_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_asignacion_abierta ON new_horizons.asignacion_expediente(empleado_id,expediente_id,area_id) WHERE fecha_fin IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_coordinacion_usuario_activa ON new_horizons.coordinacion_usuario(usuario_id) WHERE revocado_en IS NULL;
CREATE INDEX IF NOT EXISTS idx_autorizacion_area_estado ON new_horizons.autorizacion_modificacion_ficha(area_id,estado);
CREATE INDEX IF NOT EXISTS idx_autorizacion_ficha_estado ON new_horizons.autorizacion_modificacion_ficha(ficha_atencion_id,estado);
CREATE UNIQUE INDEX IF NOT EXISTS uq_autorizacion_ficha_pendiente ON new_horizons.autorizacion_modificacion_ficha(ficha_atencion_id,solicitante_usuario_id) WHERE estado IN ('PENDIENTE','APROBADA');

CREATE OR REPLACE FUNCTION new_horizons.auditar_gestion_expediente()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor bigint; razon text; registro text;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  razon := nullif(btrim(current_setting('new_horizons.motivo',true)),'');
  IF actor IS NULL THEN RAISE EXCEPTION 'Se requiere SET LOCAL new_horizons.actor_id'; END IF;
  IF TG_OP='UPDATE' AND razon IS NULL THEN RAISE EXCEPTION 'Se requiere SET LOCAL new_horizons.motivo para modificar'; END IF;
  CASE TG_TABLE_NAME
    WHEN 'asignacion_expediente' THEN registro := to_jsonb(NEW)->>'id_asignacion';
    WHEN 'coordinacion_usuario' THEN registro := to_jsonb(NEW)->>'id_coordinacion';
    WHEN 'autorizacion_modificacion_ficha' THEN registro := to_jsonb(NEW)->>'id_autorizacion';
    ELSE RAISE EXCEPTION 'Tabla no admitida: %', TG_TABLE_NAME;
  END CASE;
  IF registro IS NULL THEN RAISE EXCEPTION 'No se pudo identificar el registro de %', TG_TABLE_NAME; END IF;
  INSERT INTO new_horizons.revision_registro(tabla,registro_id,operacion,anterior,nuevo,actor_id,motivo)
    VALUES(TG_TABLE_NAME,registro,TG_OP,CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE NULL END,to_jsonb(NEW),actor,razon);
  RETURN NEW;
END $$;

DO $$
DECLARE tabla text;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['asignacion_expediente','coordinacion_usuario','autorizacion_modificacion_ficha'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=format('new_horizons.%I',tabla)::regclass AND tgname='auditoria' AND NOT tgisinternal) THEN
      EXECUTE format('CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_gestion_expediente()',tabla);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=format('new_horizons.%I',tabla)::regclass AND tgname='sin_borrado' AND NOT tgisinternal) THEN
      EXECUTE format('CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.%I FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado()',tabla);
    END IF;
  END LOOP;
END $$;

COMMIT;

-- ===== Origen histórico: 038_retirar_estructuras_heredadas_vacias.sql =====
-- Retira sólo estructuras antiguas sin contenido. Los ambientes con datos
-- deben conciliarlos por separado antes de repetir esta migración.
BEGIN;

DO $$
DECLARE tabla text; columna text; filas bigint;
BEGIN
  FOREACH tabla IN ARRAY ARRAY[
    'beneficiaria_etnia','agresor_agresiones','agresor_objeto',
    'datos_generales_atencion','apoyo_recibido','referencia'
  ] LOOP
    IF to_regclass(format('new_horizons.%I',tabla)) IS NOT NULL THEN
      EXECUTE format('LOCK TABLE new_horizons.%I IN ACCESS EXCLUSIVE MODE',tabla);
      EXECUTE format('SELECT count(*) FROM new_horizons.%I',tabla) INTO filas;
      IF filas <> 0 THEN
        RAISE EXCEPTION 'No se retira new_horizons.%: contiene % filas',tabla,filas;
      END IF;
    END IF;
  END LOOP;
  FOREACH columna IN ARRAY ARRAY['apoyo_recibido_id','referencia_id'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons'
      AND table_name='ficha_atencion' AND column_name=columna) THEN
      EXECUTE format('SELECT count(*) FROM new_horizons.ficha_atencion WHERE %I IS NOT NULL',columna) INTO filas;
      IF filas <> 0 THEN
        RAISE EXCEPTION 'No se retira ficha_atencion.%: contiene % referencias',columna,filas;
      END IF;
    END IF;
  END LOOP;
END $$;

ALTER TABLE new_horizons.beneficiaria
  ADD COLUMN IF NOT EXISTS etnia_id bigint REFERENCES new_horizons.etnia(etnia_id);
CREATE INDEX IF NOT EXISTS ix_beneficiaria_etnia ON new_horizons.beneficiaria(etnia_id);

ALTER TABLE new_horizons.ficha_atencion
  DROP COLUMN IF EXISTS apoyo_recibido_id,
  DROP COLUMN IF EXISTS referencia_id;

-- Sin CASCADE: una dependencia no prevista revierte toda la operación.
DROP TABLE IF EXISTS new_horizons.beneficiaria_etnia;
DROP TABLE IF EXISTS new_horizons.agresor_agresiones;
DROP TABLE IF EXISTS new_horizons.agresor_objeto;
DROP TABLE IF EXISTS new_horizons.datos_generales_atencion;
DROP TABLE IF EXISTS new_horizons.apoyo_recibido;
DROP TABLE IF EXISTS new_horizons.referencia;

COMMIT;



