--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15
-- Dumped by pg_dump version 18.6 (Ubuntu 18.6-0ubuntu0.26.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: new_horizons; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA new_horizons;


--
-- Name: auditar(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.auditar() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: auditar_albergue(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.auditar_albergue() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: auditar_estado_usuario(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.auditar_estado_usuario() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_actor BIGINT;
    v_motivo TEXT;
    v_anterior JSONB;
    v_nuevo JSONB;
BEGIN
    -- Ignorar actualizaciones que no cambian el estado.
    -- Esta condición solo aplica a UPDATE.
    IF TG_OP = 'UPDATE' THEN
        IF OLD.activo IS NOT DISTINCT FROM NEW.activo THEN
            RETURN NEW;
        END IF;
    END IF;

    -- Obtener el administrador responsable.
    v_actor := NULLIF(
        CURRENT_SETTING('new_horizons.actor_id', TRUE),
        ''
    )::BIGINT;

    -- Obtener la justificación administrativa.
    v_motivo := NULLIF(
        BTRIM(CURRENT_SETTING('new_horizons.motivo', TRUE)),
        ''
    );

    IF v_actor IS NULL THEN
        RAISE EXCEPTION
            'Se requiere new_horizons.actor_id para auditar usuarios';
    END IF;

    IF v_motivo IS NULL THEN
        RAISE EXCEPTION
            'Se requiere un motivo para auditar usuarios';
    END IF;

    IF TG_OP = 'INSERT' THEN

        -- No existe estado anterior para un usuario nuevo.
        v_anterior := NULL;

        -- Registrar únicamente datos administrativos.
        v_nuevo := JSONB_BUILD_OBJECT(
            'id_empleado', NEW.id_empleado,
            'nombre_usuario', NEW.nombre_usuario,
            'activo', NEW.activo
        );

    ELSIF TG_OP = 'UPDATE' THEN

        -- Conservar el comportamiento de auditoría anterior.
        v_anterior := JSONB_BUILD_OBJECT(
            'activo', OLD.activo,
            'desactivado_en', OLD.desactivado_en,
            'desactivado_por', OLD.desactivado_por
        );

        v_nuevo := JSONB_BUILD_OBJECT(
            'activo', NEW.activo,
            'desactivado_en', NEW.desactivado_en,
            'desactivado_por', NEW.desactivado_por
        );

    END IF;

    INSERT INTO new_horizons.revision_registro (
        tabla,
        registro_id,
        operacion,
        anterior,
        nuevo,
        actor_id,
        motivo
    )
    VALUES (
        'usuario',
        NEW.id_usuario::TEXT,
        TG_OP,
        v_anterior,
        v_nuevo,
        v_actor,
        v_motivo
    );

    RETURN NEW;
END;
$$;


--
-- Name: auditar_gestion_expediente(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.auditar_gestion_expediente() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: auditar_relacion_ficha(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.auditar_relacion_ficha() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: bloquear_identidad_dpi(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.bloquear_identidad_dpi() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.cui IS NOT NULL AND btrim(NEW.cui)<>'' AND (NEW.tipo_documento='DPI_CUI' OR NEW.tipo_documento IS NULL) THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.cui,0));
  END IF;
  RETURN NEW;
END $$;


--
-- Name: clasificar_edad_ficha_inicial(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.clasificar_edad_ficha_inicial() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: confirmar_foto_hijos_psicologia(bigint); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.confirmar_foto_hijos_psicologia(p_formulario bigint) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: exigir_autorizacion_ficha(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.exigir_autorizacion_ficha() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE fila jsonb; anterior jsonb; nueva jsonb; fid bigint; fid_anterior bigint; tipo_destino text;
BEGIN
  IF TG_OP<>'INSERT' THEN anterior:=to_jsonb(OLD); END IF;
  IF TG_OP<>'DELETE' THEN nueva:=to_jsonb(NEW); END IF;
  tipo_destino:=TG_ARGV[0];
  FOR fila IN SELECT x FROM (VALUES (anterior),(nueva)) v(x) WHERE x IS NOT NULL LOOP
    CASE TG_ARGV[1]
      WHEN 'cabecera_atencion' THEN fid:=(fila->>'id_ficha_atencion')::bigint;
      WHEN 'cabecera_area' THEN fid:=(fila->>'id')::bigint;
      WHEN 'atencion' THEN fid:=(fila->>'ficha_atencion_id')::bigint;
      WHEN 'area' THEN fid:=(fila->>'formulario_id')::bigint;
      WHEN 'categoria_foto' THEN SELECT ficha_atencion_id INTO fid FROM new_horizons.ficha_atencion_foto_demografica WHERE id=(fila->>'foto_demografica_id')::bigint;
      WHEN 'foto_hijo' THEN SELECT formulario_id INTO fid FROM new_horizons.psicologia_mujer_foto_hijos WHERE id=(fila->>'foto_hijos_id')::bigint;
      ELSE RAISE EXCEPTION 'Ruta de ficha no admitida';
    END CASE;
    IF fid IS DISTINCT FROM fid_anterior THEN
      PERFORM new_horizons.verificar_permiso_modificacion_ficha(tipo_destino,fid);
      fid_anterior:=fid;
    END IF;
  END LOOP;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;


--
-- Name: exigir_creador_ficha_nueva(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.exigir_creador_ficha_nueva() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE actor bigint;
BEGIN
  actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  -- El contexto auditado identifica al usuario técnico o autenticado que escribe.
  NEW.creado_por_usuario_id := coalesce(NEW.creado_por_usuario_id,actor);
  IF NEW.creado_por_usuario_id IS NULL THEN
    RAISE EXCEPTION 'La ficha nueva requiere usuario creador' USING ERRCODE='23502';
  END IF;
  RETURN NEW;
END $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ficha_atencion_foto_demografica; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_foto_demografica (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    fecha_nacimiento date,
    estado_civil_id bigint,
    nivel_estudio_id bigint,
    alfabetismo boolean,
    ocupacion_id bigint,
    etnia_id bigint,
    nacionalidad_pais_id bigint,
    pais_origen_id bigint,
    departamento_origen_id bigint,
    municipio_origen_id bigint,
    pais_residencia_id bigint,
    departamento_residencia_id bigint,
    municipio_residencia_id bigint,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ocupacion_otra text,
    tipo_documento_atencion character varying(20),
    documento_identificacion_atencion text,
    otro_tipo_documento_atencion text,
    etnia_otra text,
    nivel_estudio_otro text,
    nombre_atencion text,
    nacionalidad_declarada text,
    CONSTRAINT ck_foto_origen_un_nivel CHECK ((num_nonnulls(pais_origen_id, departamento_origen_id, municipio_origen_id) <= 1)),
    CONSTRAINT ck_foto_res_un_nivel CHECK ((num_nonnulls(pais_residencia_id, departamento_residencia_id, municipio_residencia_id) <= 1)),
    CONSTRAINT ficha_atencion_foto_demograf_documento_identificacion_ate_check CHECK (((documento_identificacion_atencion IS NULL) OR (length(btrim(documento_identificacion_atencion)) > 0))),
    CONSTRAINT ficha_atencion_foto_demografica_tipo_documento_atencion_check CHECK (((tipo_documento_atencion)::text = ANY ((ARRAY['DPI_CUI'::character varying, 'PASAPORTE'::character varying, 'OTRO'::character varying])::text[]))),
    CONSTRAINT ficha_atencion_foto_demografica_version_check CHECK ((version > 0))
);


--
-- Name: foto_demografica_completa(new_horizons.ficha_atencion_foto_demografica); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.foto_demografica_completa(f new_horizons.ficha_atencion_foto_demografica) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  SELECT NULLIF(btrim(f.nombre_atencion),'') IS NOT NULL AND NULLIF(btrim(f.nacionalidad_declarada),'') IS NOT NULL
    AND f.fecha_nacimiento IS NOT NULL AND f.estado_civil_id IS NOT NULL AND f.nivel_estudio_id IS NOT NULL
    AND f.alfabetismo IS NOT NULL AND f.ocupacion_id IS NOT NULL AND f.etnia_id IS NOT NULL AND f.nacionalidad_pais_id IS NOT NULL
    AND num_nonnulls(f.pais_origen_id,f.departamento_origen_id,f.municipio_origen_id)=1
    AND num_nonnulls(f.pais_residencia_id,f.departamento_residencia_id,f.municipio_residencia_id)=1
    AND EXISTS(SELECT 1 FROM new_horizons.etnia e WHERE e.etnia_id=f.etnia_id AND (NOT e.es_otro OR NULLIF(btrim(f.etnia_otra),'') IS NOT NULL))
    AND EXISTS(SELECT 1 FROM new_horizons.nivel_estudio n WHERE n.nivel_estudio_id=f.nivel_estudio_id AND (NOT n.es_otro OR NULLIF(btrim(f.nivel_estudio_otro),'') IS NOT NULL))
    AND EXISTS(SELECT 1 FROM new_horizons.ocupacion o WHERE o.ocupacion_id=f.ocupacion_id AND (NOT o.es_otro OR NULLIF(btrim(f.ocupacion_otra),'') IS NOT NULL))
$$;


--
-- Name: impedir_borrado(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.impedir_borrado() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN RAISE EXCEPTION 'Borrado fisico no permitido'; END $$;


--
-- Name: inicializar_foto_seguimiento(bigint); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.inicializar_foto_seguimiento(p_ficha bigint) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
DECLARE destino new_horizons.ficha_atencion%ROWTYPE; fuente new_horizons.ficha_atencion_foto_demografica%ROWTYPE; resultado bigint;
BEGIN
  SELECT * INTO destino FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=p_ficha FOR UPDATE;
  IF NOT FOUND OR destino.tipo<>'SEGUIMIENTO' OR destino.estado<>'BORRADOR' THEN
    RAISE EXCEPTION 'La fotografía sólo puede inicializarse en un seguimiento en borrador' USING ERRCODE='23514';
  END IF;
  SELECT id INTO resultado FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=p_ficha;
  IF FOUND THEN RETURN resultado; END IF;
  SELECT foto.* INTO fuente FROM new_horizons.ficha_atencion f
    LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON foto.ficha_atencion_id=f.id_ficha_atencion
    WHERE f.expediente_id=destino.expediente_id AND f.estado='CONFIRMADA'
      AND (f.creado_en,f.id_ficha_atencion)<(destino.creado_en,destino.id_ficha_atencion)
    ORDER BY f.creado_en DESC,f.id_ficha_atencion DESC LIMIT 1;
  IF NOT FOUND OR fuente.id IS NULL THEN RETURN NULL; END IF;
  -- La identificación usada corresponde a cada atención y se selecciona de nuevo.
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(
    ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,
    nacionalidad_pais_id,pais_origen_id,departamento_origen_id,municipio_origen_id,pais_residencia_id,
    departamento_residencia_id,municipio_residencia_id,ocupacion_otra,etnia_otra,nivel_estudio_otro)
  VALUES(p_ficha,fuente.nombre_atencion,fuente.nacionalidad_declarada,fuente.fecha_nacimiento,fuente.estado_civil_id,fuente.nivel_estudio_id,fuente.alfabetismo,
    fuente.ocupacion_id,fuente.etnia_id,fuente.nacionalidad_pais_id,fuente.pais_origen_id,fuente.departamento_origen_id,
    fuente.municipio_origen_id,fuente.pais_residencia_id,fuente.departamento_residencia_id,fuente.municipio_residencia_id,
    fuente.ocupacion_otra,fuente.etnia_otra,fuente.nivel_estudio_otro) RETURNING id INTO resultado;
  INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle)
    SELECT resultado,categoria_codigo,detalle FROM new_horizons.foto_categoria_residencial
    WHERE foto_demografica_id=fuente.id AND activo;
  INSERT INTO new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id,detalle_otra)
    SELECT resultado,tipo_discapacidad_id,detalle_otra FROM new_horizons.foto_discapacidad
    WHERE foto_demografica_id=fuente.id AND activo;
  RETURN resultado;
END $$;


--
-- Name: local_json_seguro(jsonb); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.local_json_seguro(j jsonb) RETURNS jsonb
    LANGUAGE sql IMMUTABLE
    AS $$

 SELECT jsonb_object_agg(key,CASE WHEN (key='id' OR key LIKE '%\_id' ESCAPE '\') AND value <> 'null'::jsonb THEN to_jsonb(value #>> '{}') ELSE value END)

 FROM jsonb_each(j)

$$;


--
-- Name: local_proteger_documento(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.local_proteger_documento() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: normalizar_nivel_geografico(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.normalizar_nivel_geografico() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_TABLE_NAME IN ('beneficiaria','ficha_atencion_foto_demografica') THEN
    PERFORM * FROM new_horizons.resolver_jerarquia_geografica(NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id);
    IF NEW.municipio_origen_id IS NOT NULL THEN NEW.pais_origen_id:=NULL; NEW.departamento_origen_id:=NULL;
    ELSIF NEW.departamento_origen_id IS NOT NULL THEN NEW.pais_origen_id:=NULL; END IF;
  END IF;
  IF TG_TABLE_NAME IN ('residencia','ficha_atencion_foto_demografica') THEN
    PERFORM * FROM new_horizons.resolver_jerarquia_geografica(NEW.pais_residencia_id,NEW.departamento_residencia_id,NEW.municipio_residencia_id);
    IF NEW.municipio_residencia_id IS NOT NULL THEN NEW.pais_residencia_id:=NULL; NEW.departamento_residencia_id:=NULL;
    ELSIF NEW.departamento_residencia_id IS NOT NULL THEN NEW.pais_residencia_id:=NULL; END IF;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: normalizar_valor_otro(text); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.normalizar_valor_otro(valor text) RETURNS text
    LANGUAGE sql IMMUTABLE STRICT
    AS $_$
  SELECT NULLIF(
    regexp_replace(
      regexp_replace(
        btrim(
          translate(
            lower(
              translate(
                regexp_replace(valor, U&'[\0300-\036F]', '', 'g'),
                U&'\200B\200C\200D\FEFF',
                ''
              )
            ),
            'áàäâãåéèëêíìïîóòöôõúùüûñç',
            'aaaaaaeeeeiiiiooooouuuunc'
          )
        ),
        '[[:space:]]+',
        ' ',
        'g'
      ),
      '[.[:space:]]+$',
      '',
      'g'
    ),
    ''
  )
$_$;


--
-- Name: preparar_referencia_ficha(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.preparar_referencia_ficha() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE tipo_ficha text;
BEGIN
  SELECT tipo INTO tipo_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id FOR SHARE;
  IF tipo_ficha IS DISTINCT FROM 'INICIAL' THEN
    RAISE EXCEPTION 'Las recomendaciones documentadas corresponden a una ficha inicial' USING ERRCODE='23514';
  END IF;
  IF TG_OP='UPDATE' AND (NEW.ficha_atencion_id,NEW.tipo,NEW.referencia_interna_id,NEW.referencia_externa_id)
    IS DISTINCT FROM (OLD.ficha_atencion_id,OLD.tipo,OLD.referencia_interna_id,OLD.referencia_externa_id) THEN
    RAISE EXCEPTION 'No se puede trasladar una referencia entre fichas o destinos' USING ERRCODE='23514';
  END IF;
  IF TG_OP='INSERT' AND NEW.tipo='INTERNA' THEN
    SELECT tipo INTO NEW.destino_atencion FROM new_horizons.referencia_interna WHERE referencia_interna_id=NEW.referencia_interna_id;
  ELSIF TG_OP='INSERT' AND NEW.referencia_externa_id IS NOT NULL THEN
    SELECT tipo INTO NEW.destino_atencion FROM new_horizons.referencia_externa WHERE referencia_externa_id=NEW.referencia_externa_id;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: preparar_version(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.preparar_version() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 NEW.version:=OLD.version+1; NEW.actualizado_en:=clock_timestamp(); RETURN NEW;
END $$;


--
-- Name: proteger_area_tipo_formulario(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_area_tipo_formulario() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.area_id IS DISTINCT FROM OLD.area_id AND EXISTS
     (SELECT 1 FROM new_horizons.formulario_area WHERE tipo=OLD.codigo) THEN
    RAISE EXCEPTION 'No se puede cambiar el área de un tipo utilizado' USING ERRCODE='23503';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_autoria_entrada(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_autoria_entrada() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE actor bigint;
BEGIN
  IF TG_OP='INSERT' THEN
    actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
    IF actor IS NULL OR NEW.capturado_por IS DISTINCT FROM actor THEN
      RAISE EXCEPTION 'El usuario capturador debe ser quien registra la entrada' USING ERRCODE='23514';
    END IF;
  ELSIF NEW.capturado_por IS DISTINCT FROM OLD.capturado_por THEN
    RAISE EXCEPTION 'No se permite cambiar la autoría de la entrada' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_cabecera(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_cabecera() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (NEW.expediente_id,NEW.nino_id,NEW.tipo) IS DISTINCT FROM (OLD.expediente_id,OLD.nino_id,OLD.tipo) THEN
    RAISE EXCEPTION 'No se permite cambiar el expediente, sujeto o tipo';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_confirmacion_foto_hijos(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_confirmacion_foto_hijos() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: proteger_creador_ficha(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_creador_ficha() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF OLD.creado_por_usuario_id IS NOT NULL AND NEW.creado_por_usuario_id IS NULL THEN
    RAISE EXCEPTION 'No se puede eliminar el creador de la ficha' USING ERRCODE='23502';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_expediente_nino_fotografiado(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_expediente_nino_fotografiado() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: proteger_ficha_apoyo(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_ficha_apoyo() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.ficha_atencion_id IS DISTINCT FROM OLD.ficha_atencion_id THEN
    RAISE EXCEPTION 'No se puede trasladar el apoyo a otra ficha' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_identidad_categoria_residencial(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_identidad_categoria_residencial() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF to_jsonb(NEW)->>TG_ARGV[0] IS DISTINCT FROM to_jsonb(OLD)->>TG_ARGV[0]
     OR NEW.categoria_codigo IS DISTINCT FROM OLD.categoria_codigo THEN
    RAISE EXCEPTION 'No se permite trasladar una categoría residencial';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_identidad_expediente(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_identidad_expediente() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 IF NEW.id_expediente IS DISTINCT FROM OLD.id_expediente
    OR NEW.beneficiaria_id IS DISTINCT FROM OLD.beneficiaria_id THEN
  RAISE EXCEPTION 'No se permite reasignar la identidad de un expediente';
 END IF;
 RETURN NEW;
END $$;


--
-- Name: proteger_marca_otro(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_marca_otro() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE usada boolean;
BEGIN
  IF OLD.es_otro AND NOT NEW.es_otro THEN
    CASE TG_TABLE_NAME
      WHEN 'tipo_violencia' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_violencia_otra WHERE tipo_violencia_id=OLD.tipo_violencia_id) INTO usada;
      WHEN 'objeto_agresor' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_objeto_otro WHERE objeto_agresor_id=OLD.objeto_agresor_id) INTO usada;
      ELSE SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_riesgo_otro WHERE situacion_riesgo_id=OLD.situacion_riesgo_id) INTO usada;
    END CASE;
    IF usada THEN RAISE EXCEPTION 'La categoría Otra tiene descripciones registradas' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_origen(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_origen() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 IF NEW.formulario_id IS DISTINCT FROM OLD.formulario_id THEN
 RAISE EXCEPTION 'No se permite trasladar registros entre formularios'; END IF;
 RETURN NEW;
END $$;


--
-- Name: proteger_origen_directo_area(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_origen_directo_area() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF (NEW.expediente_id,NEW.area_id) IS DISTINCT FROM (OLD.expediente_id,OLD.area_id) THEN
    RAISE EXCEPTION 'No se permite trasladar el registro entre expedientes o áreas';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_origen_entrada_area(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_origen_entrada_area() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.expediente_id IS DISTINCT FROM OLD.expediente_id OR NEW.area_id IS DISTINCT FROM OLD.area_id THEN
    RAISE EXCEPTION 'No se permite trasladar una entrada entre expedientes o áreas';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_origen_foto_demografica(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_origen_foto_demografica() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.ficha_atencion_id IS DISTINCT FROM OLD.ficha_atencion_id THEN
    RAISE EXCEPTION 'No se permite trasladar una fotografía entre fichas';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: proteger_origen_padre_nino(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_origen_padre_nino() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 IF NEW.nino_id IS DISTINCT FROM OLD.nino_id THEN
  RAISE EXCEPTION 'No se permite trasladar datos de paternidad entre niños';
 END IF;
 RETURN NEW;
END $$;


--
-- Name: proteger_otro_demografico(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.proteger_otro_demografico() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE usada boolean;
BEGIN
  IF NEW.es_otro IS NOT DISTINCT FROM OLD.es_otro THEN RETURN NEW; END IF;
  CASE TG_TABLE_NAME
    WHEN 'etnia' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE etnia_id=OLD.etnia_id) INTO usada;
    WHEN 'nivel_estudio' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE nivel_estudio_id=OLD.nivel_estudio_id) INTO usada;
    ELSE SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE ocupacion_id=OLD.ocupacion_id) INTO usada;
  END CASE;
  IF usada THEN RAISE EXCEPTION 'No se puede reclasificar una categoría usada en fotografías' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;


--
-- Name: registrar_otro_estructurado(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.registrar_otro_estructurado() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE seccion_valor text; campo_valor text; texto_valor text; normalizado text;
BEGIN
  CASE TG_TABLE_NAME
    WHEN 'ficha_violencia_otra' THEN seccion_valor:='tipos-violencia'; campo_valor:='otra'; texto_valor:=NEW.descripcion;
    WHEN 'ficha_objeto_otro' THEN seccion_valor:='objetos-agresion'; campo_valor:='otra'; texto_valor:=NEW.descripcion;
    WHEN 'ficha_riesgo_otro' THEN seccion_valor:='situaciones-riesgo'; campo_valor:='otraSituacion'; texto_valor:=NEW.descripcion;
    ELSE seccion_valor:='salud'; campo_valor:='otraDiscapacidad'; texto_valor:=NEW.detalle_otra;
  END CASE;
  normalizado:=new_horizons.normalizar_valor_otro(texto_valor);
  IF normalizado IS NOT NULL THEN
    INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
      VALUES(seccion_valor,campo_valor,normalizado) ON CONFLICT(seccion,campo,valor_normalizado) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: registrar_otro_tipo_documento_beneficiaria(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.registrar_otro_tipo_documento_beneficiaria() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: registrar_otros_demograficos(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.registrar_otros_demograficos() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE v_campo text; v_valor text; normalizado text;
BEGIN
  FOR v_campo,v_valor IN SELECT * FROM (VALUES ('otraEtnia',NEW.etnia_otra),('otroNivelEscolaridad',NEW.nivel_estudio_otro)) v(campo,valor) LOOP
    normalizado:=new_horizons.normalizar_valor_otro(v_valor);
    IF normalizado IS NOT NULL THEN
      INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
        VALUES('datos-generales',v_campo,normalizado) ON CONFLICT (seccion,campo,valor_normalizado) DO NOTHING;
    END IF;
  END LOOP;
  RETURN NEW;
END $$;


--
-- Name: registrar_otros_existentes(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.registrar_otros_existentes() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE seccion_valor text; campo_valor text; texto_valor text; normalizado text;
BEGIN
  IF TG_TABLE_NAME='foto_categoria_residencial' THEN
    IF NEW.categoria_codigo<>'OTRO' THEN RETURN NEW; END IF;
    seccion_valor:='residencia'; campo_valor:='otroDetalleResidencial'; texto_valor:=NEW.detalle;
  ELSIF TG_TABLE_NAME='ficha_atencion' THEN
    seccion_valor:='situaciones-riesgo'; campo_valor:='otroPeriodo'; texto_valor:=NEW.detalle_otra_duracion_agresion;
  ELSE
    normalizado:=new_horizons.normalizar_valor_otro(NEW.otro_tipo_documento_atencion);
    IF normalizado IS NOT NULL THEN
      INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
        VALUES('agresores','otroTipoDocumento',normalizado) ON CONFLICT(seccion,campo,valor_normalizado) DO NOTHING;
    END IF;
    seccion_valor:='situaciones-riesgo'; campo_valor:='otroVinculoAgresor'; texto_valor:=NEW.detalle_otra_relacion;
  END IF;
  normalizado:=new_horizons.normalizar_valor_otro(texto_valor);
  IF normalizado IS NOT NULL THEN
    INSERT INTO new_horizons.valor_otro_ficha_inicial(seccion,campo,valor_normalizado)
      VALUES(seccion_valor,campo_valor,normalizado) ON CONFLICT(seccion,campo,valor_normalizado) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: registrar_transaccion_confirmacion(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.registrar_transaccion_confirmacion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE estado_nuevo text; estado_anterior text;
BEGIN
  estado_nuevo:=to_jsonb(NEW)->>TG_ARGV[0];
  IF TG_OP='INSERT' THEN
    NEW.confirmacion_transaccion:=CASE WHEN estado_nuevo=TG_ARGV[1] THEN pg_current_xact_id() ELSE NULL END;
  ELSE
    estado_anterior:=to_jsonb(OLD)->>TG_ARGV[0];
    IF estado_anterior=TG_ARGV[1] AND estado_nuevo='BORRADOR' THEN
      RAISE EXCEPTION 'Una ficha confirmada no vuelve a borrador' USING ERRCODE='23514';
    END IF;
    IF NEW.confirmacion_transaccion IS DISTINCT FROM OLD.confirmacion_transaccion THEN
      RAISE EXCEPTION 'No se puede alterar la marca de confirmación' USING ERRCODE='23514';
    END IF;
    IF estado_anterior<>TG_ARGV[1] AND estado_nuevo=TG_ARGV[1] THEN
      NEW.confirmacion_transaccion:=pg_current_xact_id();
    END IF;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: reporteria_acciones_primera_atencion_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_acciones_primera_atencion_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(expediente_id bigint, beneficiaria_id bigint, entrada_id bigint, area_id bigint, tipo_accion_evolutiva_id bigint, fecha_atencion timestamp with time zone)
    LANGUAGE sql STABLE
    AS $$
  SELECT primera.expediente_id,primera.beneficiaria_id,entrada.id,entrada.area_id,
    entrada.tipo_accion_evolutiva_id,entrada.fecha_atencion
  FROM new_horizons.reporteria_primera_atencion_periodo(inicio,fin_exclusivo) primera
  JOIN new_horizons.entrada_evolutiva entrada ON entrada.expediente_id=primera.expediente_id
  WHERE entrada.fecha_atencion >= (inicio::timestamp AT TIME ZONE 'America/Guatemala')
    AND entrada.fecha_atencion < (fin_exclusivo::timestamp AT TIME ZONE 'America/Guatemala')
$$;


--
-- Name: reporteria_demografia_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_demografia_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamp with time zone, edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint, alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint, pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint, pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint, tiene_fotografia boolean)
    LANGUAGE sql STABLE
    AS $$
  SELECT * FROM new_horizons.reporteria_mujeres_periodo(inicio,fin_exclusivo)
  WHERE tiene_fotografia
$$;


--
-- Name: reporteria_gestacion_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_gestacion_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(beneficiaria_id bigint, ficha_atencion_id bigint, en_gestacion boolean)
    LANGUAGE sql STABLE
    AS $$
  SELECT mujeres.beneficiaria_id,f.id_ficha_atencion,f.en_gestacion
  FROM new_horizons.reporteria_mujeres_periodo(inicio,fin_exclusivo) mujeres
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=mujeres.ficha_atencion_id
$$;


--
-- Name: reporteria_hijos_categoria_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_hijos_categoria_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(beneficiaria_id bigint, nino_id bigint, genero character varying, categoria text)
    LANGUAGE sql STABLE
    AS $$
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


--
-- Name: reporteria_hijos_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_hijos_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(beneficiaria_id bigint, nino_id bigint, genero character varying)
    LANGUAGE sql STABLE
    AS $$
  SELECT mujeres.beneficiaria_id,n.nino_id,n.genero
  FROM new_horizons.reporteria_mujeres_periodo(inicio,fin_exclusivo) mujeres
  JOIN new_horizons.expediente e ON e.beneficiaria_id=mujeres.beneficiaria_id
  JOIN new_horizons.nino n ON n.expediente_id=e.id_expediente AND n.activo
$$;


--
-- Name: reporteria_mujeres_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_mujeres_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamp with time zone, edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint, alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint, pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint, pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint, tiene_fotografia boolean)
    LANGUAGE sql STABLE
    AS $$
  SELECT * FROM new_horizons.reporteria_mujeres_por_tipo_periodo(inicio,fin_exclusivo,NULL)
$$;


--
-- Name: reporteria_mujeres_por_tipo_periodo(date, date, text); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_mujeres_por_tipo_periodo(inicio date, fin_exclusivo date, tipo_ficha text) RETURNS TABLE(beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamp with time zone, edad_cierre integer, estado_civil_id bigint, nivel_estudio_id bigint, alfabetismo boolean, ocupacion_id bigint, etnia_id bigint, nacionalidad_pais_id bigint, pais_origen_id bigint, departamento_origen_id bigint, municipio_origen_id bigint, pais_residencia_id bigint, departamento_residencia_id bigint, municipio_residencia_id bigint, tiene_fotografia boolean)
    LANGUAGE plpgsql STABLE
    AS $$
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


--
-- Name: reporteria_ocupacion_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_ocupacion_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(beneficiaria_id bigint, ficha_atencion_id bigint, ocupacion_original_id bigint, nombre_original character varying, ocupacion_canonica_id bigint, nombre_canonico character varying, requiere_revision boolean)
    LANGUAGE sql STABLE
    AS $$
  SELECT m.beneficiaria_id,m.ficha_atencion_id,m.ocupacion_id,
    o.nombre_original,o.ocupacion_canonica_id,o.nombre_canonico,o.requiere_revision
  FROM new_horizons.reporteria_demografia_periodo(inicio,fin_exclusivo) m
  LEFT JOIN new_horizons.v_ocupacion_clasificada o ON o.ocupacion_original_id=m.ocupacion_id
$$;


--
-- Name: reporteria_primera_atencion_periodo(date, date); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.reporteria_primera_atencion_periodo(inicio date, fin_exclusivo date) RETURNS TABLE(expediente_id bigint, beneficiaria_id bigint, ficha_atencion_id bigint, creado_en timestamp with time zone)
    LANGUAGE plpgsql STABLE
    AS $$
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


--
-- Name: resolver_jerarquia_geografica(bigint, bigint, bigint); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.resolver_jerarquia_geografica(p_pais bigint, p_departamento bigint, p_municipio bigint) RETURNS TABLE(pais_id bigint, departamento_id bigint, municipio_id bigint)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE pais_resuelto bigint; departamento_resuelto bigint;
BEGIN
  IF p_municipio IS NOT NULL THEN
    SELECT d.pais_id,d.departamento_id INTO pais_resuelto,departamento_resuelto
    FROM new_horizons.municipio m JOIN new_horizons.departamento d ON d.departamento_id=m.departamento_id
    WHERE m.municipio_id=p_municipio;
    IF NOT FOUND THEN RAISE EXCEPTION 'Municipio inexistente' USING ERRCODE='23503'; END IF;
    IF (p_departamento IS NOT NULL AND p_departamento<>departamento_resuelto)
       OR (p_pais IS NOT NULL AND p_pais<>pais_resuelto) THEN
      RAISE EXCEPTION 'Jerarquía geográfica incompatible' USING ERRCODE='23514';
    END IF;
    RETURN QUERY SELECT pais_resuelto,departamento_resuelto,p_municipio;
  ELSIF p_departamento IS NOT NULL THEN
    SELECT d.pais_id INTO pais_resuelto FROM new_horizons.departamento d WHERE d.departamento_id=p_departamento;
    IF NOT FOUND THEN RAISE EXCEPTION 'Departamento inexistente' USING ERRCODE='23503'; END IF;
    IF p_pais IS NOT NULL AND p_pais<>pais_resuelto THEN
      RAISE EXCEPTION 'Jerarquía geográfica incompatible' USING ERRCODE='23514';
    END IF;
    RETURN QUERY SELECT pais_resuelto,p_departamento,NULL::bigint;
  ELSIF p_pais IS NOT NULL THEN
    IF NOT EXISTS(SELECT 1 FROM new_horizons.pais p WHERE p.pais_id=p_pais) THEN
      RAISE EXCEPTION 'País inexistente' USING ERRCODE='23503';
    END IF;
    RETURN QUERY SELECT p_pais,NULL::bigint,NULL::bigint;
  ELSE
    RETURN QUERY SELECT NULL::bigint,NULL::bigint,NULL::bigint;
  END IF;
END $$;


--
-- Name: seccion_contiene_campos_relacionales(text, jsonb); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.seccion_contiene_campos_relacionales(seccion text, contenido jsonb) RETURNS boolean
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    AS $$
  SELECT CASE seccion
    WHEN 'identificacion' THEN contenido ?| ARRAY['sexoDeclarado','idiomaAtencion','estadoMigratorio','nacionalidadDeclarada','nacionalidadPaisId','personaAcompanante','parentescoAcompanante','cuiAcompanante']
    WHEN 'residencia' THEN contenido ?| ARRAY['paisResidenciaId','departamentoResidenciaId','municipioResidenciaId','direccionActual','telefonoCasa','telefonoCelular','direccionAlternativa','personaEnlace','relacionPersonaEnlace','telefonoPersonaEnlace','celularPersonaEnlace','areaResidencial','coloniaBarrio','asentamientoZona','aldea','caserio','canton']
    WHEN 'datos-generales' THEN contenido ?| ARRAY['estadoCivilId','etniaId','ocupacionId','situacionSocioeconomica','estudiaActualmente','lugarTrabajoOEstudio','direccionTrabajoOEstudio','telefonoTrabajoOEstudio','personaContactoTrabajoOEstudio','cargoPersonaContacto','alfabetismo','nivelEstudioId']
    WHEN 'salud' THEN contenido ?| ARRAY['enGestacion','tiposDiscapacidad','enfermedadPermanente','nombreEnfermedad','tipoTratamiento','otrosPadecimientos']
    WHEN 'motivo-consulta' THEN contenido ? 'seleccion'
    WHEN 'tipos-violencia' THEN contenido ? 'seleccion'
    WHEN 'objetos-agresion' THEN contenido ? 'seleccion'
    WHEN 'situaciones-riesgo' THEN contenido ?| ARRAY['factores','tiempoAgresion','vinculosAgresores']
    WHEN 'referencias' THEN contenido ? 'origen'
    ELSE false
  END
$$;


--
-- Name: seccion_contiene_solo_narrativa(text, jsonb); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.seccion_contiene_solo_narrativa(seccion text, contenido jsonb) RETURNS boolean
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    AS $$
  SELECT jsonb_typeof(contenido)='object' AND contenido - CASE seccion
    WHEN 'identificacion' THEN ARRAY['observacionesIdentificacion']
    WHEN 'motivo-consulta' THEN ARRAY['relato']
    WHEN 'analisis-riesgo' THEN ARRAY['analisis']
    WHEN 'plan-seguridad' THEN ARRAY['plan']
    WHEN 'entrevista-inicial' THEN ARRAY['detalle']
    WHEN 'observaciones' THEN ARRAY['detalle']
    ELSE ARRAY[]::text[]
  END = '{}'::jsonb
$$;


--
-- Name: sincronizar_agresor_al_guardar_relacion(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.sincronizar_agresor_al_guardar_relacion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP='UPDATE' AND (NEW.id_agresor,NEW.ficha_atencion_id) IS DISTINCT FROM (OLD.id_agresor,OLD.ficha_atencion_id) THEN
    RAISE EXCEPTION 'No se puede trasladar la fotografía de agresor entre fichas';
  END IF;
  PERFORM new_horizons.sincronizar_agresor_ficha(NEW.id_agresor,NEW.ficha_atencion_id);
  RETURN NEW;
END $$;


--
-- Name: sincronizar_agresor_ficha(bigint, bigint); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.sincronizar_agresor_ficha(p_agresor bigint, p_ficha bigint) RETURNS void
    LANGUAGE plpgsql
    AS $$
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
    horario_inicio=coalesce(foto.horario_inicio_atencion,horario_inicio),
    horario_fin=coalesce(foto.horario_fin_atencion,horario_fin),
    ingreso_mensual=coalesce(foto.ingreso_mensual_atencion,ingreso_mensual),
    conocimiento_violencia_sexual=coalesce(foto.conocimiento_violencia_sexual_atencion,conocimiento_violencia_sexual)
  WHERE agresor_id=p_agresor AND
    (edad,ocupacion,lugar_trabajo,horario_inicio,horario_fin,ingreso_mensual,conocimiento_violencia_sexual)
    IS DISTINCT FROM
    (coalesce(foto.edad_atencion,edad),coalesce(nullif(btrim(foto.ocupacion_atencion),''),ocupacion),
     coalesce(nullif(btrim(foto.lugar_trabajo_atencion),''),lugar_trabajo),coalesce(foto.horario_inicio_atencion,horario_inicio),coalesce(foto.horario_fin_atencion,horario_fin),
     coalesce(foto.ingreso_mensual_atencion,ingreso_mensual),coalesce(foto.conocimiento_violencia_sexual_atencion,conocimiento_violencia_sexual));
  UPDATE new_horizons.persona_relacionada SET
    telefono=coalesce(nullif(btrim(foto.telefono_atencion),''),telefono),
    direccion=coalesce(nullif(btrim(foto.direccion_atencion),''),direccion),
    nombre=coalesce(foto.nombre_atencion,nombre),
    cui=coalesce(foto.documento_atencion,cui),
    tipo_documento=CASE WHEN foto.documento_atencion IS NOT NULL THEN coalesce(foto.tipo_documento_atencion,tipo_documento) ELSE tipo_documento END,
    otro_tipo_documento=CASE
      WHEN foto.documento_atencion IS NULL OR foto.tipo_documento_atencion IS NULL THEN otro_tipo_documento
      WHEN foto.tipo_documento_atencion='OTRO' THEN coalesce(foto.otro_tipo_documento_atencion,otro_tipo_documento)
      ELSE NULL END
  WHERE id=actual.persona_id AND
    (telefono,direccion,nombre,cui,tipo_documento,otro_tipo_documento) IS DISTINCT FROM
    (coalesce(nullif(btrim(foto.telefono_atencion),''),telefono),coalesce(nullif(btrim(foto.direccion_atencion),''),direccion),coalesce(foto.nombre_atencion,nombre),coalesce(foto.documento_atencion,cui),
     CASE WHEN foto.documento_atencion IS NOT NULL THEN coalesce(foto.tipo_documento_atencion,tipo_documento) ELSE tipo_documento END,
     CASE WHEN foto.documento_atencion IS NULL OR foto.tipo_documento_atencion IS NULL THEN otro_tipo_documento
          WHEN foto.tipo_documento_atencion='OTRO' THEN coalesce(foto.otro_tipo_documento_atencion,otro_tipo_documento) ELSE NULL END);
  IF nullif(btrim(razon),'') IS NULL THEN PERFORM set_config('new_horizons.motivo',coalesce(razon,''),true); END IF;
END $$;


--
-- Name: sincronizar_agresores_al_confirmar(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.sincronizar_agresores_al_confirmar() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: tocar_cabecera(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.tocar_cabecera() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 UPDATE new_horizons.formulario_area SET motivo_cambio=nullif(current_setting('new_horizons.motivo',true),'') WHERE id=NEW.formulario_id;
 RETURN NEW;
END $$;


--
-- Name: validar_acompanante_al_confirmar(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_acompanante_al_confirmar() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_acompanante_inicial(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_acompanante_inicial() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_apoyo_previo_confirmado(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_apoyo_previo_confirmado() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE ficha bigint; estado_ficha text; recibio boolean;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    ficha := NEW.id_ficha_atencion;
  ELSE
    ficha := NEW.ficha_atencion_id;
  END IF;
  SELECT estado,recibio_apoyo_previo INTO estado_ficha,recibio
    FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha;
  IF estado_ficha='CONFIRMADA' AND recibio IS TRUE AND NOT EXISTS (
    SELECT 1 FROM new_horizons.apoyo_previo_ficha a WHERE a.ficha_atencion_id=ficha
      AND NULLIF(btrim(a.lugar),'') IS NOT NULL AND NULLIF(btrim(a.tipo_apoyo),'') IS NOT NULL
      AND a.fecha_inicio IS NOT NULL AND a.fecha_fin IS NOT NULL AND a.trae_denuncia IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'El apoyo previo requiere lugar, tipo, fechas y respuesta sobre denuncia' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;


--
-- Name: validar_autorizacion_ficha(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_autorizacion_ficha() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE actor bigint; estado_objetivo text; area_objetivo bigint; version_objetivo integer; tipo_atencion text;
BEGIN
  actor:=nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM new_horizons.usuario WHERE id_usuario=actor AND activo) THEN
    RAISE EXCEPTION 'Se requiere una cuenta activa para la autorización' USING ERRCODE='42501';
  END IF;
  IF TG_OP='INSERT' THEN
    IF NEW.estado<>'PENDIENTE' OR NEW.solicitante_usuario_id<>actor THEN
      RAISE EXCEPTION 'La solicitud debe ser pendiente y pertenecer a quien la registra' USING ERRCODE='42501';
    END IF;
    IF num_nonnulls(NEW.ficha_atencion_id,NEW.formulario_area_id)<>1 THEN
      RAISE EXCEPTION 'Seleccione una sola ficha' USING ERRCODE='23514';
    END IF;
    IF NEW.ficha_atencion_id IS NOT NULL THEN
      SELECT f.estado,f.tipo,f.area_registradora_id,f.version INTO estado_objetivo,tipo_atencion,area_objetivo,version_objetivo
        FROM new_horizons.ficha_atencion f WHERE f.id_ficha_atencion=NEW.ficha_atencion_id FOR SHARE;
      IF tipo_atencion='INICIAL' THEN
        SELECT r.id_area INTO area_objetivo FROM new_horizons.usuario u
          JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado JOIN new_horizons.rol r ON r.id_rol=e.rol_id
          WHERE u.id_usuario=actor;
      END IF;
    ELSE
      SELECT f.estado_codigo,t.area_id,f.version INTO estado_objetivo,area_objetivo,version_objetivo
        FROM new_horizons.formulario_area f JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo
        WHERE f.id=NEW.formulario_area_id FOR SHARE OF f;
    END IF;
    IF estado_objetivo IS NULL OR estado_objetivo NOT IN ('CONFIRMADA','CONFIRMADO') OR area_objetivo IS NULL THEN
      RAISE EXCEPTION 'La ficha debe estar confirmada y tener un área de coordinación' USING ERRCODE='23514';
    END IF;
    NEW.area_id:=area_objetivo;
    NEW.version_ficha:=version_objetivo;
    NEW.solicitado_en:=clock_timestamp();
  ELSE
    IF (NEW.ficha_atencion_id,NEW.formulario_area_id,NEW.version_ficha,NEW.solicitante_usuario_id,NEW.area_id,NEW.motivo_solicitud,NEW.solicitado_en)
       IS DISTINCT FROM (OLD.ficha_atencion_id,OLD.formulario_area_id,OLD.version_ficha,OLD.solicitante_usuario_id,OLD.area_id,OLD.motivo_solicitud,OLD.solicitado_en) THEN
      RAISE EXCEPTION 'No se puede alterar la solicitud original' USING ERRCODE='23514';
    END IF;
    IF NOT EXISTS(SELECT 1 FROM new_horizons.coordinacion_usuario WHERE usuario_id=actor AND area_id=OLD.area_id AND revocado_en IS NULL) THEN
      RAISE EXCEPTION 'Sólo la coordinación correspondiente puede resolver o revocar' USING ERRCODE='42501';
    END IF;
    IF OLD.estado='PENDIENTE' AND NEW.estado IN ('APROBADA','RECHAZADA') THEN
      NEW.resuelto_por_usuario_id:=actor;
      NEW.resuelto_en:=clock_timestamp();
      NEW.vence_en:=CASE WHEN NEW.estado='APROBADA' THEN NEW.resuelto_en+interval '24 hours' ELSE NULL END;
    ELSIF OLD.estado='APROBADA' AND NEW.estado='REVOCADA' THEN
      IF (NEW.resuelto_por_usuario_id,NEW.resuelto_en,NEW.motivo_resolucion,NEW.vence_en)
         IS DISTINCT FROM (OLD.resuelto_por_usuario_id,OLD.resuelto_en,OLD.motivo_resolucion,OLD.vence_en) THEN
        RAISE EXCEPTION 'No se puede alterar la aprobación anterior' USING ERRCODE='23514';
      END IF;
      NEW.revocado_por_usuario_id:=actor;
      NEW.revocado_en:=clock_timestamp();
    ELSE
      RAISE EXCEPTION 'Transición de autorización no permitida' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_clasificacion_ocupacion(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_clasificacion_ocupacion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  -- Serializar cambios impide que se formen cadenas entre categorías canónicas.
  LOCK TABLE new_horizons.clasificacion_ocupacion IN SHARE ROW EXCLUSIVE MODE;
  IF TG_OP='UPDATE' AND NEW.ocupacion_original_id IS DISTINCT FROM OLD.ocupacion_original_id THEN
    RAISE EXCEPTION 'No se permite trasladar una clasificación entre ocupaciones';
  END IF;
  IF EXISTS(SELECT 1 FROM new_horizons.clasificacion_ocupacion c
       WHERE c.ocupacion_original_id=NEW.ocupacion_canonica_id AND c.id<>NEW.id)
    OR EXISTS(SELECT 1 FROM new_horizons.clasificacion_ocupacion c
       WHERE c.ocupacion_canonica_id=NEW.ocupacion_original_id AND c.id<>NEW.id) THEN
    RAISE EXCEPTION 'La ocupación canónica no puede ser una variante ni estar en revisión';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_conyuge_psicologia(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_conyuge_psicologia() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_detalle_otra_categoria(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_detalle_otra_categoria() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE es_otra boolean;
BEGIN
  IF TG_OP='UPDATE' AND (to_jsonb(NEW)->>'ficha_atencion_id',to_jsonb(NEW)->>TG_ARGV[0])
    IS DISTINCT FROM (to_jsonb(OLD)->>'ficha_atencion_id',to_jsonb(OLD)->>TG_ARGV[0]) THEN
    RAISE EXCEPTION 'No se puede trasladar la descripción entre fichas o categorías' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='ficha_violencia_otra' THEN
    SELECT es_otro INTO es_otra FROM new_horizons.tipo_violencia WHERE tipo_violencia_id=NEW.tipo_violencia_id FOR SHARE;
  ELSIF TG_TABLE_NAME='ficha_objeto_otro' THEN
    SELECT es_otro INTO es_otra FROM new_horizons.objeto_agresor WHERE objeto_agresor_id=NEW.objeto_agresor_id FOR SHARE;
  ELSE
    SELECT es_otro INTO es_otra FROM new_horizons.situacion_riesgo WHERE situacion_riesgo_id=NEW.situacion_riesgo_id FOR SHARE;
  END IF;
  IF es_otra IS DISTINCT FROM true THEN RAISE EXCEPTION 'La descripción requiere la categoría Otra' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_estancia_nino(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_estancia_nino() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM new_horizons.activos_albergue a JOIN new_horizons.expediente ex ON ex.beneficiaria_id=a.beneficiaria_id JOIN new_horizons.nino n ON n.expediente_id=ex.id_expediente
 WHERE a.activo_albergue_id=NEW.activo_albergue_id AND n.nino_id=NEW.nino_id
 AND (NEW.fecha_ingreso AT TIME ZONE 'America/Guatemala')::date>=a.fecha_ingreso AND (a.fecha_egreso IS NULL OR (NEW.fecha_egreso IS NOT NULL AND (NEW.fecha_egreso AT TIME ZONE 'America/Guatemala')::date<=a.fecha_egreso)))
 THEN RAISE EXCEPTION 'Estancia infantil incompatible con expediente o estancia principal'; END IF;
 RETURN NEW;
END $$;


--
-- Name: validar_examen(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_examen() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM new_horizons.formulario_area WHERE id=NEW.formulario_id AND tipo IN ('PSICOLOGIA_MUJER','PSICOLOGIA_NINEZ')) THEN
 RAISE EXCEPTION 'Examen mental solo para Psicologia'; END IF; RETURN NEW;
END $$;


--
-- Name: validar_firma(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_firma() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_formulario(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_formulario() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE fid bigint; f new_horizons.formulario_area; correcto boolean;
BEGIN
 IF TG_TABLE_NAME='formulario_area' THEN fid:=NEW.id; ELSE fid:=NEW.formulario_id; END IF;
 SELECT * INTO f FROM new_horizons.formulario_area WHERE id=fid;
 CASE f.tipo

 WHEN 'PSICOLOGIA_MUJER' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.psicologia_mujer WHERE formulario_id=fid) INTO correcto;
 WHEN 'PSICOLOGIA_NINEZ' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.psicologia_ninez WHERE formulario_id=fid) INTO correcto;
 WHEN 'SOCIAL' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_social WHERE formulario_id=fid) INTO correcto;
 WHEN 'MEDICINA_NINEZ' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.consulta_medica WHERE formulario_id=fid) INTO correcto;
 WHEN 'MEDICINA_ADOLESCENTE' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.consulta_medica WHERE formulario_id=fid) INTO correcto;
 WHEN 'MEDICINA_MUJER' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.consulta_medica WHERE formulario_id=fid) INTO correcto;
 WHEN 'LEGAL' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_legal WHERE formulario_id=fid) INTO correcto;
 WHEN 'REFERENCIA_LEGAL' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.referencia_legal WHERE formulario_id=fid) INTO correcto;
 WHEN 'GUARDERIA' THEN SELECT EXISTS(SELECT 1 FROM new_horizons.ficha_guarderia WHERE formulario_id=fid) INTO correcto;
 ELSE correcto:=false; END CASE;
 IF NOT correcto THEN RAISE EXCEPTION 'Falta detalle para formulario %',fid; END IF;
 RETURN NULL; END $$;


--
-- Name: validar_foto_al_confirmar(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_foto_al_confirmar() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NULL; END IF;
  IF NEW.estado='CONFIRMADA' AND EXISTS (
    SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica foto
    JOIN new_horizons.ocupacion o ON o.ocupacion_id=foto.ocupacion_id
    WHERE foto.ficha_atencion_id=NEW.id_ficha_atencion AND o.es_otro
      AND NULLIF(btrim(foto.ocupacion_otra),'') IS NULL
  ) THEN RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514'; END IF;
  RETURN NULL;
END $$;


--
-- Name: validar_foto_discapacidad(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_foto_discapacidad() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE codigo_tipo text;
BEGIN
  IF TG_OP='UPDATE' AND (NEW.foto_demografica_id,NEW.tipo_discapacidad_id) IS DISTINCT FROM (OLD.foto_demografica_id,OLD.tipo_discapacidad_id) THEN
    RAISE EXCEPTION 'No se puede trasladar la discapacidad entre fotografías o categorías' USING ERRCODE='23514';
  END IF;
  SELECT codigo INTO codigo_tipo FROM new_horizons.tipo_discapacidad WHERE tipo_discapacidad_id=NEW.tipo_discapacidad_id FOR SHARE;
  IF NEW.detalle_otra IS NOT NULL AND codigo_tipo IS DISTINCT FROM 'OTRA' THEN
    RAISE EXCEPTION 'El detalle corresponde a la categoría Otra discapacidad' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_foto_hijo_psicologia(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_foto_hijo_psicologia() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_foto_inicial_completa(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_foto_inicial_completa() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE foto new_horizons.ficha_atencion_foto_demografica%ROWTYPE; estado_ficha text; tipo_ficha text;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF NEW.estado<>'CONFIRMADA' OR (TG_OP='UPDATE' AND OLD.estado='CONFIRMADA') THEN RETURN NULL; END IF;
    SELECT * INTO foto FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=NEW.id_ficha_atencion;
    IF NOT FOUND OR NOT new_horizons.foto_demografica_completa(foto) THEN
      RAISE EXCEPTION 'La ficha requiere fotografía demográfica completa al confirmar' USING ERRCODE='23514';
    END IF;
  ELSE
    IF TG_OP<>'UPDATE' OR NOT new_horizons.foto_demografica_completa(OLD) THEN RETURN NULL; END IF;
    SELECT estado,tipo INTO estado_ficha,tipo_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
    SELECT * INTO foto FROM new_horizons.ficha_atencion_foto_demografica WHERE id=NEW.id;
    IF estado_ficha='CONFIRMADA' AND NOT new_horizons.foto_demografica_completa(foto) THEN
      RAISE EXCEPTION 'Una fotografía completa de ficha confirmada no puede quedar incompleta' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NULL;
END $$;


--
-- Name: validar_foto_ocupacion_otra(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_foto_ocupacion_otra() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE estado_ficha text;
BEGIN
  SELECT estado INTO estado_ficha FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=NEW.ficha_atencion_id;
  IF estado_ficha='CONFIRMADA' AND EXISTS
    (SELECT 1 FROM new_horizons.ocupacion WHERE ocupacion_id=NEW.ocupacion_id AND es_otro)
    AND NULLIF(btrim(NEW.ocupacion_otra),'') IS NULL THEN
    RAISE EXCEPTION 'La ocupación Otra requiere descripción' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_genero_nino_nuevo(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_genero_nino_nuevo() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_geografia_ficha_confirmada(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_geografia_ficha_confirmada() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE ubicacion record;
BEGIN
  IF NEW.estado<>'CONFIRMADA' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' THEN RETURN NEW; END IF;
  SELECT origen.municipio_id AS municipio_origen_id,d.nombre AS departamento_origen,p.nombre AS pais_origen,
         residencia.municipio_id AS municipio_residencia_id,pr.nombre AS pais_residencia INTO ubicacion
  FROM new_horizons.expediente e JOIN new_horizons.beneficiaria b ON b.id_beneficiaria=e.beneficiaria_id
  LEFT JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(b.pais_origen_id,b.departamento_origen_id,b.municipio_origen_id) origen
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(r.pais_residencia_id,r.departamento_residencia_id,r.municipio_residencia_id) residencia
  LEFT JOIN new_horizons.departamento d ON d.departamento_id=origen.departamento_id
  LEFT JOIN new_horizons.pais p ON p.pais_id=origen.pais_id
  LEFT JOIN new_horizons.pais pr ON pr.pais_id=residencia.pais_id
  WHERE e.id_expediente=NEW.expediente_id;
  IF lower(btrim(ubicacion.pais_origen))='guatemala' AND lower(btrim(ubicacion.departamento_origen))='quetzaltenango'
      AND ubicacion.municipio_origen_id IS NULL THEN
    RAISE EXCEPTION 'El origen en Quetzaltenango requiere municipio al confirmar' USING ERRCODE='23514';
  END IF;
  IF lower(btrim(ubicacion.pais_residencia))='guatemala' AND ubicacion.municipio_residencia_id IS NULL THEN
    RAISE EXCEPTION 'La residencia en Guatemala requiere municipio al confirmar' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_geografia_foto_confirmada(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_geografia_foto_confirmada() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE ficha bigint; ubicacion record;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF NEW.estado<>'CONFIRMADA' OR (TG_OP='UPDATE' AND OLD.estado='CONFIRMADA') THEN RETURN NULL; END IF;
    ficha:=NEW.id_ficha_atencion;
  ELSE
    IF TG_OP='UPDATE' AND (NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id,
        NEW.pais_residencia_id,NEW.departamento_residencia_id,NEW.municipio_residencia_id)
      IS NOT DISTINCT FROM (OLD.pais_origen_id,OLD.departamento_origen_id,OLD.municipio_origen_id,
        OLD.pais_residencia_id,OLD.departamento_residencia_id,OLD.municipio_residencia_id) THEN RETURN NULL; END IF;
    ficha:=NEW.ficha_atencion_id;
  END IF;
  SELECT foto.municipio_origen_id,foto.municipio_residencia_id,d.nombre departamento_origen,
    p.nombre pais_origen,pr.nombre pais_residencia INTO ubicacion
  FROM new_horizons.ficha_atencion_foto_demografica foto
  JOIN new_horizons.ficha_atencion f ON f.id_ficha_atencion=foto.ficha_atencion_id AND f.estado='CONFIRMADA'
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_origen_id,foto.departamento_origen_id,foto.municipio_origen_id) origen
  CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(foto.pais_residencia_id,foto.departamento_residencia_id,foto.municipio_residencia_id) residencia
  LEFT JOIN new_horizons.departamento d ON d.departamento_id=origen.departamento_id
  LEFT JOIN new_horizons.pais p ON p.pais_id=origen.pais_id
  LEFT JOIN new_horizons.pais pr ON pr.pais_id=residencia.pais_id
  WHERE foto.ficha_atencion_id=ficha;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF lower(btrim(ubicacion.pais_origen))='guatemala' AND lower(btrim(ubicacion.departamento_origen))='quetzaltenango'
     AND ubicacion.municipio_origen_id IS NULL THEN
    RAISE EXCEPTION 'El origen de la fotografía en Quetzaltenango requiere municipio' USING ERRCODE='23514';
  END IF;
  IF lower(btrim(ubicacion.pais_residencia))='guatemala' AND ubicacion.municipio_residencia_id IS NULL THEN
    RAISE EXCEPTION 'La residencia de la fotografía en Guatemala requiere municipio' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;


--
-- Name: validar_identidad_responsable_guarderia(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_identidad_responsable_guarderia() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_municipio_origen(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_municipio_origen() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE geo record;
BEGIN
  -- Un municipio histórico no se reclasifica durante la normalización mecánica.
  IF TG_OP='UPDATE' AND NEW.municipio_origen_id IS NOT DISTINCT FROM OLD.municipio_origen_id THEN RETURN NEW; END IF;
  IF NEW.municipio_origen_id IS NOT NULL THEN
    SELECT * INTO geo FROM new_horizons.resolver_jerarquia_geografica(NEW.pais_origen_id,NEW.departamento_origen_id,NEW.municipio_origen_id);
    IF NOT EXISTS (SELECT 1 FROM new_horizons.departamento d JOIN new_horizons.pais p ON p.pais_id=d.pais_id
      WHERE d.departamento_id=geo.departamento_id AND lower(btrim(d.nombre))='quetzaltenango' AND lower(btrim(p.nombre))='guatemala') THEN
      RAISE EXCEPTION 'El municipio de origen sólo se registra para Quetzaltenango' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;


--
-- Name: validar_nombre_acompanante_borrador(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_nombre_acompanante_borrador() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: validar_referencias_externas_ficha(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_referencias_externas_ficha() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE ficha bigint; estado_actual text; ninguna boolean; cantidad bigint;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF TG_OP='UPDATE' AND OLD.estado='CONFIRMADA' AND OLD.sin_referencia_externa IS NOT DISTINCT FROM NEW.sin_referencia_externa THEN RETURN NULL; END IF;
    ficha:=NEW.id_ficha_atencion;
  ELSE
    ficha:=NEW.ficha_atencion_id;
  END IF;
  SELECT estado,sin_referencia_externa INTO estado_actual,ninguna
    FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=ficha;
  IF estado_actual<>'CONFIRMADA' THEN RETURN NULL; END IF;
  SELECT count(*) INTO cantidad FROM new_horizons.ficha_referencia_recomendada
    WHERE ficha_atencion_id=ficha AND tipo='EXTERNA' AND activo;
  IF (cantidad>0 AND ninguna IS DISTINCT FROM false) OR (cantidad=0 AND ninguna IS FALSE) THEN
    RAISE EXCEPTION 'Las referencias externas deben coincidir con la respuesta indicada' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;


--
-- Name: validar_tipo_detalle_area(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.validar_tipo_detalle_area() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: verificar_permiso_modificacion_ficha(text, bigint); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.verificar_permiso_modificacion_ficha(p_tipo text, p_id bigint) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE actor bigint; estado text; confirmada_antes boolean; creada_en_esta_transaccion boolean; autorizacion bigint;
BEGIN
  IF p_id IS NULL THEN RETURN; END IF;
  actor:=nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  IF p_tipo='ATENCION' THEN
    SELECT f.estado,(f.confirmacion_transaccion IS NOT NULL),(f.confirmacion_transaccion=pg_current_xact_id()) INTO estado,confirmada_antes,creada_en_esta_transaccion
      FROM new_horizons.ficha_atencion f WHERE f.id_ficha_atencion=p_id FOR SHARE;
  ELSE
    SELECT f.estado_codigo,(f.confirmacion_transaccion IS NOT NULL),(f.confirmacion_transaccion=pg_current_xact_id()) INTO estado,confirmada_antes,creada_en_esta_transaccion
      FROM new_horizons.formulario_area f WHERE f.id=p_id FOR SHARE;
  END IF;
  IF NOT FOUND OR (estado NOT IN ('CONFIRMADA','CONFIRMADO') AND NOT confirmada_antes)
     OR coalesce(creada_en_esta_transaccion,false) THEN RETURN; END IF;
  IF actor IS NULL THEN RAISE EXCEPTION 'La modificación requiere actor autenticado' USING ERRCODE='42501'; END IF;
  SELECT a.id_autorizacion INTO autorizacion FROM new_horizons.autorizacion_modificacion_ficha a
    JOIN new_horizons.usuario u ON u.id_usuario=a.solicitante_usuario_id AND u.activo
    WHERE a.solicitante_usuario_id=actor AND a.estado='APROBADA' AND a.vence_en>clock_timestamp()
      AND ((p_tipo='ATENCION' AND a.ficha_atencion_id=p_id) OR (p_tipo='AREA' AND a.formulario_area_id=p_id))
    ORDER BY a.vence_en DESC,a.id_autorizacion DESC LIMIT 1 FOR SHARE OF a;
  IF autorizacion IS NULL THEN RAISE EXCEPTION 'La ficha confirmada requiere autorización vigente de coordinación' USING ERRCODE='42501'; END IF;
END $$;


--
-- Name: vincular_responsables_identidad(); Type: FUNCTION; Schema: new_horizons; Owner: -
--

CREATE FUNCTION new_horizons.vincular_responsables_identidad() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: acompanante_ficha_inicial; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.acompanante_ficha_inicial (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    persona_relacionada_id bigint,
    nombre text,
    dpi text,
    parentesco_codigo character varying(20),
    otro_parentesco text,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT acompanante_ficha_inicial_dpi_check CHECK (((dpi IS NULL) OR (length(btrim(dpi)) > 0))),
    CONSTRAINT acompanante_ficha_inicial_nombre_check CHECK (((nombre IS NULL) OR (length(btrim(nombre)) > 0))),
    CONSTRAINT acompanante_ficha_inicial_otro_parentesco_check CHECK (((otro_parentesco IS NULL) OR (length(btrim(otro_parentesco)) > 0))),
    CONSTRAINT acompanante_ficha_inicial_version_check CHECK ((version > 0))
);


--
-- Name: acompanante_ficha_inicial_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.acompanante_ficha_inicial ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.acompanante_ficha_inicial_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: activos_albergue; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.activos_albergue (
    activo_albergue_id bigint NOT NULL,
    fecha_ingreso date NOT NULL,
    fecha_egreso date,
    beneficiaria_id bigint NOT NULL,
    CONSTRAINT activos_albergue_check CHECK (((fecha_egreso IS NULL) OR (fecha_egreso >= fecha_ingreso)))
);


--
-- Name: TABLE activos_albergue; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.activos_albergue IS 'Registro de una estancia de beneficiaria en el albergue; permite historial.';


--
-- Name: COLUMN activos_albergue.fecha_ingreso; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.activos_albergue.fecha_ingreso IS 'Fecha de inicio de la estancia, obligatoria.';


--
-- Name: COLUMN activos_albergue.fecha_egreso; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.activos_albergue.fecha_egreso IS 'Fecha de fin de estancia, opcional; no puede anteceder al ingreso.';


--
-- Name: activos_albergue_activo_albergue_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.activos_albergue ALTER COLUMN activo_albergue_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.activos_albergue_activo_albergue_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: agresor; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.agresor (
    agresor_id bigint NOT NULL,
    ocupacion character varying(50),
    lugar_trabajo character varying(50),
    ingreso_mensual numeric(12,2),
    edad smallint,
    sexo_declarado character varying(1),
    conocimiento_violencia_sexual character varying(15),
    persona_id bigint NOT NULL,
    horario_inicio time without time zone,
    horario_fin time without time zone,
    CONSTRAINT agresor_edad_check CHECK (((edad >= 0) AND (edad <= 130))),
    CONSTRAINT agresor_ingreso_mensual_check CHECK ((ingreso_mensual >= (0)::numeric)),
    CONSTRAINT ck_agresor_conocimiento_violencia_sexual CHECK (((conocimiento_violencia_sexual IS NULL) OR ((conocimiento_violencia_sexual)::text = ANY ((ARRAY['CONOCIDA'::character varying, 'DESCONOCIDA'::character varying])::text[])))),
    CONSTRAINT ck_agresor_sexo_declarado CHECK (((sexo_declarado IS NULL) OR ((sexo_declarado)::text = ANY ((ARRAY['F'::character varying, 'M'::character varying, 'O'::character varying])::text[]))))
);


--
-- Name: TABLE agresor; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.agresor IS 'Datos reportados del agresor; admite datos parciales salvo el nombre.';


--
-- Name: COLUMN agresor.ocupacion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.agresor.ocupacion IS 'Descripción libre de la ocupación del agresor, conservada del diagrama.';


--
-- Name: COLUMN agresor.ingreso_mensual; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.agresor.ingreso_mensual IS 'Monto mensual no negativo, con dos decimales; moneda pendiente de definición.';


--
-- Name: COLUMN agresor.edad; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.agresor.edad IS 'Edad reportada al registrar al agresor, en años; rango 0–130; NULL si se desconoce.';


--
-- Name: agresor_agresor_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.agresor ALTER COLUMN agresor_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.agresor_agresor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: agresores_ficha_atencion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.agresores_ficha_atencion (
    id_agresor bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    relacion_agresor_id bigint,
    detalle_otra_relacion character varying(500),
    activo boolean DEFAULT true NOT NULL,
    nombre_atencion text,
    tipo_documento_atencion character varying(20),
    documento_atencion text,
    otro_tipo_documento_atencion character varying(100),
    edad_atencion smallint,
    ocupacion_atencion character varying(50),
    lugar_trabajo_atencion character varying(50),
    ingreso_mensual_atencion numeric(12,2),
    conocimiento_violencia_sexual_atencion character varying(15),
    horario_inicio_atencion time without time zone,
    horario_fin_atencion time without time zone,
    telefono_atencion text,
    direccion_atencion text,
    CONSTRAINT agresores_ficha_atencion_conocimiento_violencia_sexual_at_check CHECK (((conocimiento_violencia_sexual_atencion)::text = ANY ((ARRAY['CONOCIDA'::character varying, 'DESCONOCIDA'::character varying])::text[]))),
    CONSTRAINT agresores_ficha_atencion_documento_atencion_check CHECK (((documento_atencion IS NULL) OR (length(btrim(documento_atencion)) > 0))),
    CONSTRAINT agresores_ficha_atencion_edad_atencion_check CHECK (((edad_atencion >= 0) AND (edad_atencion <= 130))),
    CONSTRAINT agresores_ficha_atencion_ingreso_mensual_atencion_check CHECK ((ingreso_mensual_atencion >= (0)::numeric)),
    CONSTRAINT agresores_ficha_atencion_nombre_atencion_check CHECK (((nombre_atencion IS NULL) OR (length(btrim(nombre_atencion)) > 0))),
    CONSTRAINT agresores_ficha_atencion_tipo_documento_atencion_check CHECK (((tipo_documento_atencion IS NULL) OR ((tipo_documento_atencion)::text = ANY ((ARRAY['DPI_CUI'::character varying, 'PASAPORTE'::character varying, 'OTRO'::character varying])::text[]))))
);


--
-- Name: TABLE agresores_ficha_atencion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.agresores_ficha_atencion IS 'Relación por atención y fotografía de los datos declarados de la persona agresora.';


--
-- Name: apoyo_previo_ficha; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.apoyo_previo_ficha (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    lugar text,
    tipo_apoyo text,
    fecha_inicio date,
    fecha_fin date,
    trae_denuncia boolean,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT apoyo_previo_ficha_version_check CHECK ((version > 0)),
    CONSTRAINT ck_fechas_apoyo_previo CHECK (((fecha_fin IS NULL) OR (fecha_inicio IS NULL) OR (fecha_fin >= fecha_inicio)))
);


--
-- Name: apoyo_previo_ficha_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.apoyo_previo_ficha ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.apoyo_previo_ficha_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: area; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.area (
    id_area bigint NOT NULL,
    nombre_area character varying(60),
    descripcion character varying(100)
);


--
-- Name: TABLE area; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.area IS 'Catálogo de áreas de atención o trabajo de la organización.';


--
-- Name: area_id_area_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.area ALTER COLUMN id_area ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.area_id_area_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: area_residencial_categoria; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.area_residencial_categoria (
    id bigint NOT NULL,
    categoria_codigo character varying(30) NOT NULL,
    detalle text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    residencia_id bigint NOT NULL,
    CONSTRAINT area_residencial_categoria_version_check CHECK ((version > 0))
);


--
-- Name: TABLE area_residencial_categoria; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.area_residencial_categoria IS 'Categorías independientes por residencia; admite una fila por categoría y residencia.';


--
-- Name: area_residencial_categoria_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.area_residencial_categoria ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.area_residencial_categoria_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: asignacion_expediente; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.asignacion_expediente (
    id_asignacion bigint NOT NULL,
    empleado_id bigint NOT NULL,
    expediente_id bigint NOT NULL,
    area_id bigint NOT NULL,
    fecha_inicio timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    fecha_fin timestamp with time zone,
    asignado_por bigint NOT NULL,
    CONSTRAINT chk_asignacion_fechas CHECK (((fecha_fin IS NULL) OR (fecha_fin > fecha_inicio)))
);


--
-- Name: asignacion_expediente_id_asignacion_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.asignacion_expediente ALTER COLUMN id_asignacion ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.asignacion_expediente_id_asignacion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: autorizacion_modificacion_ficha; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.autorizacion_modificacion_ficha (
    id_autorizacion bigint NOT NULL,
    ficha_atencion_id bigint,
    version_ficha integer NOT NULL,
    solicitante_usuario_id bigint NOT NULL,
    area_id bigint NOT NULL,
    motivo_solicitud text NOT NULL,
    estado character varying(20) DEFAULT 'PENDIENTE'::character varying NOT NULL,
    solicitado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    resuelto_por_usuario_id bigint,
    resuelto_en timestamp with time zone,
    motivo_resolucion text,
    formulario_area_id bigint,
    vence_en timestamp with time zone,
    revocado_en timestamp with time zone,
    revocado_por_usuario_id bigint,
    CONSTRAINT ck_autorizacion_estado CHECK (((estado)::text = ANY ((ARRAY['PENDIENTE'::character varying, 'APROBADA'::character varying, 'RECHAZADA'::character varying, 'REVOCADA'::character varying])::text[]))),
    CONSTRAINT ck_autorizacion_motivo CHECK ((length(btrim(motivo_solicitud)) > 0)),
    CONSTRAINT ck_autorizacion_objetivo CHECK ((num_nonnulls(ficha_atencion_id, formulario_area_id) = 1)),
    CONSTRAINT ck_autorizacion_resolucion CHECK (((((estado)::text = 'PENDIENTE'::text) AND (resuelto_por_usuario_id IS NULL) AND (resuelto_en IS NULL) AND (motivo_resolucion IS NULL) AND (vence_en IS NULL) AND (revocado_en IS NULL) AND (revocado_por_usuario_id IS NULL)) OR (((estado)::text = 'RECHAZADA'::text) AND (resuelto_por_usuario_id IS NOT NULL) AND (resuelto_en IS NOT NULL) AND (motivo_resolucion IS NOT NULL) AND (length(btrim(motivo_resolucion)) > 0) AND (vence_en IS NULL) AND (revocado_en IS NULL) AND (revocado_por_usuario_id IS NULL)) OR (((estado)::text = 'APROBADA'::text) AND (resuelto_por_usuario_id IS NOT NULL) AND (resuelto_en IS NOT NULL) AND (motivo_resolucion IS NOT NULL) AND (length(btrim(motivo_resolucion)) > 0) AND (vence_en IS NOT NULL) AND (revocado_en IS NULL) AND (revocado_por_usuario_id IS NULL)) OR (((estado)::text = 'REVOCADA'::text) AND (resuelto_por_usuario_id IS NOT NULL) AND (resuelto_en IS NOT NULL) AND (motivo_resolucion IS NOT NULL) AND (length(btrim(motivo_resolucion)) > 0) AND (vence_en IS NOT NULL) AND (revocado_en IS NOT NULL) AND (revocado_por_usuario_id IS NOT NULL)))),
    CONSTRAINT ck_autorizacion_version CHECK ((version_ficha > 0))
);


--
-- Name: autorizacion_modificacion_ficha_id_autorizacion_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.autorizacion_modificacion_ficha ALTER COLUMN id_autorizacion ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.autorizacion_modificacion_ficha_id_autorizacion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: beneficiaria; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.beneficiaria (
    id_beneficiaria bigint NOT NULL,
    nombre character varying(60) NOT NULL,
    fecha_nac date,
    alfabetismo boolean,
    enfermedad_permanente boolean,
    nombre_enfermedad character varying(50),
    tipo_tratamiento character varying(100),
    otros_padecimientos character varying(100),
    lugar_ocupacion_id bigint,
    estado_civil_id bigint,
    ocupacion_id bigint,
    nivel_estudio_id bigint,
    residencia_id bigint,
    pais_origen_id bigint,
    departamento_origen_id bigint,
    municipio_origen_id bigint,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    etnia_id bigint,
    sexo_declarado character varying(1),
    nacionalidad_declarada character varying(100),
    nacionalidad_pais_id bigint,
    estudia_actualmente boolean,
    CONSTRAINT ck_ben_origen_un_nivel CHECK ((num_nonnulls(pais_origen_id, departamento_origen_id, municipio_origen_id) <= 1)),
    CONSTRAINT ck_beneficiaria_sexo_declarado CHECK (((sexo_declarado IS NULL) OR ((sexo_declarado)::text = ANY ((ARRAY['F'::character varying, 'M'::character varying, 'O'::character varying])::text[])))),
    CONSTRAINT ck_beneficiaria_version_positiva CHECK ((version > 0))
);


--
-- Name: TABLE beneficiaria; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.beneficiaria IS 'Datos personales, salud, ocupación, escolaridad y origen de la beneficiaria.';


--
-- Name: COLUMN beneficiaria.fecha_nac; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.beneficiaria.fecha_nac IS 'Fecha de nacimiento; no se calcula ni almacena edad automáticamente.';


--
-- Name: COLUMN beneficiaria.alfabetismo; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.beneficiaria.alfabetismo IS 'Indicador de alfabetismo; NULL representa dato desconocido.';


--
-- Name: COLUMN beneficiaria.enfermedad_permanente; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.beneficiaria.enfermedad_permanente IS 'Indicador reportado de enfermedad permanente; NULL representa dato desconocido.';


--
-- Name: COLUMN beneficiaria.estudia_actualmente; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.beneficiaria.estudia_actualmente IS 'Indica si la mujer estudia actualmente; NULL significa sin dato.';


--
-- Name: beneficiaria_discapacidad; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.beneficiaria_discapacidad (
    id bigint NOT NULL,
    beneficiaria_id bigint NOT NULL,
    tipo_discapacidad_id bigint NOT NULL,
    detalle_otra character varying(500),
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT beneficiaria_discapacidad_version_check CHECK ((version > 0)),
    CONSTRAINT ck_beneficiaria_discapacidad_otra CHECK (((detalle_otra IS NULL) OR (length(btrim((detalle_otra)::text)) > 0)))
);


--
-- Name: beneficiaria_discapacidad_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.beneficiaria_discapacidad ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.beneficiaria_discapacidad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: beneficiaria_id_beneficiaria_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.beneficiaria ALTER COLUMN id_beneficiaria ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.beneficiaria_id_beneficiaria_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: clasificacion_ocupacion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.clasificacion_ocupacion (
    id bigint NOT NULL,
    ocupacion_original_id bigint NOT NULL,
    ocupacion_canonica_id bigint,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    motivo_cambio text,
    CONSTRAINT clasificacion_ocupacion_check CHECK (((ocupacion_canonica_id IS NULL) OR (ocupacion_original_id <> ocupacion_canonica_id))),
    CONSTRAINT clasificacion_ocupacion_version_check CHECK ((version > 0))
);


--
-- Name: clasificacion_ocupacion_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.clasificacion_ocupacion ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.clasificacion_ocupacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: consulta_medica; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.consulta_medica (
    formulario_id bigint NOT NULL,
    nombre_responsable_declarado text,
    motivo_consulta text,
    historia_enfermedad_actual text,
    esquema_vacunacion text,
    condiciones_nacer text,
    antecedentes_patologicos text,
    antecedentes_importancia text,
    antecedentes_ginecologicos text,
    examen_fisico_general text,
    cabeza text,
    torax text,
    abdomen text,
    genitales text,
    ginecologico text,
    extremidades text,
    impresion_clinica text,
    tratamiento text,
    laboratorios_examenes text,
    referencia text,
    proxima_cita_indicaciones text,
    frecuencia_cardiaca_lpm numeric(6,2),
    frecuencia_respiratoria_rpm numeric(6,2),
    temperatura_c numeric(5,2),
    talla_cm numeric(7,2),
    peso_kg numeric(7,3),
    presion_sistolica_mmhg numeric(6,2),
    presion_diastolica_mmhg numeric(6,2),
    proxima_cita timestamp with time zone,
    CONSTRAINT consulta_medica_frecuencia_cardiaca_lpm_check CHECK ((frecuencia_cardiaca_lpm > (0)::numeric)),
    CONSTRAINT consulta_medica_frecuencia_respiratoria_rpm_check CHECK ((frecuencia_respiratoria_rpm > (0)::numeric)),
    CONSTRAINT consulta_medica_peso_kg_check CHECK ((peso_kg > (0)::numeric)),
    CONSTRAINT consulta_medica_presion_diastolica_mmhg_check CHECK ((presion_diastolica_mmhg > (0)::numeric)),
    CONSTRAINT consulta_medica_presion_sistolica_mmhg_check CHECK ((presion_sistolica_mmhg > (0)::numeric)),
    CONSTRAINT consulta_medica_talla_cm_check CHECK ((talla_cm > (0)::numeric))
);


--
-- Name: coordinacion_usuario; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.coordinacion_usuario (
    id_coordinacion bigint NOT NULL,
    usuario_id bigint NOT NULL,
    area_id bigint NOT NULL,
    asignado_por bigint NOT NULL,
    asignado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    revocado_en timestamp with time zone,
    CONSTRAINT ck_coordinacion_fechas CHECK (((revocado_en IS NULL) OR (revocado_en >= asignado_en)))
);


--
-- Name: coordinacion_usuario_id_coordinacion_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.coordinacion_usuario ALTER COLUMN id_coordinacion ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.coordinacion_usuario_id_coordinacion_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: departamento; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.departamento (
    departamento_id bigint NOT NULL,
    nombre character varying(100),
    pais_id bigint NOT NULL
);


--
-- Name: TABLE departamento; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.departamento IS 'División territorial perteneciente a un país.';


--
-- Name: departamento_departamento_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.departamento ALTER COLUMN departamento_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.departamento_departamento_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: derivacion_area; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.derivacion_area (
    id bigint NOT NULL,
    tipo_destino character varying(10) NOT NULL,
    referencia_interna_id bigint,
    referencia_externa_id bigint,
    motivo text NOT NULL,
    fecha_derivacion timestamp with time zone NOT NULL,
    registrado_por bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    motivo_cambio text,
    expediente_id bigint NOT NULL,
    area_id bigint NOT NULL,
    CONSTRAINT ck_derivacion_area_destino CHECK (((((tipo_destino)::text = 'INTERNA'::text) AND (referencia_interna_id IS NOT NULL) AND (referencia_externa_id IS NULL)) OR (((tipo_destino)::text = 'EXTERNA'::text) AND (referencia_interna_id IS NULL) AND (referencia_externa_id IS NOT NULL)))),
    CONSTRAINT derivacion_area_motivo_check CHECK ((length(btrim(motivo)) > 0)),
    CONSTRAINT derivacion_area_tipo_destino_check CHECK (((tipo_destino)::text = ANY ((ARRAY['INTERNA'::character varying, 'EXTERNA'::character varying])::text[]))),
    CONSTRAINT derivacion_area_version_check CHECK ((version > 0))
);


--
-- Name: derivacion_area_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.derivacion_area ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.derivacion_area_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: documento_area; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.documento_area (
    id bigint NOT NULL,
    categoria text NOT NULL,
    objeto_privado text NOT NULL,
    mime text NOT NULL,
    tamano_bytes bigint NOT NULL,
    sha256 text NOT NULL,
    version_documento integer NOT NULL,
    documento_anterior_id bigint,
    cargado_por bigint NOT NULL,
    cargado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    anulado_en timestamp with time zone,
    anulado_por bigint,
    motivo_anulacion text,
    fecha_documento date,
    descripcion text,
    nombre_documento text,
    version_registro integer DEFAULT 1 NOT NULL,
    expediente_id bigint NOT NULL,
    area_id bigint NOT NULL,
    CONSTRAINT ck_documento_limite_local CHECK ((tamano_bytes <= 20971520)),
    CONSTRAINT ck_documento_pdf_local CHECK ((mime = 'application/pdf'::text)),
    CONSTRAINT documento_area_check CHECK ((((anulado_en IS NULL) AND (anulado_por IS NULL) AND (motivo_anulacion IS NULL)) OR ((anulado_en IS NOT NULL) AND (anulado_por IS NOT NULL) AND (length(btrim(motivo_anulacion)) > 0)))),
    CONSTRAINT documento_area_nombre_documento_check CHECK (((nombre_documento IS NULL) OR (length(btrim(nombre_documento)) > 0))),
    CONSTRAINT documento_area_sha256_check CHECK ((sha256 ~ '^[0-9a-f]{64}$'::text)),
    CONSTRAINT documento_area_tamano_bytes_check CHECK ((tamano_bytes > 0)),
    CONSTRAINT documento_area_version_documento_check CHECK ((version_documento > 0)),
    CONSTRAINT documento_area_version_registro_check CHECK ((version_registro > 0))
);


--
-- Name: documento_area_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.documento_area ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.documento_area_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: documento_identificacion_beneficiaria; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.documento_identificacion_beneficiaria (
    id bigint NOT NULL,
    beneficiaria_id bigint NOT NULL,
    tipo_documento character varying(20) NOT NULL,
    numero text NOT NULL,
    otro_tipo_documento text,
    pais_emisor_id bigint,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT documento_identificacion_beneficiaria_numero_check CHECK ((length(btrim(numero)) > 0)),
    CONSTRAINT documento_identificacion_beneficiaria_tipo_documento_check CHECK (((tipo_documento)::text = ANY ((ARRAY['DPI_CUI'::character varying, 'PASAPORTE'::character varying, 'OTRO'::character varying])::text[]))),
    CONSTRAINT documento_identificacion_beneficiaria_version_check CHECK ((version > 0))
);


--
-- Name: documento_identificacion_beneficiaria_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.documento_identificacion_beneficiaria ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.documento_identificacion_beneficiaria_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: duracion_agresion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.duracion_agresion (
    duracion_agresion_id bigint NOT NULL,
    nombre character varying(40),
    descripcion character varying(80),
    codigo character varying(30) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT ck_duracion_agresion_orden CHECK ((orden > 0))
);


--
-- Name: TABLE duracion_agresion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.duracion_agresion IS 'Catálogo de duraciones o períodos reportados de agresión.';


--
-- Name: duracion_agresion_duracion_agresion_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.duracion_agresion ALTER COLUMN duracion_agresion_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.duracion_agresion_duracion_agresion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: empleado; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.empleado (
    id_empleado bigint NOT NULL,
    nombre character varying(60) NOT NULL,
    cui character varying(20),
    supervisor bigint,
    rol_id bigint,
    CONSTRAINT empleado_check CHECK (((supervisor IS NULL) OR (supervisor <> id_empleado)))
);


--
-- Name: TABLE empleado; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.empleado IS 'Personal de la organización, rol y supervisor opcional.';


--
-- Name: COLUMN empleado.cui; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.empleado.cui IS 'Identificador personal como texto; conserva ceros iniciales. Sin unicidad ni formato nacional impuesto.';


--
-- Name: empleado_id_empleado_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.empleado ALTER COLUMN id_empleado ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.empleado_id_empleado_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: entrada_evolutiva; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.entrada_evolutiva (
    id bigint NOT NULL,
    accion text NOT NULL,
    contenido text NOT NULL,
    plan_seguimiento text,
    resultado text,
    fecha_atencion timestamp with time zone NOT NULL,
    registrado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    profesional_id bigint NOT NULL,
    capturado_por bigint NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    motivo_cambio text,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    origen_sistema text,
    origen_id text,
    tipo_accion_evolutiva_id bigint NOT NULL,
    expediente_id bigint NOT NULL,
    area_id bigint NOT NULL,
    nino_id bigint,
    CONSTRAINT entrada_evolutiva_accion_check CHECK ((length(btrim(accion)) > 0)),
    CONSTRAINT entrada_evolutiva_check CHECK (((origen_sistema IS NULL) = (origen_id IS NULL))),
    CONSTRAINT entrada_evolutiva_contenido_check CHECK ((length(btrim(contenido)) > 0)),
    CONSTRAINT entrada_evolutiva_version_check CHECK ((version > 0))
);


--
-- Name: entrada_evolutiva_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.entrada_evolutiva ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.entrada_evolutiva_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: estado_civil; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.estado_civil (
    estado_civil_id bigint NOT NULL,
    nombre character varying(40)
);


--
-- Name: TABLE estado_civil; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.estado_civil IS 'Catálogo de estados civiles.';


--
-- Name: estado_civil_estado_civil_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.estado_civil ALTER COLUMN estado_civil_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.estado_civil_estado_civil_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: estado_formulario; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.estado_formulario (
    codigo text NOT NULL,
    descripcion text NOT NULL
);


--
-- Name: estado_migratorio; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.estado_migratorio (
    estado_migratorio_id bigint NOT NULL,
    codigo character varying(50) NOT NULL,
    nombre character varying(150) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT estado_migratorio_orden_check CHECK ((orden > 0))
);


--
-- Name: estado_migratorio_estado_migratorio_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.estado_migratorio ALTER COLUMN estado_migratorio_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.estado_migratorio_estado_migratorio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: estancia_nino; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.estancia_nino (
    id bigint NOT NULL,
    activo_albergue_id bigint NOT NULL,
    nino_id bigint NOT NULL,
    fecha_ingreso timestamp with time zone NOT NULL,
    fecha_egreso timestamp with time zone,
    registrado_por bigint NOT NULL,
    CONSTRAINT estancia_nino_check CHECK (((fecha_egreso IS NULL) OR (fecha_egreso >= fecha_ingreso)))
);


--
-- Name: estancia_nino_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.estancia_nino ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.estancia_nino_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: etnia; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.etnia (
    etnia_id bigint NOT NULL,
    nombre character varying(40),
    es_otro boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE etnia; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.etnia IS 'Catálogo de pertenencias étnicas.';


--
-- Name: etnia_etnia_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.etnia ALTER COLUMN etnia_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.etnia_etnia_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: evento_albergue; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.evento_albergue (
    id bigint NOT NULL,
    estancia_id bigint NOT NULL,
    tipo text NOT NULL,
    fecha timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    registrado_por bigint NOT NULL,
    motivo text NOT NULL,
    movimiento_id bigint,
    nino_id bigint,
    CONSTRAINT evento_albergue_motivo_check CHECK ((length(btrim(motivo)) > 0)),
    CONSTRAINT evento_albergue_tipo_check CHECK ((tipo = ANY (ARRAY['INGRESO'::text, 'SALIDA_TEMPORAL'::text, 'RETORNO'::text, 'EGRESO'::text, 'NACIMIENTO'::text])))
);


--
-- Name: evento_albergue_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.evento_albergue ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.evento_albergue_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: expediente; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.expediente (
    id_expediente bigint NOT NULL,
    beneficiaria_id bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    inactivado_en timestamp with time zone,
    motivo_inactivacion character varying(500),
    CONSTRAINT ck_expediente_inactivacion_coherente CHECK (((activo AND (inactivado_en IS NULL) AND (motivo_inactivacion IS NULL)) OR ((NOT activo) AND (inactivado_en IS NOT NULL) AND (length(btrim((motivo_inactivacion)::text)) > 0)))),
    CONSTRAINT expediente_version_check CHECK ((version > 0))
);


--
-- Name: expediente_id_expediente_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.expediente ALTER COLUMN id_expediente ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.expediente_id_expediente_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_atencion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion (
    id_ficha_atencion bigint NOT NULL,
    correlativo character varying(20),
    lugar character varying(100),
    fecha timestamp with time zone,
    empleado_id bigint,
    duracion_agresion_id bigint,
    expediente_id bigint NOT NULL,
    estado character varying(20) DEFAULT 'BORRADOR'::character varying NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    confirmada_en timestamp with time zone,
    version integer DEFAULT 1 NOT NULL,
    idioma_atencion_id bigint,
    estado_migratorio_id bigint,
    origen_referencia_id bigint,
    en_gestacion boolean,
    en_lactancia boolean,
    sin_referencia_externa boolean,
    detalle_otra_duracion_agresion character varying(500),
    tipo character varying(20) DEFAULT 'INICIAL'::character varying NOT NULL,
    area_registradora_id bigint,
    creado_por_usuario_id bigint,
    consideracion_edad character varying(5),
    confirmacion_transaccion xid8,
    agrede_otros_familiares boolean,
    familiares_agredidos text,
    forma_agresion_familiares text,
    recibio_apoyo_previo boolean,
    CONSTRAINT ck_agresion_familiares_confirmada CHECK ((((estado)::text <> 'CONFIRMADA'::text) OR (agrede_otros_familiares IS DISTINCT FROM true) OR ((NULLIF(btrim(familiares_agredidos), ''::text) IS NOT NULL) AND (NULLIF(btrim(forma_agresion_familiares), ''::text) IS NOT NULL)))),
    CONSTRAINT ck_consideracion_solo_ficha_inicial CHECK ((((tipo)::text = 'INICIAL'::text) OR (consideracion_edad IS NULL))),
    CONSTRAINT ck_ficha_atencion_area_seguimiento CHECK (((((tipo)::text = 'INICIAL'::text) AND (area_registradora_id IS NULL)) OR (((tipo)::text = 'SEGUIMIENTO'::text) AND (area_registradora_id IS NOT NULL)))),
    CONSTRAINT ck_ficha_atencion_tipo CHECK (((tipo)::text = ANY ((ARRAY['INICIAL'::character varying, 'SEGUIMIENTO'::character varying])::text[]))),
    CONSTRAINT ck_ficha_inicial_condicion_materna CHECK ((NOT ((en_gestacion IS TRUE) AND (en_lactancia IS TRUE)))),
    CONSTRAINT ck_ficha_inicial_estado CHECK (((estado)::text = ANY ((ARRAY['BORRADOR'::character varying, 'CONFIRMADA'::character varying, 'DESCARTADA'::character varying])::text[]))),
    CONSTRAINT ck_ficha_inicial_version_positiva CHECK ((version > 0)),
    CONSTRAINT ficha_atencion_consideracion_edad_check CHECK (((consideracion_edad)::text = ANY ((ARRAY['MENOR'::character varying, 'MAYOR'::character varying])::text[])))
);


--
-- Name: TABLE ficha_atencion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.ficha_atencion IS 'Registro de atención inicial y evaluación de la beneficiaria.';


--
-- Name: COLUMN ficha_atencion.correlativo; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.ficha_atencion.correlativo IS 'Código de ficha inicial, único cuando tiene valor; unicidad global asumida.';


--
-- Name: ficha_atencion_foto_demografica_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_atencion_foto_demografica ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_atencion_foto_demografica_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_atencion_motivo_consulta; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_motivo_consulta (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    motivo_consulta_id bigint NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ficha_inicial_motivo_consulta_version_check CHECK ((version > 0))
);


--
-- Name: ficha_atencion_objeto_agresion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_objeto_agresion (
    ficha_atencion_id bigint NOT NULL,
    objeto_agresor_id bigint NOT NULL,
    activo boolean DEFAULT true NOT NULL
);


--
-- Name: ficha_atencion_seccion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_seccion (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    seccion character varying(60) NOT NULL,
    contenido jsonb DEFAULT '{}'::jsonb NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ck_agresion_familiares_fuera_json CHECK ((((seccion)::text <> 'situaciones-riesgo'::text) OR (NOT (contenido ?| ARRAY['agredeOtrosFamiliares'::text, 'familiaresAgredidos'::text, 'formaAgresionFamiliares'::text])))),
    CONSTRAINT ck_agresor_estructurado_fuera_json CHECK ((((seccion)::text <> 'agresores'::text) OR (NOT (contenido ?| ARRAY['nombre'::text, 'edad'::text, 'tipoDocumento'::text, 'cuiPasaporte'::text, 'ocupacion'::text, 'ingresoMensual'::text, 'lugarTrabajo'::text, 'conocimientoViolenciaSexual'::text, 'relacionParentesco'::text])))),
    CONSTRAINT ck_apoyo_previo_fuera_json CHECK ((((seccion)::text <> 'apoyo-recibido'::text) OR (NOT (contenido ?| ARRAY['recibioApoyo'::text, 'lugar'::text, 'tipo'::text, 'fecha'::text, 'traeDenuncia'::text])))),
    CONSTRAINT ck_campos_relacionales_fuera_json CHECK ((NOT new_horizons.seccion_contiene_campos_relacionales((seccion)::text, contenido))),
    CONSTRAINT ck_contacto_agresor_fuera_json CHECK ((((seccion)::text <> 'agresores'::text) OR (NOT (contenido ?| ARRAY['telefono'::text, 'direccion'::text, 'horarioInicio'::text, 'horarioFin'::text])))),
    CONSTRAINT ck_identidad_fuera_json CHECK ((((seccion)::text <> 'identificacion'::text) OR (NOT (contenido ?| ARRAY['nombreCompleto'::text, 'fechaNacimiento'::text, 'cui'::text, 'paisEmisionId'::text, 'paisOrigenId'::text, 'departamentoOrigenId'::text, 'municipioOrigenId'::text, 'lugarNacimiento'::text])))),
    CONSTRAINT ck_identificacion_documentos_fuera_json CHECK ((((seccion)::text <> 'identificacion'::text) OR (NOT (contenido ?| ARRAY['tipoDocumento'::text, 'documentoAlternativo'::text, 'otroTipoDocumento'::text])))),
    CONSTRAINT ck_narrativas_entrevista_canonicas CHECK ((NOT ((((seccion)::text = 'situaciones-riesgo'::text) AND (contenido ? 'tiempoEmbarazo'::text)) OR (((seccion)::text = 'episodio-reciente'::text) AND (contenido ? 'relato'::text)) OR (((seccion)::text = 'evaluacion'::text) AND (contenido ? 'detalle'::text)) OR (((seccion)::text = 'observaciones'::text) AND (contenido ? 'entrevistador'::text))))),
    CONSTRAINT ck_otros_agresion_salud_fuera_json CHECK ((NOT ((((seccion)::text = ANY ((ARRAY['tipos-violencia'::character varying, 'objetos-agresion'::character varying])::text[])) AND (contenido ? 'otra'::text)) OR (((seccion)::text = 'situaciones-riesgo'::text) AND (contenido ? 'otraSituacion'::text)) OR (((seccion)::text = 'salud'::text) AND (contenido ? 'otraDiscapacidad'::text))))),
    CONSTRAINT ck_otros_demograficos_fuera_json CHECK ((((seccion)::text <> 'datos-generales'::text) OR (NOT (contenido ?| ARRAY['otraEtnia'::text, 'otroNivelEscolaridad'::text, 'otraOcupacion'::text])))),
    CONSTRAINT ck_otros_restantes_fuera_json CHECK ((NOT ((((seccion)::text = 'residencia'::text) AND (contenido ? 'otroDetalleResidencial'::text)) OR (((seccion)::text = 'agresores'::text) AND (contenido ? 'otroTipoDocumento'::text)) OR (((seccion)::text = 'situaciones-riesgo'::text) AND (contenido ?| ARRAY['otroPeriodo'::text, 'otroVinculoAgresor'::text]))))),
    CONSTRAINT ck_referencias_fuera_json CHECK ((NOT ((((seccion)::text = 'referencias'::text) AND (contenido ? 'referenciasInternas'::text)) OR (((seccion)::text = 'apoyo-recibido'::text) AND (contenido ? 'externas'::text))))),
    CONSTRAINT ck_secciones_solo_narrativa CHECK (new_horizons.seccion_contiene_solo_narrativa((seccion)::text, contenido)),
    CONSTRAINT ficha_inicial_seccion_contenido_check CHECK ((jsonb_typeof(contenido) = 'object'::text)),
    CONSTRAINT ficha_inicial_seccion_version_check CHECK ((version > 0))
);


--
-- Name: ficha_atencion_sit_riesgo; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_sit_riesgo (
    ficha_atencion_id bigint NOT NULL,
    situacion_riesgo_id bigint NOT NULL,
    activo boolean DEFAULT true NOT NULL
);


--
-- Name: TABLE ficha_atencion_sit_riesgo; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.ficha_atencion_sit_riesgo IS 'Relación muchos a muchos entre fichas y situaciones de riesgo.';


--
-- Name: ficha_atencion_situacion_socioeconomica; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_situacion_socioeconomica (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    situacion_socioeconomica_id bigint NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ficha_inicial_situacion_socioeconomica_version_check CHECK ((version > 0))
);


--
-- Name: ficha_atencion_tipo_violencia; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_atencion_tipo_violencia (
    ficha_atencion_id bigint NOT NULL,
    tipo_violencia_id bigint NOT NULL,
    activo boolean DEFAULT true NOT NULL
);


--
-- Name: TABLE ficha_atencion_tipo_violencia; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.ficha_atencion_tipo_violencia IS 'Relación muchos a muchos entre fichas y tipos de violencia.';


--
-- Name: ficha_guarderia; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_guarderia (
    formulario_id bigint NOT NULL,
    numero_ficha text,
    fecha_ingreso date,
    etnia_id bigint,
    situacion_socioeconomica text,
    condicion_vivienda text,
    lugar_estudio text,
    telefono_escuela text,
    enfermedad_detalle text,
    tratamiento text,
    observaciones text,
    padece_enfermedad boolean,
    escolaridad_id bigint,
    observaciones_familiares text,
    indicaciones_salud text
);


--
-- Name: usuario; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.usuario (
    id_usuario bigint NOT NULL,
    nombre_usuario character varying(60) NOT NULL,
    contrasena_hash text NOT NULL,
    id_empleado bigint NOT NULL,
    token_hash text,
    activo boolean DEFAULT true NOT NULL,
    desactivado_en timestamp with time zone,
    desactivado_por bigint,
    debe_cambiar_contrasena boolean DEFAULT false NOT NULL,
    CONSTRAINT ck_usuario_desactivacion_coherente CHECK (((activo AND (desactivado_en IS NULL) AND (desactivado_por IS NULL)) OR ((NOT activo) AND (desactivado_en IS NOT NULL) AND (desactivado_por IS NOT NULL))))
);


--
-- Name: TABLE usuario; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.usuario IS 'Cuenta de aplicación vinculada a un empleado; almacena hashes generados por la aplicación.';


--
-- Name: COLUMN usuario.nombre_usuario; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.usuario.nombre_usuario IS 'Identificador de acceso único; la comparación distingue mayúsculas y minúsculas.';


--
-- Name: COLUMN usuario.contrasena_hash; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.usuario.contrasena_hash IS 'Hash de contraseña producido por la aplicación; nunca la contraseña en texto plano.';


--
-- Name: COLUMN usuario.token_hash; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.usuario.token_hash IS 'Hash opcional de token producido por la aplicación; su expiración no se modela.';


--
-- Name: COLUMN usuario.debe_cambiar_contrasena; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.usuario.debe_cambiar_contrasena IS 'TRUE cuando el usuario tiene una contraseña temporal y debe establecer una nueva contraseña antes de acceder al sistema.';


--
-- Name: ficha_inicial_entrevistadora; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.ficha_inicial_entrevistadora AS
 SELECT f.id_ficha_atencion AS ficha_atencion_id,
    u.id_usuario AS usuario_id,
    e.nombre AS nombre_entrevistadora
   FROM ((new_horizons.ficha_atencion f
     JOIN new_horizons.usuario u ON ((u.id_usuario = f.creado_por_usuario_id)))
     JOIN new_horizons.empleado e ON ((e.id_empleado = u.id_empleado)))
  WHERE ((f.tipo)::text = 'INICIAL'::text);


--
-- Name: ficha_inicial_id_ficha_inicial_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_atencion ALTER COLUMN id_ficha_atencion ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_inicial_id_ficha_inicial_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_inicial_motivo_consulta_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_atencion_motivo_consulta ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_inicial_motivo_consulta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_inicial_seccion_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_atencion_seccion ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_inicial_seccion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_inicial_situacion_socioeconomica_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_atencion_situacion_socioeconomica ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_inicial_situacion_socioeconomica_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_legal; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_legal (
    formulario_id bigint NOT NULL,
    demandado_agresor_id bigint,
    demandado_nombre_declarado text,
    diagnostico_juridico text,
    plan_tratamiento text,
    referencia text,
    inicio_proceso_descripcion text,
    juzgado text,
    numero_juicio text,
    juez_oficial text,
    diligenciamiento text,
    inicio_proceso_fecha date,
    relacion_partes text,
    normativa_aplicable text,
    objetivo_legal text,
    tipo_juicio text,
    estado_proceso text,
    proxima_actuacion_fecha date,
    actuaciones_realizadas text,
    acuerdos_proximos_pasos text,
    observaciones text
);


--
-- Name: ficha_objeto_otro; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_objeto_otro (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    objeto_agresor_id bigint NOT NULL,
    descripcion text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ficha_objeto_otro_descripcion_check CHECK ((length(btrim(descripcion)) > 0)),
    CONSTRAINT ficha_objeto_otro_version_check CHECK ((version > 0))
);


--
-- Name: ficha_objeto_otro_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_objeto_otro ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_objeto_otro_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_referencia_recomendada; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_referencia_recomendada (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    tipo text NOT NULL,
    referencia_interna_id bigint,
    referencia_externa_id bigint,
    destino_atencion text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ficha_referencia_recomendada_check CHECK ((((tipo = 'INTERNA'::text) AND (referencia_interna_id IS NOT NULL) AND (referencia_externa_id IS NULL)) OR ((tipo = 'EXTERNA'::text) AND (referencia_interna_id IS NULL)))),
    CONSTRAINT ficha_referencia_recomendada_destino_atencion_check CHECK ((length(btrim(destino_atencion)) > 0)),
    CONSTRAINT ficha_referencia_recomendada_tipo_check CHECK ((tipo = ANY (ARRAY['INTERNA'::text, 'EXTERNA'::text]))),
    CONSTRAINT ficha_referencia_recomendada_version_check CHECK ((version > 0))
);


--
-- Name: ficha_referencia_recomendada_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_referencia_recomendada ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_referencia_recomendada_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_riesgo_otro; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_riesgo_otro (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    situacion_riesgo_id bigint NOT NULL,
    descripcion text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ficha_riesgo_otro_descripcion_check CHECK ((length(btrim(descripcion)) > 0)),
    CONSTRAINT ficha_riesgo_otro_version_check CHECK ((version > 0))
);


--
-- Name: ficha_riesgo_otro_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_riesgo_otro ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_riesgo_otro_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ficha_social; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_social (
    formulario_id bigint NOT NULL,
    historia_violencia text,
    diagnostico_social text,
    riesgos_identificados text,
    plan_eliminacion_riesgos text,
    objetivo_general text,
    actividades text,
    evaluacion text,
    tipo_vivienda text,
    composicion_familiar text,
    redes_apoyo text,
    dependencia_economica boolean,
    responsable_plan text,
    fecha_revision date,
    area_coordinacion_id bigint,
    resultados_alcanzados text,
    fecha_cierre date,
    observaciones text
);


--
-- Name: ficha_violencia_otra; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ficha_violencia_otra (
    id bigint NOT NULL,
    ficha_atencion_id bigint NOT NULL,
    tipo_violencia_id bigint NOT NULL,
    descripcion text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ficha_violencia_otra_descripcion_check CHECK ((length(btrim(descripcion)) > 0)),
    CONSTRAINT ficha_violencia_otra_version_check CHECK ((version > 0))
);


--
-- Name: ficha_violencia_otra_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ficha_violencia_otra ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.ficha_violencia_otra_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: formulario_area; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.formulario_area (
    id bigint NOT NULL,
    expediente_id bigint NOT NULL,
    nino_id bigint,
    tipo text NOT NULL,
    estado_codigo text NOT NULL,
    fecha_atencion timestamp with time zone NOT NULL,
    profesional_id bigint NOT NULL,
    capturado_por bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    motivo_cambio text,
    firma_documento_id bigint,
    nombre_atencion text,
    documento_identificacion_atencion text,
    fecha_nacimiento_atencion date,
    tipo_documento_atencion character varying(20),
    otro_tipo_documento_atencion text,
    confirmacion_transaccion xid8,
    CONSTRAINT formulario_area_check CHECK (((tipo <> ALL (ARRAY['PSICOLOGIA_NINEZ'::text, 'MEDICINA_NINEZ'::text, 'GUARDERIA'::text])) OR (nino_id IS NOT NULL))),
    CONSTRAINT formulario_area_check1 CHECK (((tipo <> ALL (ARRAY['PSICOLOGIA_MUJER'::text, 'MEDICINA_MUJER'::text, 'MEDICINA_ADOLESCENTE'::text, 'SOCIAL'::text, 'LEGAL'::text, 'REFERENCIA_LEGAL'::text])) OR (nino_id IS NULL))),
    CONSTRAINT formulario_area_documento_identificacion_atencion_check CHECK (((documento_identificacion_atencion IS NULL) OR (length(btrim(documento_identificacion_atencion)) > 0))),
    CONSTRAINT formulario_area_nombre_atencion_check CHECK (((nombre_atencion IS NULL) OR (length(btrim(nombre_atencion)) > 0))),
    CONSTRAINT formulario_area_tipo_documento_atencion_check CHECK (((tipo_documento_atencion)::text = ANY ((ARRAY['DPI_CUI'::character varying, 'PASAPORTE'::character varying, 'OTRO'::character varying])::text[]))),
    CONSTRAINT formulario_area_version_check CHECK ((version > 0))
);


--
-- Name: COLUMN formulario_area.nombre_atencion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.formulario_area.nombre_atencion IS 'Nombre declarado de la persona en esta atención.';


--
-- Name: COLUMN formulario_area.documento_identificacion_atencion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.formulario_area.documento_identificacion_atencion IS 'Documento de identificación declarado en esta atención.';


--
-- Name: COLUMN formulario_area.fecha_nacimiento_atencion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.formulario_area.fecha_nacimiento_atencion IS 'Fecha de nacimiento declarada en esta atención.';


--
-- Name: formulario_area_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.formulario_area ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.formulario_area_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: foto_categoria_residencial; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.foto_categoria_residencial (
    id bigint NOT NULL,
    foto_demografica_id bigint NOT NULL,
    categoria_codigo character varying(30) NOT NULL,
    detalle text NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT foto_categoria_residencial_version_check CHECK ((version > 0))
);


--
-- Name: foto_categoria_residencial_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.foto_categoria_residencial ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.foto_categoria_residencial_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: foto_discapacidad; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.foto_discapacidad (
    id bigint NOT NULL,
    foto_demografica_id bigint NOT NULL,
    tipo_discapacidad_id bigint NOT NULL,
    detalle_otra text,
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT foto_discapacidad_detalle_otra_check CHECK (((detalle_otra IS NULL) OR (length(btrim(detalle_otra)) > 0))),
    CONSTRAINT foto_discapacidad_version_check CHECK ((version > 0))
);


--
-- Name: foto_discapacidad_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.foto_discapacidad ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.foto_discapacidad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: guarderia_responsable; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.guarderia_responsable (
    id bigint NOT NULL,
    formulario_id bigint NOT NULL,
    nombre text NOT NULL,
    cui text NOT NULL,
    telefono text NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    relacion text NOT NULL,
    persona_relacionada_id bigint,
    CONSTRAINT ck_guarderia_responsable_relacion CHECK (((length(btrim(relacion)) >= 1) AND (length(btrim(relacion)) <= 200))),
    CONSTRAINT guarderia_responsable_cui_check CHECK (((length(btrim(cui)) >= 1) AND (length(btrim(cui)) <= 20))),
    CONSTRAINT guarderia_responsable_nombre_check CHECK (((length(btrim(nombre)) >= 1) AND (length(btrim(nombre)) <= 200))),
    CONSTRAINT guarderia_responsable_telefono_check CHECK (((length(btrim(telefono)) >= 1) AND (length(btrim(telefono)) <= 25)))
);


--
-- Name: COLUMN guarderia_responsable.relacion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.guarderia_responsable.relacion IS 'Vínculo declarado libremente para la persona responsable de Guardería.';


--
-- Name: guarderia_responsable_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.guarderia_responsable ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.guarderia_responsable_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: idioma_atencion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.idioma_atencion (
    idioma_atencion_id bigint NOT NULL,
    codigo character varying(30) NOT NULL,
    nombre character varying(80) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT idioma_atencion_orden_check CHECK ((orden > 0))
);


--
-- Name: idioma_atencion_idioma_atencion_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.idioma_atencion ALTER COLUMN idioma_atencion_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.idioma_atencion_idioma_atencion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: lugar_ocupacion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.lugar_ocupacion (
    lugar_ocupacion_id bigint NOT NULL,
    nombre character varying(50),
    direccion character varying(60),
    telefono character varying(25),
    persona_contacto character varying(50),
    cargo_persona_contacto character varying(50)
);


--
-- Name: TABLE lugar_ocupacion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.lugar_ocupacion IS 'Lugar de trabajo u ocupación y persona de contacto.';


--
-- Name: lugar_ocupacion_lugar_ocupacion_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.lugar_ocupacion ALTER COLUMN lugar_ocupacion_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.lugar_ocupacion_lugar_ocupacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: motivo_consulta; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.motivo_consulta (
    motivo_consulta_id bigint NOT NULL,
    codigo character varying(50) NOT NULL,
    nombre character varying(180) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT motivo_consulta_orden_check CHECK ((orden > 0))
);


--
-- Name: motivo_consulta_motivo_consulta_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.motivo_consulta ALTER COLUMN motivo_consulta_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.motivo_consulta_motivo_consulta_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: movimiento_albergue; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.movimiento_albergue (
    movimiento_albergue_id bigint NOT NULL,
    salida timestamp with time zone NOT NULL,
    entrada timestamp with time zone,
    destino character varying(100),
    activo_albergue_id bigint NOT NULL,
    usuario_asignado_id bigint,
    persona_externa_nombre text,
    CONSTRAINT ck_movimiento_persona_asignada CHECK ((((usuario_asignado_id IS NOT NULL) AND (persona_externa_nombre IS NULL)) OR ((usuario_asignado_id IS NULL) AND (persona_externa_nombre IS NOT NULL) AND (length(btrim(persona_externa_nombre)) > 0)))),
    CONSTRAINT movimiento_albergue_check CHECK (((entrada IS NULL) OR (entrada >= salida)))
);


--
-- Name: TABLE movimiento_albergue; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.movimiento_albergue IS 'Salida temporal y regreso asociados a una estancia en el albergue.';


--
-- Name: COLUMN movimiento_albergue.salida; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.movimiento_albergue.salida IS 'Instante de salida temporal, obligatorio, con zona horaria.';


--
-- Name: COLUMN movimiento_albergue.entrada; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.movimiento_albergue.entrada IS 'Instante de regreso, opcional; no puede anteceder a la salida.';


--
-- Name: COLUMN movimiento_albergue.usuario_asignado_id; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.movimiento_albergue.usuario_asignado_id IS 'Cuenta de la persona interna asignada a la salida.';


--
-- Name: COLUMN movimiento_albergue.persona_externa_nombre; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.movimiento_albergue.persona_externa_nombre IS 'Nombre de la persona externa asignada a la salida.';


--
-- Name: movimiento_albergue_movimiento_albergue_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.movimiento_albergue ALTER COLUMN movimiento_albergue_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.movimiento_albergue_movimiento_albergue_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: movimiento_nino; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.movimiento_nino (
    id bigint NOT NULL,
    estancia_nino_id bigint NOT NULL,
    tipo text NOT NULL,
    fecha timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    destino text,
    responsable text,
    registrado_por bigint NOT NULL,
    CONSTRAINT movimiento_nino_tipo_check CHECK ((tipo = ANY (ARRAY['SALIDA_TEMPORAL'::text, 'RETORNO'::text])))
);


--
-- Name: movimiento_nino_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.movimiento_nino ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.movimiento_nino_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: municipio; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.municipio (
    municipio_id bigint NOT NULL,
    nombre character varying(100),
    departamento_id bigint NOT NULL
);


--
-- Name: TABLE municipio; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.municipio IS 'División territorial perteneciente a un departamento.';


--
-- Name: municipio_municipio_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.municipio ALTER COLUMN municipio_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.municipio_municipio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: nino; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.nino (
    nino_id bigint NOT NULL,
    cui character varying(20),
    nombre character varying(60),
    fecha_nac date,
    reconocido boolean,
    genero character varying(1),
    expediente_id bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    inactivado_en timestamp with time zone,
    motivo_inactivacion character varying(500),
    condicion_vida character varying(10),
    CONSTRAINT ck_nino_condicion_vida CHECK (((condicion_vida)::text = ANY ((ARRAY['VIVO'::character varying, 'FALLECIDO'::character varying])::text[]))),
    CONSTRAINT ck_nino_inactivacion_coherente CHECK (((activo AND (inactivado_en IS NULL) AND (motivo_inactivacion IS NULL)) OR ((NOT activo) AND (inactivado_en IS NOT NULL) AND (length(btrim((motivo_inactivacion)::text)) > 0)))),
    CONSTRAINT ck_nino_version_positiva CHECK ((version > 0))
);


--
-- Name: TABLE nino; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.nino IS 'Niño o niña relacionado con una beneficiaria, sin vinculación a una estancia concreta.';


--
-- Name: COLUMN nino.cui; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.nino.cui IS 'Identificador personal como texto; conserva ceros iniciales. Sin unicidad ni formato nacional impuesto.';


--
-- Name: COLUMN nino.fecha_nac; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.nino.fecha_nac IS 'Fecha de nacimiento; no se calcula ni almacena edad automáticamente.';


--
-- Name: COLUMN nino.reconocido; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.nino.reconocido IS 'Indicador de reconocimiento según el formulario original; significado legal no inferido.';


--
-- Name: COLUMN nino.genero; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.nino.genero IS 'Código de un carácter heredado del diagrama; catálogo de valores pendiente de definición.';


--
-- Name: COLUMN nino.condicion_vida; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.nino.condicion_vida IS 'VIVO o FALLECIDO; NULL indica que no se conoce. Es independiente de activo.';


--
-- Name: nino_nino_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.nino ALTER COLUMN nino_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.nino_nino_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: nivel_estudio; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.nivel_estudio (
    nivel_estudio_id bigint NOT NULL,
    nombre character varying(40),
    es_otro boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE nivel_estudio; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.nivel_estudio IS 'Catálogo del nivel educativo alcanzado.';


--
-- Name: nivel_estudio_nivel_estudio_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.nivel_estudio ALTER COLUMN nivel_estudio_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.nivel_estudio_nivel_estudio_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: objeto_agresor; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.objeto_agresor (
    objeto_agresor_id bigint NOT NULL,
    nombre character varying(40),
    descripcion character varying(100),
    es_otro boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE objeto_agresor; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.objeto_agresor IS 'Catálogo de objetos relacionados con agresiones.';


--
-- Name: objeto_agresor_objeto_agresor_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.objeto_agresor ALTER COLUMN objeto_agresor_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.objeto_agresor_objeto_agresor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: ocupacion; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.ocupacion (
    ocupacion_id bigint NOT NULL,
    nombre character varying(40),
    es_otro boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE ocupacion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.ocupacion IS 'Catálogo de ocupaciones de las beneficiarias.';


--
-- Name: ocupacion_ocupacion_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.ocupacion ALTER COLUMN ocupacion_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.ocupacion_ocupacion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: origen_referencia; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.origen_referencia (
    origen_referencia_id bigint NOT NULL,
    codigo character varying(60) NOT NULL,
    nombre character varying(180) NOT NULL,
    categoria character varying(20) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT origen_referencia_categoria_check CHECK (((categoria)::text = ANY ((ARRAY['INSTITUCION'::character varying, 'OTRO_MEDIO'::character varying])::text[]))),
    CONSTRAINT origen_referencia_orden_check CHECK ((orden > 0))
);


--
-- Name: origen_referencia_origen_referencia_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.origen_referencia ALTER COLUMN origen_referencia_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.origen_referencia_origen_referencia_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: padre_nino; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.padre_nino (
    id bigint NOT NULL,
    nino_id bigint NOT NULL,
    tipo_vinculo text NOT NULL,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    persona_id bigint NOT NULL,
    CONSTRAINT padre_nino_tipo_vinculo_check CHECK ((tipo_vinculo = ANY (ARRAY['BIOLOGICO'::text, 'LEGAL'::text]))),
    CONSTRAINT padre_nino_version_check CHECK ((version > 0))
);


--
-- Name: TABLE padre_nino; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.padre_nino IS 'Vínculo de paternidad por niño; no concede autorización de traslado.';


--
-- Name: COLUMN padre_nino.tipo_vinculo; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.padre_nino.tipo_vinculo IS 'BIOLOGICO o LEGAL. No determina permisos ni sustituye validación institucional de documentos.';


--
-- Name: padre_nino_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.padre_nino ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.padre_nino_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: pais; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.pais (
    pais_id bigint NOT NULL,
    nombre character varying(100)
);


--
-- Name: TABLE pais; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.pais IS 'Catálogo de países, usado para identificación, origen y residencia.';


--
-- Name: pais_pais_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.pais ALTER COLUMN pais_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.pais_pais_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: parentesco_acompanante; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.parentesco_acompanante (
    codigo character varying(20) NOT NULL,
    nombre character varying(40) NOT NULL
);


--
-- Name: permisos; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.permisos (
    id_permisos bigint NOT NULL,
    tipo_permisos character varying(20)
);


--
-- Name: TABLE permisos; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.permisos IS 'Catálogo de acciones autorizables en la aplicación.';


--
-- Name: permisos_id_permisos_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.permisos ALTER COLUMN id_permisos ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.permisos_id_permisos_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: persona_relacionada; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.persona_relacionada (
    id bigint NOT NULL,
    nombre text NOT NULL,
    cui text,
    tipo_documento character varying(20),
    otro_tipo_documento character varying(100),
    telefono text,
    direccion text,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT persona_relacionada_nombre_check CHECK ((length(btrim(nombre)) > 0)),
    CONSTRAINT persona_relacionada_tipo_documento_check CHECK (((tipo_documento)::text = ANY ((ARRAY['DPI_CUI'::character varying, 'PASAPORTE'::character varying, 'OTRO'::character varying])::text[]))),
    CONSTRAINT persona_relacionada_version_check CHECK ((version > 0))
);


--
-- Name: persona_relacionada_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.persona_relacionada ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.persona_relacionada_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: psicologia_examen_mental; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.psicologia_examen_mental (
    formulario_id bigint NOT NULL,
    apariencia text,
    actitud text,
    lenguaje text,
    percepcion text,
    humor text,
    inteligencia text,
    orientacion_espacial text,
    orientacion_temporal text,
    contenido_pensamiento text,
    curso_pensamiento text,
    control_impulsos text,
    insight text
);


--
-- Name: psicologia_mujer; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.psicologia_mujer (
    formulario_id bigint NOT NULL,
    motivo_consulta text,
    historia_problema_actual text,
    antecedentes_patologicos text,
    antecedentes_no_patologicos text,
    historia_familiar text,
    pruebas_auxiliares text,
    criterios_diagnosticos text,
    eje_i text,
    eje_ii text,
    eje_iii text,
    eje_iv text,
    eje_v text,
    plan_terapeutico text,
    observaciones text,
    numero_hermanos integer,
    orden_entre_hermanos integer,
    referida_por text,
    fecha_referencia date,
    CONSTRAINT psicologia_mujer_numero_hermanos_check CHECK ((numero_hermanos >= 0)),
    CONSTRAINT psicologia_mujer_orden_entre_hermanos_check CHECK ((orden_entre_hermanos > 0))
);


--
-- Name: psicologia_mujer_conyuge; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.psicologia_mujer_conyuge (
    id bigint NOT NULL,
    formulario_id bigint NOT NULL,
    persona_relacionada_id bigint,
    nombre_atencion text,
    edad_atencion integer,
    religion_atencion text,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    ocupacion_atencion text,
    CONSTRAINT psicologia_mujer_conyuge_edad_atencion_check CHECK ((edad_atencion >= 0)),
    CONSTRAINT psicologia_mujer_conyuge_nombre_atencion_check CHECK (((nombre_atencion IS NULL) OR (length(btrim(nombre_atencion)) > 0))),
    CONSTRAINT psicologia_mujer_conyuge_version_check CHECK ((version > 0))
);


--
-- Name: TABLE psicologia_mujer_conyuge; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.psicologia_mujer_conyuge IS 'Datos declarados del cónyuge en una atención psicológica; la identidad compartida es opcional.';


--
-- Name: COLUMN psicologia_mujer_conyuge.ocupacion_atencion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.psicologia_mujer_conyuge.ocupacion_atencion IS 'Ocupación declarada para el cónyuge en esta atención; puede ser desconocida.';


--
-- Name: psicologia_mujer_conyuge_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.psicologia_mujer_conyuge ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.psicologia_mujer_conyuge_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: psicologia_mujer_foto_hijo; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.psicologia_mujer_foto_hijo (
    id bigint NOT NULL,
    foto_hijos_id bigint NOT NULL,
    nino_id bigint NOT NULL,
    edad_atencion integer,
    condicion_vida character varying(10),
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT psicologia_mujer_foto_hijo_condicion_vida_check CHECK (((condicion_vida)::text = ANY ((ARRAY['VIVO'::character varying, 'FALLECIDO'::character varying])::text[]))),
    CONSTRAINT psicologia_mujer_foto_hijo_edad_atencion_check CHECK ((edad_atencion >= 0)),
    CONSTRAINT psicologia_mujer_foto_hijo_version_check CHECK ((version > 0))
);


--
-- Name: psicologia_mujer_foto_hijo_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.psicologia_mujer_foto_hijo ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.psicologia_mujer_foto_hijo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: psicologia_mujer_foto_hijos; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.psicologia_mujer_foto_hijos (
    id bigint NOT NULL,
    formulario_id bigint NOT NULL,
    confirmado_por bigint NOT NULL,
    confirmado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT psicologia_mujer_foto_hijos_version_check CHECK ((version > 0))
);


--
-- Name: psicologia_mujer_foto_hijos_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.psicologia_mujer_foto_hijos ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.psicologia_mujer_foto_hijos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: psicologia_ninez; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.psicologia_ninez (
    formulario_id bigint NOT NULL,
    motivo_consulta text,
    historia_problema_actual text,
    antecedentes_patologicos text,
    antecedentes_no_patologicos text,
    historia_familiar text,
    pruebas_auxiliares text,
    criterios_diagnosticos text,
    eje_i text,
    eje_ii text,
    eje_iii text,
    eje_iv text,
    eje_v text,
    plan_terapeutico text,
    observaciones text,
    antecedentes_personales text,
    enfermedades_madre_embarazo text,
    tipo_embarazo text,
    condiciones_parto text,
    movimientos_generales text,
    desde_cuando_enuresis text,
    desde_cuando_encopresis text,
    problemas_habla_detalle text,
    con_quien_duerme text,
    motivo_temor_oscuridad text,
    miedo_lugar_detalle text,
    actitud_madre text,
    actitud_padre text,
    relacion_entre_padres text,
    reaccion_negacion text,
    frecuencia_berrinches text,
    respuesta_padres_berrinches text,
    juguetes_preferidos text,
    juegos_preferidos text,
    estrategias_obediencia_madre text,
    castigos_utilizados text,
    reaccion_castigos text,
    acontecimientos_importantes text,
    otras_personas_casa boolean,
    hijo_deseado boolean,
    colabora_actividades_domesticas boolean,
    enuresis boolean,
    encopresis boolean,
    problemas_habla boolean,
    obedece_ordenes_sencillas boolean,
    resistencia_dormir boolean,
    misma_cama boolean,
    temor_oscuridad boolean,
    miedo_lugar boolean,
    gusta_abrazo_padres boolean,
    gestacion_semanas numeric(7,2),
    sostuvo_cabeza_meses numeric(7,2),
    gateo_meses numeric(7,2),
    se_sento_meses numeric(7,2),
    se_paro_meses numeric(7,2),
    primeros_pasos_meses numeric(7,2),
    horas_sueno numeric(4,2),
    numero_hermanos integer,
    orden_entre_hermanos integer,
    referida_por text,
    fecha_referencia date,
    CONSTRAINT psicologia_ninez_gateo_meses_check CHECK ((gateo_meses >= (0)::numeric)),
    CONSTRAINT psicologia_ninez_gestacion_semanas_check CHECK ((gestacion_semanas >= (0)::numeric)),
    CONSTRAINT psicologia_ninez_horas_sueno_check CHECK (((horas_sueno >= (0)::numeric) AND (horas_sueno <= (24)::numeric))),
    CONSTRAINT psicologia_ninez_numero_hermanos_check CHECK ((numero_hermanos >= 0)),
    CONSTRAINT psicologia_ninez_orden_entre_hermanos_check CHECK ((orden_entre_hermanos > 0)),
    CONSTRAINT psicologia_ninez_primeros_pasos_meses_check CHECK ((primeros_pasos_meses >= (0)::numeric)),
    CONSTRAINT psicologia_ninez_se_paro_meses_check CHECK ((se_paro_meses >= (0)::numeric)),
    CONSTRAINT psicologia_ninez_se_sento_meses_check CHECK ((se_sento_meses >= (0)::numeric)),
    CONSTRAINT psicologia_ninez_sostuvo_cabeza_meses_check CHECK ((sostuvo_cabeza_meses >= (0)::numeric))
);


--
-- Name: recursos; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.recursos (
    id_recursos bigint NOT NULL,
    tipo_recursos character varying(40),
    link character varying(100)
);


--
-- Name: TABLE recursos; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.recursos IS 'Catálogo de recursos de la aplicación sujetos a permisos.';


--
-- Name: recursos_id_recursos_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.recursos ALTER COLUMN id_recursos ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.recursos_id_recursos_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: referencia_externa; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.referencia_externa (
    referencia_externa_id bigint NOT NULL,
    tipo character varying(50),
    descripcion character varying(200)
);


--
-- Name: TABLE referencia_externa; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.referencia_externa IS 'Catálogo de referencias o derivaciones externas.';


--
-- Name: referencia_externa_referencia_externa_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.referencia_externa ALTER COLUMN referencia_externa_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.referencia_externa_referencia_externa_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: referencia_interna; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.referencia_interna (
    referencia_interna_id bigint NOT NULL,
    tipo character varying(50),
    descripcion character varying(200)
);


--
-- Name: TABLE referencia_interna; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.referencia_interna IS 'Catálogo de referencias o derivaciones internas.';


--
-- Name: referencia_interna_referencia_interna_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.referencia_interna ALTER COLUMN referencia_interna_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.referencia_interna_referencia_interna_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: referencia_legal; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.referencia_legal (
    formulario_id bigint NOT NULL,
    destino text,
    origen text,
    motivo_referencia text,
    recomendaciones text,
    medio_entrega text
);


--
-- Name: relacion_agresor; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.relacion_agresor (
    relacion_agresor_id bigint NOT NULL,
    codigo character varying(50) NOT NULL,
    nombre character varying(100) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT relacion_agresor_orden_check CHECK ((orden > 0))
);


--
-- Name: relacion_agresor_relacion_agresor_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.relacion_agresor ALTER COLUMN relacion_agresor_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.relacion_agresor_relacion_agresor_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: residencia; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.residencia (
    id_residencia bigint NOT NULL,
    direccion_actual character varying(60),
    num_casa character varying(8),
    num_celular character varying(25),
    direccion_alternativa character varying(60),
    persona_enlace character varying(40),
    relacion_persona_enlace character varying(40),
    urbano boolean,
    pais_residencia_id bigint,
    departamento_residencia_id bigint,
    municipio_residencia_id bigint,
    telefono_casa character varying(25),
    telefono_persona_enlace character varying(25),
    celular_persona_enlace character varying(25),
    CONSTRAINT ck_res_un_nivel CHECK ((num_nonnulls(pais_residencia_id, departamento_residencia_id, municipio_residencia_id) <= 1))
);


--
-- Name: TABLE residencia; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.residencia IS 'Dirección y datos de contacto asociados a la residencia de la beneficiaria.';


--
-- Name: COLUMN residencia.num_casa; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.residencia.num_casa IS 'Número o designación de casa; texto porque puede contener letras o guiones.';


--
-- Name: COLUMN residencia.urbano; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON COLUMN new_horizons.residencia.urbano IS 'Indicador de entorno urbano; NULL representa dato desconocido.';


--
-- Name: residencia_categoria_transicion; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.residencia_categoria_transicion AS
 SELECT c.residencia_id,
    (c.categoria_codigo)::text AS codigo,
    c.detalle
   FROM new_horizons.area_residencial_categoria c
  WHERE (c.activo AND (length(btrim(c.detalle)) > 0))
UNION ALL
 SELECT r.id_residencia AS residencia_id,
    'MUNICIPIO'::text AS codigo,
    (m.nombre)::text AS detalle
   FROM (new_horizons.residencia r
     JOIN new_horizons.municipio m ON ((m.municipio_id = r.municipio_residencia_id)));


--
-- Name: VIEW residencia_categoria_transicion; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON VIEW new_horizons.residencia_categoria_transicion IS 'Vista temporal de las categorías declaradas; no representa una fotografía histórica.';


--
-- Name: residencia_id_residencia_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.residencia ALTER COLUMN id_residencia ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.residencia_id_residencia_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: revision_registro; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.revision_registro (
    id bigint NOT NULL,
    tabla text NOT NULL,
    registro_id text NOT NULL,
    operacion text NOT NULL,
    anterior jsonb,
    nuevo jsonb,
    actor_id bigint NOT NULL,
    motivo text,
    registrado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL
);


--
-- Name: revision_registro_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.revision_registro ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.revision_registro_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: rol; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.rol (
    id_rol bigint NOT NULL,
    tipo_rol character varying(60),
    descripcion character varying(20),
    id_area bigint
);


--
-- Name: TABLE rol; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.rol IS 'Catálogo de roles de aplicación y su área opcional.';


--
-- Name: rol_id_rol_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.rol ALTER COLUMN id_rol ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.rol_id_rol_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: rol_permisos_por_recurso; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.rol_permisos_por_recurso (
    id_rol bigint NOT NULL,
    id_permisos bigint NOT NULL,
    id_recursos bigint NOT NULL
);


--
-- Name: TABLE rol_permisos_por_recurso; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.rol_permisos_por_recurso IS 'Asigna un permiso a un rol sobre un recurso concreto.';


--
-- Name: sesion_usuario; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.sesion_usuario (
    id_sesion uuid NOT NULL,
    id_usuario bigint NOT NULL,
    creado_en timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expira_en timestamp with time zone NOT NULL,
    revocado_en timestamp with time zone,
    CONSTRAINT chk_sesion_fechas CHECK ((expira_en > creado_en)),
    CONSTRAINT chk_sesion_revocacion CHECK (((revocado_en IS NULL) OR (revocado_en >= creado_en)))
);


--
-- Name: situacion_riesgo; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.situacion_riesgo (
    situacion_riesgo_id bigint NOT NULL,
    nombre character varying(40),
    descripcion character varying(200),
    es_otro boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE situacion_riesgo; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.situacion_riesgo IS 'Catálogo de situaciones de riesgo identificadas.';


--
-- Name: situacion_riesgo_situacion_riesgo_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.situacion_riesgo ALTER COLUMN situacion_riesgo_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.situacion_riesgo_situacion_riesgo_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: situacion_socioeconomica; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.situacion_socioeconomica (
    situacion_socioeconomica_id bigint NOT NULL,
    codigo character varying(40) NOT NULL,
    nombre character varying(100) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT situacion_socioeconomica_orden_check CHECK ((orden > 0))
);


--
-- Name: situacion_socioeconomica_situacion_socioeconomica_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.situacion_socioeconomica ALTER COLUMN situacion_socioeconomica_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.situacion_socioeconomica_situacion_socioeconomica_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tipo_accion_evolutiva; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.tipo_accion_evolutiva (
    tipo_accion_evolutiva_id bigint NOT NULL,
    codigo character varying(60) NOT NULL,
    nombre character varying(150) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT tipo_accion_evolutiva_orden_check CHECK ((orden > 0))
);


--
-- Name: tipo_accion_evolutiva_tipo_accion_evolutiva_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.tipo_accion_evolutiva ALTER COLUMN tipo_accion_evolutiva_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.tipo_accion_evolutiva_tipo_accion_evolutiva_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tipo_categoria_residencial; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.tipo_categoria_residencial (
    codigo character varying(30) NOT NULL,
    nombre character varying(80) NOT NULL
);


--
-- Name: tipo_discapacidad; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.tipo_discapacidad (
    tipo_discapacidad_id bigint NOT NULL,
    codigo character varying(30) NOT NULL,
    nombre character varying(100) NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    orden smallint NOT NULL,
    CONSTRAINT tipo_discapacidad_orden_check CHECK ((orden > 0))
);


--
-- Name: tipo_discapacidad_tipo_discapacidad_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.tipo_discapacidad ALTER COLUMN tipo_discapacidad_id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME new_horizons.tipo_discapacidad_tipo_discapacidad_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: tipo_formulario; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.tipo_formulario (
    codigo text NOT NULL,
    area_id bigint NOT NULL,
    descripcion text NOT NULL
);


--
-- Name: tipo_violencia; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.tipo_violencia (
    tipo_violencia_id bigint NOT NULL,
    tipo character varying(40),
    descripcion character varying(200),
    es_otro boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE tipo_violencia; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON TABLE new_horizons.tipo_violencia IS 'Catálogo de tipos de violencia.';


--
-- Name: tipo_violencia_tipo_violencia_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.tipo_violencia ALTER COLUMN tipo_violencia_id ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.tipo_violencia_tipo_violencia_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: usuario_id_usuario_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

ALTER TABLE new_horizons.usuario ALTER COLUMN id_usuario ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME new_horizons.usuario_id_usuario_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: v_aviso_dpi_acompanante; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_aviso_dpi_acompanante WITH (security_invoker='true') AS
 SELECT ficha_atencion_id,
    (dpi IS NULL) AS falta_dpi
   FROM new_horizons.acompanante_ficha_inicial;


--
-- Name: v_documentos_beneficiaria_priorizados; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_documentos_beneficiaria_priorizados WITH (security_invoker='true') AS
 SELECT id,
    beneficiaria_id,
    tipo_documento,
    numero,
    otro_tipo_documento,
    pais_emisor_id,
        CASE
            WHEN ((tipo_documento)::text = 'DPI_CUI'::text) THEN 0
            ELSE 1
        END AS prioridad
   FROM new_horizons.documento_identificacion_beneficiaria d;


--
-- Name: v_estado_estancia_albergue; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_estado_estancia_albergue WITH (security_invoker='true') AS
 SELECT activo_albergue_id,
    fecha_ingreso,
    fecha_egreso,
    (fecha_egreso IS NULL) AS estancia_abierta,
    (EXISTS ( SELECT 1
           FROM new_horizons.movimiento_albergue m
          WHERE ((m.activo_albergue_id = e.activo_albergue_id) AND (m.entrada IS NULL)))) AS salida_temporal_pendiente
   FROM new_horizons.activos_albergue e;


--
-- Name: v_hoja_evolutiva; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_hoja_evolutiva AS
 SELECT e.id,
    NULL::bigint AS formulario_id,
    e.accion,
    e.contenido,
    e.plan_seguimiento,
    e.resultado,
    e.fecha_atencion,
    e.registrado_en,
    e.profesional_id,
    e.capturado_por,
    e.version,
    e.motivo_cambio,
    e.actualizado_en,
    e.origen_sistema,
    e.origen_id,
    e.expediente_id,
    ex.beneficiaria_id,
    e.nino_id,
    e.area_id,
    e.tipo_accion_evolutiva_id
   FROM (new_horizons.entrada_evolutiva e
     JOIN new_horizons.expediente ex ON ((ex.id_expediente = e.expediente_id)));


--
-- Name: v_identidad_formulario; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_identidad_formulario AS
 SELECT f.id AS formulario_id,
    f.expediente_id,
    e.beneficiaria_id,
    f.nino_id,
    f.nombre_atencion AS nombre,
    f.documento_identificacion_atencion AS documento,
    f.tipo_documento_atencion AS tipo_documento,
    f.fecha_nacimiento_atencion AS fecha_nac,
        CASE
            WHEN (f.fecha_nacimiento_atencion IS NOT NULL) THEN (EXTRACT(year FROM age((((f.fecha_atencion AT TIME ZONE 'America/Guatemala'::text))::date)::timestamp with time zone, (f.fecha_nacimiento_atencion)::timestamp with time zone)))::integer
            ELSE NULL::integer
        END AS edad_a_la_atencion
   FROM (new_horizons.formulario_area f
     JOIN new_horizons.expediente e ON ((e.id_expediente = f.expediente_id)));


--
-- Name: v_ocupacion_clasificada; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_ocupacion_clasificada AS
 SELECT o.ocupacion_id AS ocupacion_original_id,
    o.nombre AS nombre_original,
        CASE
            WHEN (c.id IS NULL) THEN o.ocupacion_id
            ELSE c.ocupacion_canonica_id
        END AS ocupacion_canonica_id,
        CASE
            WHEN (c.id IS NULL) THEN o.nombre
            ELSE destino.nombre
        END AS nombre_canonico,
    ((c.id IS NOT NULL) AND (c.ocupacion_canonica_id IS NULL)) AS requiere_revision
   FROM ((new_horizons.ocupacion o
     LEFT JOIN new_horizons.clasificacion_ocupacion c ON ((c.ocupacion_original_id = o.ocupacion_id)))
     LEFT JOIN new_horizons.ocupacion destino ON ((destino.ocupacion_id = c.ocupacion_canonica_id)));


--
-- Name: v_psicologia_mujer_hijos_resumen; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_psicologia_mujer_hijos_resumen WITH (security_invoker='true') AS
 SELECT p.formulario_id,
    h.id AS foto_hijos_id,
    h.confirmado_en,
        CASE
            WHEN (h.id IS NOT NULL) THEN count(d.id)
            ELSE NULL::bigint
        END AS total,
        CASE
            WHEN (h.id IS NOT NULL) THEN count(d.id) FILTER (WHERE ((d.condicion_vida)::text = 'VIVO'::text))
            ELSE NULL::bigint
        END AS vivos,
        CASE
            WHEN (h.id IS NOT NULL) THEN count(d.id) FILTER (WHERE ((d.condicion_vida)::text = 'FALLECIDO'::text))
            ELSE NULL::bigint
        END AS fallecidos,
        CASE
            WHEN (h.id IS NOT NULL) THEN count(d.id) FILTER (WHERE (d.condicion_vida IS NULL))
            ELSE NULL::bigint
        END AS sin_dato
   FROM ((new_horizons.psicologia_mujer p
     LEFT JOIN new_horizons.psicologia_mujer_foto_hijos h ON ((h.formulario_id = p.formulario_id)))
     LEFT JOIN new_horizons.psicologia_mujer_foto_hijo d ON ((d.foto_hijos_id = h.id)))
  GROUP BY p.formulario_id, h.id, h.confirmado_en;


--
-- Name: v_psicologia_ninez_familia; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_psicologia_ninez_familia WITH (security_invoker='true') AS
 SELECT p.formulario_id,
    n.nino_id,
    b.id_beneficiaria AS madre_id,
    b.nombre AS nombre_madre,
    padre.persona_id AS padre_persona_id,
    persona.nombre AS nombre_padre,
    padre.tipo_vinculo AS tipo_vinculo_padre
   FROM ((((((new_horizons.psicologia_ninez p
     JOIN new_horizons.formulario_area f ON ((f.id = p.formulario_id)))
     JOIN new_horizons.nino n ON (((n.nino_id = f.nino_id) AND (n.expediente_id = f.expediente_id))))
     JOIN new_horizons.expediente ex ON ((ex.id_expediente = f.expediente_id)))
     JOIN new_horizons.beneficiaria b ON ((b.id_beneficiaria = ex.beneficiaria_id)))
     LEFT JOIN new_horizons.padre_nino padre ON ((padre.nino_id = n.nino_id)))
     LEFT JOIN new_horizons.persona_relacionada persona ON ((persona.id = padre.persona_id)));


--
-- Name: VIEW v_psicologia_ninez_familia; Type: COMMENT; Schema: new_horizons; Owner: -
--

COMMENT ON VIEW new_horizons.v_psicologia_ninez_familia IS 'Datos familiares actuales: una fila por vínculo de padre; no es fotografía histórica.';


--
-- Name: v_revision_edad_ficha_inicial; Type: VIEW; Schema: new_horizons; Owner: -
--

CREATE VIEW new_horizons.v_revision_edad_ficha_inicial WITH (security_invoker='true') AS
 SELECT f.id_ficha_atencion,
    f.consideracion_edad,
        CASE
            WHEN ((f.fecha IS NOT NULL) AND (COALESCE(foto.fecha_nacimiento, b.fecha_nac) IS NOT NULL)) THEN ((((f.fecha AT TIME ZONE 'America/Guatemala'::text))::date >= ((COALESCE(foto.fecha_nacimiento, b.fecha_nac) + '18 years'::interval))::date) AND (((f.fecha AT TIME ZONE 'America/Guatemala'::text))::date < ((COALESCE(foto.fecha_nacimiento, b.fecha_nac) + '19 years'::interval))::date))
            ELSE NULL::boolean
        END AS verificar_informacion_gracia,
        CASE
            WHEN (a.id IS NOT NULL) THEN (a.dpi IS NULL)
            ELSE NULL::boolean
        END AS falta_dpi_acompanante
   FROM ((((new_horizons.ficha_atencion f
     JOIN new_horizons.expediente e ON ((e.id_expediente = f.expediente_id)))
     JOIN new_horizons.beneficiaria b ON ((b.id_beneficiaria = e.beneficiaria_id)))
     LEFT JOIN new_horizons.ficha_atencion_foto_demografica foto ON ((foto.ficha_atencion_id = f.id_ficha_atencion)))
     LEFT JOIN new_horizons.acompanante_ficha_inicial a ON ((a.ficha_atencion_id = f.id_ficha_atencion)))
  WHERE ((f.tipo)::text = 'INICIAL'::text);


--
-- Name: valor_otro_ficha_inicial; Type: TABLE; Schema: new_horizons; Owner: -
--

CREATE TABLE new_horizons.valor_otro_ficha_inicial (
    id bigint NOT NULL,
    seccion character varying(60) NOT NULL,
    campo character varying(80) NOT NULL,
    valor_normalizado character varying(2000) NOT NULL,
    etiqueta_reporteria character varying(200),
    actualizado_por bigint,
    creado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actualizado_en timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    CONSTRAINT valor_otro_ficha_inicial_campo_check CHECK ((length(btrim((campo)::text)) > 0)),
    CONSTRAINT valor_otro_ficha_inicial_etiqueta_reporteria_check CHECK (((etiqueta_reporteria IS NULL) OR (length(btrim((etiqueta_reporteria)::text)) > 0))),
    CONSTRAINT valor_otro_ficha_inicial_seccion_check CHECK ((length(btrim((seccion)::text)) > 0)),
    CONSTRAINT valor_otro_ficha_inicial_valor_normalizado_check CHECK ((length(btrim((valor_normalizado)::text)) > 0)),
    CONSTRAINT valor_otro_ficha_inicial_version_check CHECK ((version > 0))
);


--
-- Name: valor_otro_ficha_inicial_id_seq; Type: SEQUENCE; Schema: new_horizons; Owner: -
--

CREATE SEQUENCE new_horizons.valor_otro_ficha_inicial_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: valor_otro_ficha_inicial_id_seq; Type: SEQUENCE OWNED BY; Schema: new_horizons; Owner: -
--

ALTER SEQUENCE new_horizons.valor_otro_ficha_inicial_id_seq OWNED BY new_horizons.valor_otro_ficha_inicial.id;


--
-- Name: valor_otro_ficha_inicial id; Type: DEFAULT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.valor_otro_ficha_inicial ALTER COLUMN id SET DEFAULT nextval('new_horizons.valor_otro_ficha_inicial_id_seq'::regclass);


--
-- Name: acompanante_ficha_inicial acompanante_ficha_inicial_ficha_atencion_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.acompanante_ficha_inicial
    ADD CONSTRAINT acompanante_ficha_inicial_ficha_atencion_id_key UNIQUE (ficha_atencion_id);


--
-- Name: acompanante_ficha_inicial acompanante_ficha_inicial_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.acompanante_ficha_inicial
    ADD CONSTRAINT acompanante_ficha_inicial_pkey PRIMARY KEY (id);


--
-- Name: activos_albergue activos_albergue_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.activos_albergue
    ADD CONSTRAINT activos_albergue_pkey PRIMARY KEY (activo_albergue_id);


--
-- Name: agresor agresor_persona_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresor
    ADD CONSTRAINT agresor_persona_id_key UNIQUE (persona_id);


--
-- Name: agresor agresor_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresor
    ADD CONSTRAINT agresor_pkey PRIMARY KEY (agresor_id);


--
-- Name: agresores_ficha_atencion agresores_ficha_inicial_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresores_ficha_atencion
    ADD CONSTRAINT agresores_ficha_inicial_pkey PRIMARY KEY (id_agresor, ficha_atencion_id);


--
-- Name: apoyo_previo_ficha apoyo_previo_ficha_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.apoyo_previo_ficha
    ADD CONSTRAINT apoyo_previo_ficha_pkey PRIMARY KEY (id);


--
-- Name: area area_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.area
    ADD CONSTRAINT area_pkey PRIMARY KEY (id_area);


--
-- Name: area_residencial_categoria area_residencial_categoria_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.area_residencial_categoria
    ADD CONSTRAINT area_residencial_categoria_pkey PRIMARY KEY (id);


--
-- Name: asignacion_expediente asignacion_expediente_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.asignacion_expediente
    ADD CONSTRAINT asignacion_expediente_pkey PRIMARY KEY (id_asignacion);


--
-- Name: autorizacion_modificacion_ficha autorizacion_modificacion_ficha_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT autorizacion_modificacion_ficha_pkey PRIMARY KEY (id_autorizacion);


--
-- Name: beneficiaria_discapacidad beneficiaria_discapacidad_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria_discapacidad
    ADD CONSTRAINT beneficiaria_discapacidad_pkey PRIMARY KEY (id);


--
-- Name: beneficiaria beneficiaria_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT beneficiaria_pkey PRIMARY KEY (id_beneficiaria);


--
-- Name: clasificacion_ocupacion clasificacion_ocupacion_ocupacion_original_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.clasificacion_ocupacion
    ADD CONSTRAINT clasificacion_ocupacion_ocupacion_original_id_key UNIQUE (ocupacion_original_id);


--
-- Name: clasificacion_ocupacion clasificacion_ocupacion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.clasificacion_ocupacion
    ADD CONSTRAINT clasificacion_ocupacion_pkey PRIMARY KEY (id);


--
-- Name: consulta_medica consulta_medica_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.consulta_medica
    ADD CONSTRAINT consulta_medica_pkey PRIMARY KEY (formulario_id);


--
-- Name: coordinacion_usuario coordinacion_usuario_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.coordinacion_usuario
    ADD CONSTRAINT coordinacion_usuario_pkey PRIMARY KEY (id_coordinacion);


--
-- Name: departamento departamento_departamento_id_pais_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.departamento
    ADD CONSTRAINT departamento_departamento_id_pais_id_key UNIQUE (departamento_id, pais_id);


--
-- Name: departamento departamento_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.departamento
    ADD CONSTRAINT departamento_pkey PRIMARY KEY (departamento_id);


--
-- Name: derivacion_area derivacion_area_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.derivacion_area
    ADD CONSTRAINT derivacion_area_pkey PRIMARY KEY (id);


--
-- Name: documento_area documento_area_objeto_privado_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_objeto_privado_key UNIQUE (objeto_privado);


--
-- Name: documento_area documento_area_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_pkey PRIMARY KEY (id);


--
-- Name: documento_identificacion_beneficiaria documento_identificacion_bene_beneficiaria_id_tipo_document_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_identificacion_beneficiaria
    ADD CONSTRAINT documento_identificacion_bene_beneficiaria_id_tipo_document_key UNIQUE (beneficiaria_id, tipo_documento, numero);


--
-- Name: documento_identificacion_beneficiaria documento_identificacion_beneficiaria_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_identificacion_beneficiaria
    ADD CONSTRAINT documento_identificacion_beneficiaria_pkey PRIMARY KEY (id);


--
-- Name: duracion_agresion duracion_agresion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.duracion_agresion
    ADD CONSTRAINT duracion_agresion_pkey PRIMARY KEY (duracion_agresion_id);


--
-- Name: empleado empleado_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.empleado
    ADD CONSTRAINT empleado_pkey PRIMARY KEY (id_empleado);


--
-- Name: entrada_evolutiva entrada_evolutiva_origen_sistema_origen_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_origen_sistema_origen_id_key UNIQUE (origen_sistema, origen_id);


--
-- Name: entrada_evolutiva entrada_evolutiva_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_pkey PRIMARY KEY (id);


--
-- Name: estado_civil estado_civil_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estado_civil
    ADD CONSTRAINT estado_civil_pkey PRIMARY KEY (estado_civil_id);


--
-- Name: estado_formulario estado_formulario_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estado_formulario
    ADD CONSTRAINT estado_formulario_pkey PRIMARY KEY (codigo);


--
-- Name: estado_migratorio estado_migratorio_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estado_migratorio
    ADD CONSTRAINT estado_migratorio_codigo_key UNIQUE (codigo);


--
-- Name: estado_migratorio estado_migratorio_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estado_migratorio
    ADD CONSTRAINT estado_migratorio_nombre_key UNIQUE (nombre);


--
-- Name: estado_migratorio estado_migratorio_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estado_migratorio
    ADD CONSTRAINT estado_migratorio_pkey PRIMARY KEY (estado_migratorio_id);


--
-- Name: estancia_nino estancia_nino_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estancia_nino
    ADD CONSTRAINT estancia_nino_pkey PRIMARY KEY (id);


--
-- Name: etnia etnia_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.etnia
    ADD CONSTRAINT etnia_pkey PRIMARY KEY (etnia_id);


--
-- Name: evento_albergue evento_albergue_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.evento_albergue
    ADD CONSTRAINT evento_albergue_pkey PRIMARY KEY (id);


--
-- Name: expediente expediente_beneficiaria_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.expediente
    ADD CONSTRAINT expediente_beneficiaria_id_key UNIQUE (beneficiaria_id);


--
-- Name: expediente expediente_id_expediente_beneficiaria_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.expediente
    ADD CONSTRAINT expediente_id_expediente_beneficiaria_id_key UNIQUE (id_expediente, beneficiaria_id);


--
-- Name: expediente expediente_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.expediente
    ADD CONSTRAINT expediente_pkey PRIMARY KEY (id_expediente);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_ficha_atencion_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_ficha_atencion_id_key UNIQUE (ficha_atencion_id);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_pkey PRIMARY KEY (id);


--
-- Name: ficha_guarderia ficha_guarderia_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_guarderia
    ADD CONSTRAINT ficha_guarderia_pkey PRIMARY KEY (formulario_id);


--
-- Name: ficha_atencion ficha_inicial_correlativo_ficha_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT ficha_inicial_correlativo_ficha_key UNIQUE (correlativo);


--
-- Name: ficha_atencion_motivo_consulta ficha_inicial_motivo_consulta_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_motivo_consulta
    ADD CONSTRAINT ficha_inicial_motivo_consulta_pkey PRIMARY KEY (id);


--
-- Name: ficha_atencion_objeto_agresion ficha_inicial_objeto_agresion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_objeto_agresion
    ADD CONSTRAINT ficha_inicial_objeto_agresion_pkey PRIMARY KEY (ficha_atencion_id, objeto_agresor_id);


--
-- Name: ficha_atencion ficha_inicial_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT ficha_inicial_pkey PRIMARY KEY (id_ficha_atencion);


--
-- Name: ficha_atencion_seccion ficha_inicial_seccion_ficha_inicial_id_seccion_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_seccion
    ADD CONSTRAINT ficha_inicial_seccion_ficha_inicial_id_seccion_key UNIQUE (ficha_atencion_id, seccion);


--
-- Name: ficha_atencion_seccion ficha_inicial_seccion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_seccion
    ADD CONSTRAINT ficha_inicial_seccion_pkey PRIMARY KEY (id);


--
-- Name: ficha_atencion_sit_riesgo ficha_inicial_sit_riesgo_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_sit_riesgo
    ADD CONSTRAINT ficha_inicial_sit_riesgo_pkey PRIMARY KEY (ficha_atencion_id, situacion_riesgo_id);


--
-- Name: ficha_atencion_situacion_socioeconomica ficha_inicial_situacion_socioeconomica_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_situacion_socioeconomica
    ADD CONSTRAINT ficha_inicial_situacion_socioeconomica_pkey PRIMARY KEY (id);


--
-- Name: ficha_atencion_tipo_violencia ficha_inicial_tipo_violencia_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_tipo_violencia
    ADD CONSTRAINT ficha_inicial_tipo_violencia_pkey PRIMARY KEY (ficha_atencion_id, tipo_violencia_id);


--
-- Name: ficha_legal ficha_legal_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_legal
    ADD CONSTRAINT ficha_legal_pkey PRIMARY KEY (formulario_id);


--
-- Name: ficha_objeto_otro ficha_objeto_otro_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_objeto_otro
    ADD CONSTRAINT ficha_objeto_otro_pkey PRIMARY KEY (id);


--
-- Name: ficha_referencia_recomendada ficha_referencia_recomendada_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_referencia_recomendada
    ADD CONSTRAINT ficha_referencia_recomendada_pkey PRIMARY KEY (id);


--
-- Name: ficha_riesgo_otro ficha_riesgo_otro_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_riesgo_otro
    ADD CONSTRAINT ficha_riesgo_otro_pkey PRIMARY KEY (id);


--
-- Name: ficha_social ficha_social_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_social
    ADD CONSTRAINT ficha_social_pkey PRIMARY KEY (formulario_id);


--
-- Name: ficha_violencia_otra ficha_violencia_otra_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_violencia_otra
    ADD CONSTRAINT ficha_violencia_otra_pkey PRIMARY KEY (id);


--
-- Name: formulario_area formulario_area_id_tipo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_id_tipo_key UNIQUE (id, tipo);


--
-- Name: formulario_area formulario_area_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_pkey PRIMARY KEY (id);


--
-- Name: foto_categoria_residencial foto_categoria_residencial_foto_demografica_id_categoria_co_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_categoria_residencial
    ADD CONSTRAINT foto_categoria_residencial_foto_demografica_id_categoria_co_key UNIQUE (foto_demografica_id, categoria_codigo);


--
-- Name: foto_categoria_residencial foto_categoria_residencial_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_categoria_residencial
    ADD CONSTRAINT foto_categoria_residencial_pkey PRIMARY KEY (id);


--
-- Name: foto_discapacidad foto_discapacidad_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_discapacidad
    ADD CONSTRAINT foto_discapacidad_pkey PRIMARY KEY (id);


--
-- Name: guarderia_responsable guarderia_responsable_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.guarderia_responsable
    ADD CONSTRAINT guarderia_responsable_pkey PRIMARY KEY (id);


--
-- Name: idioma_atencion idioma_atencion_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.idioma_atencion
    ADD CONSTRAINT idioma_atencion_codigo_key UNIQUE (codigo);


--
-- Name: idioma_atencion idioma_atencion_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.idioma_atencion
    ADD CONSTRAINT idioma_atencion_nombre_key UNIQUE (nombre);


--
-- Name: idioma_atencion idioma_atencion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.idioma_atencion
    ADD CONSTRAINT idioma_atencion_pkey PRIMARY KEY (idioma_atencion_id);


--
-- Name: lugar_ocupacion lugar_ocupacion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.lugar_ocupacion
    ADD CONSTRAINT lugar_ocupacion_pkey PRIMARY KEY (lugar_ocupacion_id);


--
-- Name: motivo_consulta motivo_consulta_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.motivo_consulta
    ADD CONSTRAINT motivo_consulta_codigo_key UNIQUE (codigo);


--
-- Name: motivo_consulta motivo_consulta_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.motivo_consulta
    ADD CONSTRAINT motivo_consulta_nombre_key UNIQUE (nombre);


--
-- Name: motivo_consulta motivo_consulta_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.motivo_consulta
    ADD CONSTRAINT motivo_consulta_pkey PRIMARY KEY (motivo_consulta_id);


--
-- Name: movimiento_albergue movimiento_albergue_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_albergue
    ADD CONSTRAINT movimiento_albergue_pkey PRIMARY KEY (movimiento_albergue_id);


--
-- Name: movimiento_nino movimiento_nino_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_nino
    ADD CONSTRAINT movimiento_nino_pkey PRIMARY KEY (id);


--
-- Name: municipio municipio_municipio_id_departamento_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.municipio
    ADD CONSTRAINT municipio_municipio_id_departamento_id_key UNIQUE (municipio_id, departamento_id);


--
-- Name: municipio municipio_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.municipio
    ADD CONSTRAINT municipio_pkey PRIMARY KEY (municipio_id);


--
-- Name: nino nino_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.nino
    ADD CONSTRAINT nino_pkey PRIMARY KEY (nino_id);


--
-- Name: nivel_estudio nivel_estudio_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.nivel_estudio
    ADD CONSTRAINT nivel_estudio_pkey PRIMARY KEY (nivel_estudio_id);


--
-- Name: objeto_agresor objeto_agresor_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.objeto_agresor
    ADD CONSTRAINT objeto_agresor_pkey PRIMARY KEY (objeto_agresor_id);


--
-- Name: ocupacion ocupacion_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ocupacion
    ADD CONSTRAINT ocupacion_pkey PRIMARY KEY (ocupacion_id);


--
-- Name: origen_referencia origen_referencia_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.origen_referencia
    ADD CONSTRAINT origen_referencia_codigo_key UNIQUE (codigo);


--
-- Name: origen_referencia origen_referencia_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.origen_referencia
    ADD CONSTRAINT origen_referencia_nombre_key UNIQUE (nombre);


--
-- Name: origen_referencia origen_referencia_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.origen_referencia
    ADD CONSTRAINT origen_referencia_pkey PRIMARY KEY (origen_referencia_id);


--
-- Name: padre_nino padre_nino_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.padre_nino
    ADD CONSTRAINT padre_nino_pkey PRIMARY KEY (id);


--
-- Name: pais pais_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.pais
    ADD CONSTRAINT pais_pkey PRIMARY KEY (pais_id);


--
-- Name: parentesco_acompanante parentesco_acompanante_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.parentesco_acompanante
    ADD CONSTRAINT parentesco_acompanante_nombre_key UNIQUE (nombre);


--
-- Name: parentesco_acompanante parentesco_acompanante_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.parentesco_acompanante
    ADD CONSTRAINT parentesco_acompanante_pkey PRIMARY KEY (codigo);


--
-- Name: permisos permisos_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.permisos
    ADD CONSTRAINT permisos_pkey PRIMARY KEY (id_permisos);


--
-- Name: persona_relacionada persona_relacionada_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.persona_relacionada
    ADD CONSTRAINT persona_relacionada_pkey PRIMARY KEY (id);


--
-- Name: psicologia_examen_mental psicologia_examen_mental_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_examen_mental
    ADD CONSTRAINT psicologia_examen_mental_pkey PRIMARY KEY (formulario_id);


--
-- Name: psicologia_mujer_conyuge psicologia_mujer_conyuge_formulario_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_conyuge
    ADD CONSTRAINT psicologia_mujer_conyuge_formulario_id_key UNIQUE (formulario_id);


--
-- Name: psicologia_mujer_conyuge psicologia_mujer_conyuge_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_conyuge
    ADD CONSTRAINT psicologia_mujer_conyuge_pkey PRIMARY KEY (id);


--
-- Name: psicologia_mujer_foto_hijo psicologia_mujer_foto_hijo_foto_hijos_id_nino_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijo
    ADD CONSTRAINT psicologia_mujer_foto_hijo_foto_hijos_id_nino_id_key UNIQUE (foto_hijos_id, nino_id);


--
-- Name: psicologia_mujer_foto_hijo psicologia_mujer_foto_hijo_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijo
    ADD CONSTRAINT psicologia_mujer_foto_hijo_pkey PRIMARY KEY (id);


--
-- Name: psicologia_mujer_foto_hijos psicologia_mujer_foto_hijos_formulario_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijos
    ADD CONSTRAINT psicologia_mujer_foto_hijos_formulario_id_key UNIQUE (formulario_id);


--
-- Name: psicologia_mujer_foto_hijos psicologia_mujer_foto_hijos_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijos
    ADD CONSTRAINT psicologia_mujer_foto_hijos_pkey PRIMARY KEY (id);


--
-- Name: psicologia_mujer psicologia_mujer_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer
    ADD CONSTRAINT psicologia_mujer_pkey PRIMARY KEY (formulario_id);


--
-- Name: psicologia_ninez psicologia_ninez_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_ninez
    ADD CONSTRAINT psicologia_ninez_pkey PRIMARY KEY (formulario_id);


--
-- Name: recursos recursos_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.recursos
    ADD CONSTRAINT recursos_pkey PRIMARY KEY (id_recursos);


--
-- Name: referencia_externa referencia_externa_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.referencia_externa
    ADD CONSTRAINT referencia_externa_pkey PRIMARY KEY (referencia_externa_id);


--
-- Name: referencia_interna referencia_interna_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.referencia_interna
    ADD CONSTRAINT referencia_interna_pkey PRIMARY KEY (referencia_interna_id);


--
-- Name: referencia_legal referencia_legal_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.referencia_legal
    ADD CONSTRAINT referencia_legal_pkey PRIMARY KEY (formulario_id);


--
-- Name: relacion_agresor relacion_agresor_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.relacion_agresor
    ADD CONSTRAINT relacion_agresor_codigo_key UNIQUE (codigo);


--
-- Name: relacion_agresor relacion_agresor_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.relacion_agresor
    ADD CONSTRAINT relacion_agresor_nombre_key UNIQUE (nombre);


--
-- Name: relacion_agresor relacion_agresor_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.relacion_agresor
    ADD CONSTRAINT relacion_agresor_pkey PRIMARY KEY (relacion_agresor_id);


--
-- Name: residencia residencia_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.residencia
    ADD CONSTRAINT residencia_pkey PRIMARY KEY (id_residencia);


--
-- Name: revision_registro revision_registro_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.revision_registro
    ADD CONSTRAINT revision_registro_pkey PRIMARY KEY (id);


--
-- Name: rol_permisos_por_recurso rol_permisos_por_recurso_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.rol_permisos_por_recurso
    ADD CONSTRAINT rol_permisos_por_recurso_pkey PRIMARY KEY (id_rol, id_permisos, id_recursos);


--
-- Name: rol rol_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.rol
    ADD CONSTRAINT rol_pkey PRIMARY KEY (id_rol);


--
-- Name: sesion_usuario sesion_usuario_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.sesion_usuario
    ADD CONSTRAINT sesion_usuario_pkey PRIMARY KEY (id_sesion);


--
-- Name: situacion_riesgo situacion_riesgo_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.situacion_riesgo
    ADD CONSTRAINT situacion_riesgo_pkey PRIMARY KEY (situacion_riesgo_id);


--
-- Name: situacion_socioeconomica situacion_socioeconomica_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.situacion_socioeconomica
    ADD CONSTRAINT situacion_socioeconomica_codigo_key UNIQUE (codigo);


--
-- Name: situacion_socioeconomica situacion_socioeconomica_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.situacion_socioeconomica
    ADD CONSTRAINT situacion_socioeconomica_nombre_key UNIQUE (nombre);


--
-- Name: situacion_socioeconomica situacion_socioeconomica_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.situacion_socioeconomica
    ADD CONSTRAINT situacion_socioeconomica_pkey PRIMARY KEY (situacion_socioeconomica_id);


--
-- Name: tipo_accion_evolutiva tipo_accion_evolutiva_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_accion_evolutiva
    ADD CONSTRAINT tipo_accion_evolutiva_codigo_key UNIQUE (codigo);


--
-- Name: tipo_accion_evolutiva tipo_accion_evolutiva_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_accion_evolutiva
    ADD CONSTRAINT tipo_accion_evolutiva_nombre_key UNIQUE (nombre);


--
-- Name: tipo_accion_evolutiva tipo_accion_evolutiva_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_accion_evolutiva
    ADD CONSTRAINT tipo_accion_evolutiva_pkey PRIMARY KEY (tipo_accion_evolutiva_id);


--
-- Name: tipo_categoria_residencial tipo_categoria_residencial_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_categoria_residencial
    ADD CONSTRAINT tipo_categoria_residencial_nombre_key UNIQUE (nombre);


--
-- Name: tipo_categoria_residencial tipo_categoria_residencial_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_categoria_residencial
    ADD CONSTRAINT tipo_categoria_residencial_pkey PRIMARY KEY (codigo);


--
-- Name: tipo_discapacidad tipo_discapacidad_codigo_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_discapacidad
    ADD CONSTRAINT tipo_discapacidad_codigo_key UNIQUE (codigo);


--
-- Name: tipo_discapacidad tipo_discapacidad_nombre_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_discapacidad
    ADD CONSTRAINT tipo_discapacidad_nombre_key UNIQUE (nombre);


--
-- Name: tipo_discapacidad tipo_discapacidad_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_discapacidad
    ADD CONSTRAINT tipo_discapacidad_pkey PRIMARY KEY (tipo_discapacidad_id);


--
-- Name: tipo_formulario tipo_formulario_codigo_area_id_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_formulario
    ADD CONSTRAINT tipo_formulario_codigo_area_id_key UNIQUE (codigo, area_id);


--
-- Name: tipo_formulario tipo_formulario_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_formulario
    ADD CONSTRAINT tipo_formulario_pkey PRIMARY KEY (codigo);


--
-- Name: tipo_violencia tipo_violencia_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_violencia
    ADD CONSTRAINT tipo_violencia_pkey PRIMARY KEY (tipo_violencia_id);


--
-- Name: apoyo_previo_ficha uq_apoyo_previo_ficha; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.apoyo_previo_ficha
    ADD CONSTRAINT uq_apoyo_previo_ficha UNIQUE (ficha_atencion_id);


--
-- Name: area_residencial_categoria uq_categoria_por_residencia; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.area_residencial_categoria
    ADD CONSTRAINT uq_categoria_por_residencia UNIQUE (residencia_id, categoria_codigo);


--
-- Name: documento_area uq_documento_expediente_area; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT uq_documento_expediente_area UNIQUE (id, expediente_id, area_id);


--
-- Name: documento_area uq_documento_sucesor_local; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT uq_documento_sucesor_local UNIQUE (documento_anterior_id);


--
-- Name: duracion_agresion uq_duracion_agresion_codigo; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.duracion_agresion
    ADD CONSTRAINT uq_duracion_agresion_codigo UNIQUE (codigo);


--
-- Name: duracion_agresion uq_duracion_agresion_orden; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.duracion_agresion
    ADD CONSTRAINT uq_duracion_agresion_orden UNIQUE (orden);


--
-- Name: movimiento_albergue uq_movimiento_estancia; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_albergue
    ADD CONSTRAINT uq_movimiento_estancia UNIQUE (movimiento_albergue_id, activo_albergue_id);


--
-- Name: nino uq_nino_expediente_formularios; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.nino
    ADD CONSTRAINT uq_nino_expediente_formularios UNIQUE (nino_id, expediente_id);


--
-- Name: padre_nino uq_padre_persona_nino_tipo; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.padre_nino
    ADD CONSTRAINT uq_padre_persona_nino_tipo UNIQUE (persona_id, nino_id, tipo_vinculo);


--
-- Name: usuario uq_usuario_id_empleado; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.usuario
    ADD CONSTRAINT uq_usuario_id_empleado UNIQUE (id_empleado);


--
-- Name: valor_otro_ficha_inicial uq_valor_otro_ficha; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.valor_otro_ficha_inicial
    ADD CONSTRAINT uq_valor_otro_ficha UNIQUE (seccion, campo, valor_normalizado);


--
-- Name: usuario usuario_nombre_usuario_key; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.usuario
    ADD CONSTRAINT usuario_nombre_usuario_key UNIQUE (nombre_usuario);


--
-- Name: usuario usuario_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id_usuario);


--
-- Name: valor_otro_ficha_inicial valor_otro_ficha_inicial_pkey; Type: CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.valor_otro_ficha_inicial
    ADD CONSTRAINT valor_otro_ficha_inicial_pkey PRIMARY KEY (id);


--
-- Name: idx_asignacion_empleado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX idx_asignacion_empleado ON new_horizons.asignacion_expediente USING btree (empleado_id, expediente_id, area_id);


--
-- Name: idx_autorizacion_area_estado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX idx_autorizacion_area_estado ON new_horizons.autorizacion_modificacion_ficha USING btree (area_id, estado);


--
-- Name: idx_autorizacion_ficha_estado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX idx_autorizacion_ficha_estado ON new_horizons.autorizacion_modificacion_ficha USING btree (ficha_atencion_id, estado);


--
-- Name: idx_sesion_usuario; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX idx_sesion_usuario ON new_horizons.sesion_usuario USING btree (id_usuario);


--
-- Name: idx_sesion_usuario_vigente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX idx_sesion_usuario_vigente ON new_horizons.sesion_usuario USING btree (id_usuario, expira_en) WHERE (revocado_en IS NULL);


--
-- Name: ix_agresores_ficha_relacion; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_agresores_ficha_relacion ON new_horizons.agresores_ficha_atencion USING btree (relacion_agresor_id);


--
-- Name: ix_beneficiaria_etnia; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_beneficiaria_etnia ON new_horizons.beneficiaria USING btree (etnia_id);


--
-- Name: ix_beneficiaria_nacionalidad_pais; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_beneficiaria_nacionalidad_pais ON new_horizons.beneficiaria USING btree (nacionalidad_pais_id);


--
-- Name: ix_beneficiaria_nombre; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_beneficiaria_nombre ON new_horizons.beneficiaria USING btree (lower((nombre)::text), id_beneficiaria);


--
-- Name: ix_derivacion_expediente_area; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_derivacion_expediente_area ON new_horizons.derivacion_area USING btree (expediente_id, area_id, fecha_derivacion DESC, id DESC);


--
-- Name: ix_documento_expediente_area; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_documento_expediente_area ON new_horizons.documento_area USING btree (expediente_id, area_id, cargado_en);


--
-- Name: ix_entrada_evolutiva_tipo_accion; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_entrada_evolutiva_tipo_accion ON new_horizons.entrada_evolutiva USING btree (tipo_accion_evolutiva_id, fecha_atencion);


--
-- Name: ix_entrada_expediente_area_fecha; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_entrada_expediente_area_fecha ON new_horizons.entrada_evolutiva USING btree (expediente_id, area_id, fecha_atencion);


--
-- Name: ix_evento_albergue_estancia; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_evento_albergue_estancia ON new_horizons.evento_albergue USING btree (estancia_id, id);


--
-- Name: ix_evento_albergue_fecha; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_evento_albergue_fecha ON new_horizons.evento_albergue USING btree (fecha DESC, id DESC);


--
-- Name: ix_ficha_atencion_area_estado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_atencion_area_estado ON new_horizons.ficha_atencion USING btree (area_registradora_id, estado, creado_en DESC) WHERE ((tipo)::text = 'SEGUIMIENTO'::text);


--
-- Name: ix_ficha_atencion_creador; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_atencion_creador ON new_horizons.ficha_atencion USING btree (creado_por_usuario_id);


--
-- Name: ix_ficha_atencion_expediente_tipo_fecha; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_atencion_expediente_tipo_fecha ON new_horizons.ficha_atencion USING btree (expediente_id, tipo, creado_en DESC);


--
-- Name: ix_ficha_expediente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_expediente ON new_horizons.ficha_atencion USING btree (expediente_id);


--
-- Name: ix_ficha_inicial_estado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_inicial_estado ON new_horizons.ficha_atencion USING btree (estado, id_ficha_atencion);


--
-- Name: ix_ficha_inicial_estado_migratorio; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_inicial_estado_migratorio ON new_horizons.ficha_atencion USING btree (estado_migratorio_id);


--
-- Name: ix_ficha_inicial_idioma; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_inicial_idioma ON new_horizons.ficha_atencion USING btree (idioma_atencion_id);


--
-- Name: ix_ficha_inicial_origen_referencia; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_inicial_origen_referencia ON new_horizons.ficha_atencion USING btree (origen_referencia_id);


--
-- Name: ix_ficha_social_area_coordinacion; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_ficha_social_area_coordinacion ON new_horizons.ficha_social USING btree (area_coordinacion_id);


--
-- Name: ix_formulario_expediente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_formulario_expediente ON new_horizons.formulario_area USING btree (expediente_id, tipo, fecha_atencion);


--
-- Name: ix_formulario_nino; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_formulario_nino ON new_horizons.formulario_area USING btree (nino_id, tipo, fecha_atencion) WHERE (nino_id IS NOT NULL);


--
-- Name: ix_guarderia_responsable_formulario; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_guarderia_responsable_formulario ON new_horizons.guarderia_responsable USING btree (formulario_id, id);


--
-- Name: ix_nino_expediente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_nino_expediente ON new_horizons.nino USING btree (expediente_id);


--
-- Name: ix_nino_expediente_estado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_nino_expediente_estado ON new_horizons.nino USING btree (expediente_id, activo, nino_id);


--
-- Name: ix_padre_nino_vinculo; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_padre_nino_vinculo ON new_horizons.padre_nino USING btree (nino_id, tipo_vinculo, id);


--
-- Name: ix_revision_recurso; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_revision_recurso ON new_horizons.revision_registro USING btree (tabla, registro_id, registrado_en);


--
-- Name: ix_valor_otro_ficha_etiqueta; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE INDEX ix_valor_otro_ficha_etiqueta ON new_horizons.valor_otro_ficha_inicial USING btree (etiqueta_reporteria) WHERE (etiqueta_reporteria IS NOT NULL);


--
-- Name: uq_asignacion_abierta; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_asignacion_abierta ON new_horizons.asignacion_expediente USING btree (empleado_id, expediente_id, area_id) WHERE (fecha_fin IS NULL);


--
-- Name: uq_autorizacion_area_pendiente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_autorizacion_area_pendiente ON new_horizons.autorizacion_modificacion_ficha USING btree (formulario_area_id, solicitante_usuario_id) WHERE (((estado)::text = 'PENDIENTE'::text) AND (formulario_area_id IS NOT NULL));


--
-- Name: uq_autorizacion_atencion_pendiente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_autorizacion_atencion_pendiente ON new_horizons.autorizacion_modificacion_ficha USING btree (ficha_atencion_id, solicitante_usuario_id) WHERE (((estado)::text = 'PENDIENTE'::text) AND (ficha_atencion_id IS NOT NULL));


--
-- Name: uq_coordinacion_usuario_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_coordinacion_usuario_activa ON new_horizons.coordinacion_usuario USING btree (usuario_id) WHERE (revocado_en IS NULL);


--
-- Name: uq_estancia_beneficiaria_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_estancia_beneficiaria_activa ON new_horizons.activos_albergue USING btree (beneficiaria_id) WHERE (fecha_egreso IS NULL);


--
-- Name: uq_estancia_nino_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_estancia_nino_activa ON new_horizons.estancia_nino USING btree (nino_id) WHERE (fecha_egreso IS NULL);


--
-- Name: uq_etnia_otro; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_etnia_otro ON new_horizons.etnia USING btree (es_otro) WHERE es_otro;


--
-- Name: uq_ficha_objeto_otro_activo; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ficha_objeto_otro_activo ON new_horizons.ficha_objeto_otro USING btree (ficha_atencion_id, objeto_agresor_id, descripcion) WHERE activo;


--
-- Name: uq_ficha_referencia_externa_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ficha_referencia_externa_activa ON new_horizons.ficha_referencia_recomendada USING btree (ficha_atencion_id, referencia_externa_id) WHERE (activo AND (tipo = 'EXTERNA'::text) AND (referencia_externa_id IS NOT NULL));


--
-- Name: uq_ficha_referencia_interna_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ficha_referencia_interna_activa ON new_horizons.ficha_referencia_recomendada USING btree (ficha_atencion_id, referencia_interna_id) WHERE (activo AND (tipo = 'INTERNA'::text));


--
-- Name: uq_ficha_referencia_otra_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ficha_referencia_otra_activa ON new_horizons.ficha_referencia_recomendada USING btree (ficha_atencion_id, lower(btrim(destino_atencion))) WHERE (activo AND (tipo = 'EXTERNA'::text) AND (referencia_externa_id IS NULL));


--
-- Name: uq_ficha_riesgo_otro_activo; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ficha_riesgo_otro_activo ON new_horizons.ficha_riesgo_otro USING btree (ficha_atencion_id, situacion_riesgo_id, descripcion) WHERE activo;


--
-- Name: uq_ficha_violencia_otra_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ficha_violencia_otra_activa ON new_horizons.ficha_violencia_otra USING btree (ficha_atencion_id, tipo_violencia_id, descripcion) WHERE activo;


--
-- Name: uq_foto_discapacidad_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_foto_discapacidad_activa ON new_horizons.foto_discapacidad USING btree (foto_demografica_id, tipo_discapacidad_id) WHERE activo;


--
-- Name: uq_nivel_estudio_otro; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_nivel_estudio_otro ON new_horizons.nivel_estudio USING btree (es_otro) WHERE es_otro;


--
-- Name: uq_objeto_agresor_otro; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_objeto_agresor_otro ON new_horizons.objeto_agresor USING btree (es_otro) WHERE es_otro;


--
-- Name: uq_ocupacion_otro; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_ocupacion_otro ON new_horizons.ocupacion USING btree (es_otro) WHERE es_otro;


--
-- Name: uq_persona_relacionada_dpi; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_persona_relacionada_dpi ON new_horizons.persona_relacionada USING btree (cui) WHERE ((cui IS NOT NULL) AND (btrim(cui) <> ''::text) AND (((tipo_documento)::text = 'DPI_CUI'::text) OR (tipo_documento IS NULL)));


--
-- Name: uq_situacion_riesgo_otro; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_situacion_riesgo_otro ON new_horizons.situacion_riesgo USING btree (es_otro) WHERE es_otro;


--
-- Name: uq_tipo_violencia_otro; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX uq_tipo_violencia_otro ON new_horizons.tipo_violencia USING btree (es_otro) WHERE es_otro;


--
-- Name: ux_beneficiaria_discapacidad_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX ux_beneficiaria_discapacidad_activa ON new_horizons.beneficiaria_discapacidad USING btree (beneficiaria_id, tipo_discapacidad_id) WHERE activo;


--
-- Name: ux_ficha_atencion_borrador_seguimiento_area; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX ux_ficha_atencion_borrador_seguimiento_area ON new_horizons.ficha_atencion USING btree (expediente_id, area_registradora_id) WHERE (((tipo)::text = 'SEGUIMIENTO'::text) AND ((estado)::text = 'BORRADOR'::text));


--
-- Name: ux_ficha_atencion_inicial_expediente; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX ux_ficha_atencion_inicial_expediente ON new_horizons.ficha_atencion USING btree (expediente_id) WHERE ((tipo)::text = 'INICIAL'::text);


--
-- Name: ux_ficha_motivo_consulta_activo; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX ux_ficha_motivo_consulta_activo ON new_horizons.ficha_atencion_motivo_consulta USING btree (ficha_atencion_id, motivo_consulta_id) WHERE activo;


--
-- Name: ux_ficha_situacion_socioeconomica_activa; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX ux_ficha_situacion_socioeconomica_activa ON new_horizons.ficha_atencion_situacion_socioeconomica USING btree (ficha_atencion_id, situacion_socioeconomica_id) WHERE activo;


--
-- Name: ux_nino_cui_normalizado; Type: INDEX; Schema: new_horizons; Owner: -
--

CREATE UNIQUE INDEX ux_nino_cui_normalizado ON new_horizons.nino USING btree (regexp_replace((cui)::text, '[^0-9A-Za-z]'::text, ''::text, 'g'::text)) WHERE ((cui IS NOT NULL) AND (length(btrim((cui)::text)) > 0));


--
-- Name: beneficiaria aa_geografia_normalizada; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER aa_geografia_normalizada BEFORE INSERT OR UPDATE OF pais_origen_id, departamento_origen_id, municipio_origen_id ON new_horizons.beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.normalizar_nivel_geografico();


--
-- Name: ficha_atencion_foto_demografica aa_geografia_normalizada; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER aa_geografia_normalizada BEFORE INSERT OR UPDATE OF pais_origen_id, departamento_origen_id, municipio_origen_id, pais_residencia_id, departamento_residencia_id, municipio_residencia_id ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.normalizar_nivel_geografico();


--
-- Name: residencia aa_geografia_normalizada; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER aa_geografia_normalizada BEFORE INSERT OR UPDATE OF pais_residencia_id, departamento_residencia_id, municipio_residencia_id ON new_horizons.residencia FOR EACH ROW EXECUTE FUNCTION new_horizons.normalizar_nivel_geografico();


--
-- Name: ficha_atencion aa_registrar_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER aa_registrar_confirmacion BEFORE INSERT OR UPDATE ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_transaccion_confirmacion('estado', 'CONFIRMADA');


--
-- Name: formulario_area aa_registrar_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER aa_registrar_confirmacion BEFORE INSERT OR UPDATE ON new_horizons.formulario_area FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_transaccion_confirmacion('estado_codigo', 'CONFIRMADO');


--
-- Name: tipo_formulario area_tipo_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER area_tipo_inmutable BEFORE UPDATE OF area_id ON new_horizons.tipo_formulario FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_area_tipo_formulario();


--
-- Name: acompanante_ficha_inicial auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: activos_albergue auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.activos_albergue FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_albergue('activo_albergue_id');


--
-- Name: agresor auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.agresor FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha('agresor_id', 'persona_id');


--
-- Name: agresores_ficha_atencion auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.agresores_ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha('ficha_atencion_id', 'id_agresor');


--
-- Name: apoyo_previo_ficha auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.apoyo_previo_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: area_residencial_categoria auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.area_residencial_categoria FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: asignacion_expediente auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.asignacion_expediente FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_gestion_expediente();


--
-- Name: autorizacion_modificacion_ficha auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.autorizacion_modificacion_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_gestion_expediente();


--
-- Name: beneficiaria auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: beneficiaria_discapacidad auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.beneficiaria_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: clasificacion_ocupacion auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.clasificacion_ocupacion FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: consulta_medica auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.consulta_medica FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: coordinacion_usuario auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.coordinacion_usuario FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_gestion_expediente();


--
-- Name: derivacion_area auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: documento_area auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.documento_area FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: documento_identificacion_beneficiaria auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.documento_identificacion_beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: entrada_evolutiva auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.entrada_evolutiva FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: estancia_nino auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.estancia_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: evento_albergue auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.evento_albergue FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_albergue('id');


--
-- Name: expediente auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.expediente FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_atencion auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_atencion_foto_demografica auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_atencion_motivo_consulta auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_motivo_consulta FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_atencion_objeto_agresion auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_objeto_agresion FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha('ficha_atencion_id', 'objeto_agresor_id');


--
-- Name: ficha_atencion_seccion auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_seccion FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_atencion_sit_riesgo auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_sit_riesgo FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha('ficha_atencion_id', 'situacion_riesgo_id');


--
-- Name: ficha_atencion_situacion_socioeconomica auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_situacion_socioeconomica FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_atencion_tipo_violencia auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_tipo_violencia FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_relacion_ficha('ficha_atencion_id', 'tipo_violencia_id');


--
-- Name: ficha_guarderia auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_guarderia FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_legal auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_objeto_otro auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_referencia_recomendada auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_referencia_recomendada FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_riesgo_otro auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_social auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_social FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: ficha_violencia_otra auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: formulario_area auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.formulario_area FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: foto_categoria_residencial auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: foto_discapacidad auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.foto_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: guarderia_responsable auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: movimiento_albergue auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR DELETE OR UPDATE ON new_horizons.movimiento_albergue FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_albergue('movimiento_albergue_id');


--
-- Name: movimiento_nino auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.movimiento_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: nino auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.nino FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: padre_nino auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.padre_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: persona_relacionada auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: psicologia_examen_mental auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_examen_mental FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: psicologia_mujer auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: psicologia_mujer_conyuge auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer_conyuge FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: psicologia_mujer_foto_hijo auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijo FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: psicologia_mujer_foto_hijos auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijos FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: psicologia_ninez auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.psicologia_ninez FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: referencia_legal auditoria; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria AFTER INSERT OR UPDATE ON new_horizons.referencia_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar();


--
-- Name: usuario auditoria_estado_usuario; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER auditoria_estado_usuario AFTER INSERT OR UPDATE OF activo ON new_horizons.usuario FOR EACH ROW EXECUTE FUNCTION new_horizons.auditar_estado_usuario();


--
-- Name: entrada_evolutiva autoria_entrada; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER autoria_entrada BEFORE INSERT OR UPDATE ON new_horizons.entrada_evolutiva FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_autoria_entrada();


--
-- Name: persona_relacionada bloquear_identidad_responsable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER bloquear_identidad_responsable BEFORE INSERT OR UPDATE OF cui, tipo_documento ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.bloquear_identidad_dpi();


--
-- Name: clasificacion_ocupacion clasificacion_valida; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER clasificacion_valida BEFORE INSERT OR UPDATE ON new_horizons.clasificacion_ocupacion FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_clasificacion_ocupacion();


--
-- Name: ficha_atencion clasificar_edad_inicial; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER clasificar_edad_inicial BEFORE INSERT OR UPDATE OF estado ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.clasificar_edad_ficha_inicial();


--
-- Name: psicologia_mujer_foto_hijos confirmacion_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER confirmacion_inmutable BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijos FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_confirmacion_foto_hijos();


--
-- Name: ficha_atencion creador_no_se_elimina; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER creador_no_se_elimina BEFORE UPDATE OF creado_por_usuario_id ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_creador_ficha();


--
-- Name: ficha_atencion creador_obligatorio; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER creador_obligatorio BEFORE INSERT ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_creador_ficha_nueva();


--
-- Name: formulario_area detalle_obligatorio; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER detalle_obligatorio AFTER INSERT OR UPDATE ON new_horizons.formulario_area DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_formulario();


--
-- Name: estancia_nino estancia_infantil; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER estancia_infantil BEFORE INSERT OR UPDATE ON new_horizons.estancia_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_estancia_nino();


--
-- Name: psicologia_examen_mental examen_tipo; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER examen_tipo BEFORE INSERT OR UPDATE ON new_horizons.psicologia_examen_mental FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_examen();


--
-- Name: formulario_area firma_del_formulario; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER firma_del_formulario AFTER INSERT OR UPDATE ON new_horizons.formulario_area DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_firma();


--
-- Name: ficha_atencion foto_inicial_completa_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER foto_inicial_completa_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_inicial_completa();


--
-- Name: ficha_atencion_foto_demografica foto_inicial_completa_correccion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER foto_inicial_completa_correccion AFTER UPDATE ON new_horizons.ficha_atencion_foto_demografica DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_inicial_completa();


--
-- Name: nino genero_nino_nuevo; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER genero_nino_nuevo BEFORE INSERT OR UPDATE OF genero ON new_horizons.nino FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_genero_nino_nuevo();


--
-- Name: ficha_atencion geografia_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER geografia_confirmacion BEFORE INSERT OR UPDATE OF estado ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_geografia_ficha_confirmada();


--
-- Name: ficha_atencion_foto_demografica geografia_foto_cambio; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER geografia_foto_cambio AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion_foto_demografica DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_geografia_foto_confirmada();


--
-- Name: ficha_atencion geografia_foto_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER geografia_foto_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_geografia_foto_confirmada();


--
-- Name: area_residencial_categoria identidad_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON new_horizons.area_residencial_categoria FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_identidad_categoria_residencial('residencia_id');


--
-- Name: foto_categoria_residencial identidad_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER identidad_inmutable BEFORE UPDATE ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_identidad_categoria_residencial('foto_demografica_id');


--
-- Name: guarderia_responsable identidad_responsable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER identidad_responsable BEFORE INSERT OR UPDATE ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_identidad_responsable_guarderia();


--
-- Name: documento_area local_documento_reglas; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER local_documento_reglas BEFORE INSERT OR UPDATE ON new_horizons.documento_area FOR EACH ROW EXECUTE FUNCTION new_horizons.local_proteger_documento();


--
-- Name: ficha_atencion_foto_demografica municipio_origen_foto_institucional; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER municipio_origen_foto_institucional BEFORE INSERT OR UPDATE OF municipio_origen_id ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_municipio_origen();


--
-- Name: beneficiaria municipio_origen_institucional; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER municipio_origen_institucional BEFORE INSERT OR UPDATE OF pais_origen_id, departamento_origen_id, municipio_origen_id ON new_horizons.beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_municipio_origen();


--
-- Name: entrada_evolutiva origen_area_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_area_inmutable BEFORE UPDATE ON new_horizons.entrada_evolutiva FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_entrada_area();


--
-- Name: derivacion_area origen_directo_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_directo_inmutable BEFORE UPDATE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_directo_area();


--
-- Name: documento_area origen_directo_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_directo_inmutable BEFORE UPDATE ON new_horizons.documento_area FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_directo_area();


--
-- Name: consulta_medica origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.consulta_medica FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: ficha_atencion_foto_demografica origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_foto_demografica();


--
-- Name: ficha_guarderia origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.ficha_guarderia FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: ficha_legal origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.ficha_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: ficha_social origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.ficha_social FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: guarderia_responsable origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: padre_nino origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.padre_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen_padre_nino();


--
-- Name: psicologia_examen_mental origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.psicologia_examen_mental FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: psicologia_mujer origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.psicologia_mujer FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: psicologia_ninez origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.psicologia_ninez FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: referencia_legal origen_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER origen_inmutable BEFORE UPDATE ON new_horizons.referencia_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_origen();


--
-- Name: ficha_referencia_recomendada preparar_referencia; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER preparar_referencia BEFORE INSERT OR UPDATE ON new_horizons.ficha_referencia_recomendada FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_referencia_ficha();


--
-- Name: formulario_area proteger_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_cabecera BEFORE UPDATE ON new_horizons.formulario_area FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_cabecera();


--
-- Name: nino proteger_expediente_fotografia; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_expediente_fotografia BEFORE UPDATE OF expediente_id ON new_horizons.nino FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_expediente_nino_fotografiado();


--
-- Name: apoyo_previo_ficha proteger_ficha; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_ficha BEFORE UPDATE ON new_horizons.apoyo_previo_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_ficha_apoyo();


--
-- Name: expediente proteger_identidad_expediente; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_identidad_expediente BEFORE UPDATE ON new_horizons.expediente FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_identidad_expediente();


--
-- Name: etnia proteger_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.etnia FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_otro_demografico();


--
-- Name: nivel_estudio proteger_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.nivel_estudio FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_otro_demografico();


--
-- Name: objeto_agresor proteger_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.objeto_agresor FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_marca_otro();


--
-- Name: ocupacion proteger_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.ocupacion FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_otro_demografico();


--
-- Name: situacion_riesgo proteger_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.situacion_riesgo FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_marca_otro();


--
-- Name: tipo_violencia proteger_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER proteger_otro BEFORE UPDATE OF es_otro ON new_horizons.tipo_violencia FOR EACH ROW EXECUTE FUNCTION new_horizons.proteger_marca_otro();


--
-- Name: ficha_referencia_recomendada referencias_externas_cambio; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER referencias_externas_cambio AFTER INSERT OR UPDATE ON new_horizons.ficha_referencia_recomendada DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_referencias_externas_ficha();


--
-- Name: ficha_atencion referencias_externas_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER referencias_externas_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_referencias_externas_ficha();


--
-- Name: ficha_objeto_otro registrar_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otro AFTER INSERT OR UPDATE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otro_estructurado();


--
-- Name: ficha_riesgo_otro registrar_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otro AFTER INSERT OR UPDATE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otro_estructurado();


--
-- Name: ficha_violencia_otra registrar_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otro AFTER INSERT OR UPDATE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otro_estructurado();


--
-- Name: foto_discapacidad registrar_otro; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otro AFTER INSERT OR UPDATE ON new_horizons.foto_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otro_estructurado();


--
-- Name: ficha_atencion registrar_otro_periodo; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otro_periodo AFTER INSERT OR UPDATE OF detalle_otra_duracion_agresion ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_existentes();


--
-- Name: documento_identificacion_beneficiaria registrar_otro_tipo_documento; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otro_tipo_documento AFTER INSERT OR UPDATE OF tipo_documento, otro_tipo_documento ON new_horizons.documento_identificacion_beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otro_tipo_documento_beneficiaria();


--
-- Name: agresores_ficha_atencion registrar_otros_agresor; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otros_agresor AFTER INSERT OR UPDATE OF otro_tipo_documento_atencion, detalle_otra_relacion ON new_horizons.agresores_ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_existentes();


--
-- Name: ficha_atencion_foto_demografica registrar_otros_demograficos; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otros_demograficos AFTER INSERT OR UPDATE OF etnia_otra, nivel_estudio_otro ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_demograficos();


--
-- Name: foto_categoria_residencial registrar_otros_residencia; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER registrar_otros_residencia AFTER INSERT OR UPDATE OF categoria_codigo, detalle ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.registrar_otros_existentes();


--
-- Name: revision_registro revision_inmutable; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER revision_inmutable BEFORE DELETE OR UPDATE ON new_horizons.revision_registro FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: acompanante_ficha_inicial sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.acompanante_ficha_inicial FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: agresor sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.agresor FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: agresores_ficha_atencion sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.agresores_ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: apoyo_previo_ficha sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.apoyo_previo_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: area_residencial_categoria sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.area_residencial_categoria FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: asignacion_expediente sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.asignacion_expediente FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: autorizacion_modificacion_ficha sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.autorizacion_modificacion_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: beneficiaria sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: beneficiaria_discapacidad sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.beneficiaria_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: clasificacion_ocupacion sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.clasificacion_ocupacion FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: consulta_medica sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.consulta_medica FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: coordinacion_usuario sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.coordinacion_usuario FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: derivacion_area sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: documento_area sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.documento_area FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: documento_identificacion_beneficiaria sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.documento_identificacion_beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: entrada_evolutiva sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.entrada_evolutiva FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: estancia_nino sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.estancia_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: expediente sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.expediente FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_foto_demografica sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_motivo_consulta sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_motivo_consulta FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_objeto_agresion sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_objeto_agresion FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_seccion sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_seccion FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_sit_riesgo sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_sit_riesgo FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_situacion_socioeconomica sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_situacion_socioeconomica FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_atencion_tipo_violencia sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_atencion_tipo_violencia FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_guarderia sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_guarderia FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_legal sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_objeto_otro sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_referencia_recomendada sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_referencia_recomendada FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_riesgo_otro sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_social sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_social FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: ficha_violencia_otra sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: formulario_area sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.formulario_area FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: foto_categoria_residencial sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: foto_discapacidad sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.foto_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: guarderia_responsable sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: movimiento_nino sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.movimiento_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: nino sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.nino FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: padre_nino sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.padre_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: persona_relacionada sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: psicologia_examen_mental sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_examen_mental FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: psicologia_mujer sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: psicologia_mujer_conyuge sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer_conyuge FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: psicologia_mujer_foto_hijo sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer_foto_hijo FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: psicologia_mujer_foto_hijos sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_mujer_foto_hijos FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: psicologia_ninez sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.psicologia_ninez FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: referencia_legal sin_borrado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sin_borrado BEFORE DELETE ON new_horizons.referencia_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.impedir_borrado();


--
-- Name: agresores_ficha_atencion sincronizar_agresor_confirmado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sincronizar_agresor_confirmado AFTER INSERT OR UPDATE ON new_horizons.agresores_ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.sincronizar_agresor_al_guardar_relacion();


--
-- Name: ficha_atencion sincronizar_agresores_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER sincronizar_agresores_confirmacion AFTER UPDATE OF estado ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.sincronizar_agresores_al_confirmar();


--
-- Name: acompanante_ficha_inicial validar_acompanante; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_acompanante BEFORE INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_acompanante_inicial();


--
-- Name: ficha_atencion validar_acompanante_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER validar_acompanante_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_acompanante_al_confirmar();


--
-- Name: acompanante_ficha_inicial validar_acompanante_confirmado; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER validar_acompanante_confirmado AFTER INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_acompanante_al_confirmar();


--
-- Name: apoyo_previo_ficha validar_apoyo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER validar_apoyo_detalle AFTER INSERT OR UPDATE ON new_horizons.apoyo_previo_ficha DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_apoyo_previo_confirmado();


--
-- Name: ficha_atencion validar_apoyo_ficha; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER validar_apoyo_ficha AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_apoyo_previo_confirmado();


--
-- Name: autorizacion_modificacion_ficha validar_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_autorizacion BEFORE INSERT OR UPDATE ON new_horizons.autorizacion_modificacion_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_autorizacion_ficha();


--
-- Name: psicologia_mujer_conyuge validar_conyuge; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_conyuge BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer_conyuge FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_conyuge_psicologia();


--
-- Name: foto_discapacidad validar_discapacidad; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_discapacidad BEFORE INSERT OR UPDATE ON new_horizons.foto_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_discapacidad();


--
-- Name: psicologia_mujer_foto_hijo validar_expediente; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_expediente BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer_foto_hijo FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_hijo_psicologia();


--
-- Name: acompanante_ficha_inicial validar_nombre_borrador; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_nombre_borrador BEFORE INSERT OR UPDATE ON new_horizons.acompanante_ficha_inicial FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_nombre_acompanante_borrador();


--
-- Name: ficha_atencion validar_ocupacion_confirmacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE CONSTRAINT TRIGGER validar_ocupacion_confirmacion AFTER INSERT OR UPDATE ON new_horizons.ficha_atencion DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_al_confirmar();


--
-- Name: ficha_atencion_foto_demografica validar_ocupacion_otra; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_ocupacion_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_foto_ocupacion_otra();


--
-- Name: ficha_objeto_otro validar_otra; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_detalle_otra_categoria('objeto_agresor_id');


--
-- Name: ficha_riesgo_otro validar_otra; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_detalle_otra_categoria('situacion_riesgo_id');


--
-- Name: ficha_violencia_otra validar_otra; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_otra BEFORE INSERT OR UPDATE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_detalle_otra_categoria('tipo_violencia_id');


--
-- Name: consulta_medica validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.consulta_medica FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: ficha_guarderia validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.ficha_guarderia FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: ficha_legal validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.ficha_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: ficha_social validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.ficha_social FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: psicologia_mujer validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.psicologia_mujer FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: psicologia_ninez validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.psicologia_ninez FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: referencia_legal validar_tipo_detalle; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER validar_tipo_detalle BEFORE INSERT OR UPDATE ON new_horizons.referencia_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_tipo_detalle_area();


--
-- Name: consulta_medica version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.consulta_medica FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: ficha_guarderia version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.ficha_guarderia FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: ficha_legal version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.ficha_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: ficha_social version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.ficha_social FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: guarderia_responsable version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: psicologia_examen_mental version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.psicologia_examen_mental FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: psicologia_mujer version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.psicologia_mujer FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: psicologia_ninez version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.psicologia_ninez FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: referencia_legal version_cabecera; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER version_cabecera AFTER INSERT OR UPDATE ON new_horizons.referencia_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.tocar_cabecera();


--
-- Name: acompanante_ficha_inicial versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.acompanante_ficha_inicial FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: apoyo_previo_ficha versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.apoyo_previo_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: area_residencial_categoria versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.area_residencial_categoria FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: beneficiaria versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: beneficiaria_discapacidad versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.beneficiaria_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: clasificacion_ocupacion versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.clasificacion_ocupacion FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: derivacion_area versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.derivacion_area FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: documento_identificacion_beneficiaria versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.documento_identificacion_beneficiaria FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: entrada_evolutiva versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.entrada_evolutiva FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: expediente versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.expediente FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_atencion versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_atencion_foto_demografica versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_atencion_motivo_consulta versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_atencion_motivo_consulta FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_atencion_seccion versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_atencion_seccion FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_atencion_situacion_socioeconomica versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_atencion_situacion_socioeconomica FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_objeto_otro versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_referencia_recomendada versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_referencia_recomendada FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_riesgo_otro versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: ficha_violencia_otra versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: formulario_area versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.formulario_area FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: foto_categoria_residencial versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: foto_discapacidad versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.foto_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: nino versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.nino FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: padre_nino versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.padre_nino FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: persona_relacionada versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: psicologia_mujer_conyuge versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.psicologia_mujer_conyuge FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: psicologia_mujer_foto_hijo versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.psicologia_mujer_foto_hijo FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: psicologia_mujer_foto_hijos versionar; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER versionar BEFORE UPDATE ON new_horizons.psicologia_mujer_foto_hijos FOR EACH ROW EXECUTE FUNCTION new_horizons.preparar_version();


--
-- Name: persona_relacionada vincular_responsables; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER vincular_responsables AFTER INSERT OR UPDATE OF cui, tipo_documento ON new_horizons.persona_relacionada FOR EACH ROW EXECUTE FUNCTION new_horizons.vincular_responsables_identidad();


--
-- Name: acompanante_ficha_inicial zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.acompanante_ficha_inicial FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: agresores_ficha_atencion zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.agresores_ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: apoyo_previo_ficha zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.apoyo_previo_ficha FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: consulta_medica zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.consulta_medica FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: ficha_atencion zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE DELETE OR UPDATE ON new_horizons.ficha_atencion FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'cabecera_atencion');


--
-- Name: ficha_atencion_foto_demografica zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_foto_demografica FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_atencion_motivo_consulta zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_motivo_consulta FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_atencion_objeto_agresion zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_objeto_agresion FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_atencion_seccion zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_seccion FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_atencion_sit_riesgo zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_sit_riesgo FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_atencion_situacion_socioeconomica zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_situacion_socioeconomica FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_atencion_tipo_violencia zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_atencion_tipo_violencia FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_guarderia zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_guarderia FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: ficha_legal zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: ficha_objeto_otro zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_objeto_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_referencia_recomendada zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_referencia_recomendada FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_riesgo_otro zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_riesgo_otro FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: ficha_social zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_social FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: ficha_violencia_otra zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.ficha_violencia_otra FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'atencion');


--
-- Name: formulario_area zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE DELETE OR UPDATE ON new_horizons.formulario_area FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'cabecera_area');


--
-- Name: foto_categoria_residencial zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.foto_categoria_residencial FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'categoria_foto');


--
-- Name: foto_discapacidad zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.foto_discapacidad FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('ATENCION', 'categoria_foto');


--
-- Name: guarderia_responsable zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.guarderia_responsable FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: psicologia_examen_mental zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.psicologia_examen_mental FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: psicologia_mujer zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.psicologia_mujer FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: psicologia_mujer_conyuge zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.psicologia_mujer_conyuge FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: psicologia_mujer_foto_hijo zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.psicologia_mujer_foto_hijo FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'foto_hijo');


--
-- Name: psicologia_mujer_foto_hijos zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.psicologia_mujer_foto_hijos FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: psicologia_ninez zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.psicologia_ninez FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: referencia_legal zz_autorizacion; Type: TRIGGER; Schema: new_horizons; Owner: -
--

CREATE TRIGGER zz_autorizacion BEFORE INSERT OR DELETE OR UPDATE ON new_horizons.referencia_legal FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_autorizacion_ficha('AREA', 'area');


--
-- Name: acompanante_ficha_inicial acompanante_ficha_inicial_ficha_atencion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.acompanante_ficha_inicial
    ADD CONSTRAINT acompanante_ficha_inicial_ficha_atencion_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: acompanante_ficha_inicial acompanante_ficha_inicial_parentesco_codigo_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.acompanante_ficha_inicial
    ADD CONSTRAINT acompanante_ficha_inicial_parentesco_codigo_fkey FOREIGN KEY (parentesco_codigo) REFERENCES new_horizons.parentesco_acompanante(codigo);


--
-- Name: acompanante_ficha_inicial acompanante_ficha_inicial_persona_relacionada_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.acompanante_ficha_inicial
    ADD CONSTRAINT acompanante_ficha_inicial_persona_relacionada_id_fkey FOREIGN KEY (persona_relacionada_id) REFERENCES new_horizons.persona_relacionada(id);


--
-- Name: agresor agresor_persona_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresor
    ADD CONSTRAINT agresor_persona_id_fkey FOREIGN KEY (persona_id) REFERENCES new_horizons.persona_relacionada(id);


--
-- Name: agresores_ficha_atencion agresores_ficha_inicial_relacion_agresor_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresores_ficha_atencion
    ADD CONSTRAINT agresores_ficha_inicial_relacion_agresor_id_fkey FOREIGN KEY (relacion_agresor_id) REFERENCES new_horizons.relacion_agresor(relacion_agresor_id);


--
-- Name: apoyo_previo_ficha apoyo_previo_ficha_ficha_atencion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.apoyo_previo_ficha
    ADD CONSTRAINT apoyo_previo_ficha_ficha_atencion_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: area_residencial_categoria area_residencial_categoria_categoria_codigo_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.area_residencial_categoria
    ADD CONSTRAINT area_residencial_categoria_categoria_codigo_fkey FOREIGN KEY (categoria_codigo) REFERENCES new_horizons.tipo_categoria_residencial(codigo);


--
-- Name: area_residencial_categoria area_residencial_categoria_residencia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.area_residencial_categoria
    ADD CONSTRAINT area_residencial_categoria_residencia_id_fkey FOREIGN KEY (residencia_id) REFERENCES new_horizons.residencia(id_residencia);


--
-- Name: autorizacion_modificacion_ficha autorizacion_modificacion_ficha_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT autorizacion_modificacion_ficha_area_id_fkey FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: autorizacion_modificacion_ficha autorizacion_modificacion_ficha_formulario_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT autorizacion_modificacion_ficha_formulario_area_id_fkey FOREIGN KEY (formulario_area_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: autorizacion_modificacion_ficha autorizacion_modificacion_ficha_resuelto_por_usuario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT autorizacion_modificacion_ficha_resuelto_por_usuario_id_fkey FOREIGN KEY (resuelto_por_usuario_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: autorizacion_modificacion_ficha autorizacion_modificacion_ficha_revocado_por_usuario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT autorizacion_modificacion_ficha_revocado_por_usuario_id_fkey FOREIGN KEY (revocado_por_usuario_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: autorizacion_modificacion_ficha autorizacion_modificacion_ficha_solicitante_usuario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT autorizacion_modificacion_ficha_solicitante_usuario_id_fkey FOREIGN KEY (solicitante_usuario_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: beneficiaria_discapacidad beneficiaria_discapacidad_beneficiaria_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria_discapacidad
    ADD CONSTRAINT beneficiaria_discapacidad_beneficiaria_id_fkey FOREIGN KEY (beneficiaria_id) REFERENCES new_horizons.beneficiaria(id_beneficiaria);


--
-- Name: beneficiaria_discapacidad beneficiaria_discapacidad_tipo_discapacidad_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria_discapacidad
    ADD CONSTRAINT beneficiaria_discapacidad_tipo_discapacidad_id_fkey FOREIGN KEY (tipo_discapacidad_id) REFERENCES new_horizons.tipo_discapacidad(tipo_discapacidad_id);


--
-- Name: beneficiaria beneficiaria_etnia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT beneficiaria_etnia_id_fkey FOREIGN KEY (etnia_id) REFERENCES new_horizons.etnia(etnia_id);


--
-- Name: beneficiaria beneficiaria_nacionalidad_pais_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT beneficiaria_nacionalidad_pais_id_fkey FOREIGN KEY (nacionalidad_pais_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: clasificacion_ocupacion clasificacion_ocupacion_ocupacion_canonica_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.clasificacion_ocupacion
    ADD CONSTRAINT clasificacion_ocupacion_ocupacion_canonica_id_fkey FOREIGN KEY (ocupacion_canonica_id) REFERENCES new_horizons.ocupacion(ocupacion_id);


--
-- Name: clasificacion_ocupacion clasificacion_ocupacion_ocupacion_original_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.clasificacion_ocupacion
    ADD CONSTRAINT clasificacion_ocupacion_ocupacion_original_id_fkey FOREIGN KEY (ocupacion_original_id) REFERENCES new_horizons.ocupacion(ocupacion_id);


--
-- Name: consulta_medica consulta_medica_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.consulta_medica
    ADD CONSTRAINT consulta_medica_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: coordinacion_usuario coordinacion_usuario_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.coordinacion_usuario
    ADD CONSTRAINT coordinacion_usuario_area_id_fkey FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: coordinacion_usuario coordinacion_usuario_asignado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.coordinacion_usuario
    ADD CONSTRAINT coordinacion_usuario_asignado_por_fkey FOREIGN KEY (asignado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: coordinacion_usuario coordinacion_usuario_usuario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.coordinacion_usuario
    ADD CONSTRAINT coordinacion_usuario_usuario_id_fkey FOREIGN KEY (usuario_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: derivacion_area derivacion_area_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.derivacion_area
    ADD CONSTRAINT derivacion_area_area_id_fkey FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: derivacion_area derivacion_area_expediente_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.derivacion_area
    ADD CONSTRAINT derivacion_area_expediente_id_fkey FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: derivacion_area derivacion_area_referencia_externa_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.derivacion_area
    ADD CONSTRAINT derivacion_area_referencia_externa_id_fkey FOREIGN KEY (referencia_externa_id) REFERENCES new_horizons.referencia_externa(referencia_externa_id);


--
-- Name: derivacion_area derivacion_area_referencia_interna_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.derivacion_area
    ADD CONSTRAINT derivacion_area_referencia_interna_id_fkey FOREIGN KEY (referencia_interna_id) REFERENCES new_horizons.referencia_interna(referencia_interna_id);


--
-- Name: derivacion_area derivacion_area_registrado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.derivacion_area
    ADD CONSTRAINT derivacion_area_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: documento_area documento_area_anulado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_anulado_por_fkey FOREIGN KEY (anulado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: documento_area documento_area_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_area_id_fkey FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: documento_area documento_area_cargado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_cargado_por_fkey FOREIGN KEY (cargado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: documento_area documento_area_documento_anterior_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_documento_anterior_id_fkey FOREIGN KEY (documento_anterior_id) REFERENCES new_horizons.documento_area(id);


--
-- Name: documento_area documento_area_expediente_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT documento_area_expediente_id_fkey FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: documento_identificacion_beneficiaria documento_identificacion_beneficiaria_beneficiaria_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_identificacion_beneficiaria
    ADD CONSTRAINT documento_identificacion_beneficiaria_beneficiaria_id_fkey FOREIGN KEY (beneficiaria_id) REFERENCES new_horizons.beneficiaria(id_beneficiaria);


--
-- Name: documento_identificacion_beneficiaria documento_identificacion_beneficiaria_pais_emisor_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_identificacion_beneficiaria
    ADD CONSTRAINT documento_identificacion_beneficiaria_pais_emisor_id_fkey FOREIGN KEY (pais_emisor_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: entrada_evolutiva entrada_evolutiva_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_area_id_fkey FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: entrada_evolutiva entrada_evolutiva_capturado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_capturado_por_fkey FOREIGN KEY (capturado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: entrada_evolutiva entrada_evolutiva_expediente_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_expediente_id_fkey FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: entrada_evolutiva entrada_evolutiva_profesional_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_profesional_id_fkey FOREIGN KEY (profesional_id) REFERENCES new_horizons.empleado(id_empleado);


--
-- Name: entrada_evolutiva entrada_evolutiva_tipo_accion_evolutiva_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT entrada_evolutiva_tipo_accion_evolutiva_id_fkey FOREIGN KEY (tipo_accion_evolutiva_id) REFERENCES new_horizons.tipo_accion_evolutiva(tipo_accion_evolutiva_id);


--
-- Name: estancia_nino estancia_nino_activo_albergue_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estancia_nino
    ADD CONSTRAINT estancia_nino_activo_albergue_id_fkey FOREIGN KEY (activo_albergue_id) REFERENCES new_horizons.activos_albergue(activo_albergue_id);


--
-- Name: estancia_nino estancia_nino_nino_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estancia_nino
    ADD CONSTRAINT estancia_nino_nino_id_fkey FOREIGN KEY (nino_id) REFERENCES new_horizons.nino(nino_id);


--
-- Name: estancia_nino estancia_nino_registrado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.estancia_nino
    ADD CONSTRAINT estancia_nino_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: evento_albergue evento_albergue_estancia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.evento_albergue
    ADD CONSTRAINT evento_albergue_estancia_id_fkey FOREIGN KEY (estancia_id) REFERENCES new_horizons.activos_albergue(activo_albergue_id);


--
-- Name: evento_albergue evento_albergue_movimiento_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.evento_albergue
    ADD CONSTRAINT evento_albergue_movimiento_id_fkey FOREIGN KEY (movimiento_id) REFERENCES new_horizons.movimiento_albergue(movimiento_albergue_id);


--
-- Name: evento_albergue evento_albergue_nino_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.evento_albergue
    ADD CONSTRAINT evento_albergue_nino_id_fkey FOREIGN KEY (nino_id) REFERENCES new_horizons.nino(nino_id);


--
-- Name: evento_albergue evento_albergue_registrado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.evento_albergue
    ADD CONSTRAINT evento_albergue_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: expediente expediente_beneficiaria_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.expediente
    ADD CONSTRAINT expediente_beneficiaria_id_fkey FOREIGN KEY (beneficiaria_id) REFERENCES new_horizons.beneficiaria(id_beneficiaria);


--
-- Name: ficha_atencion ficha_atencion_area_registradora_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT ficha_atencion_area_registradora_id_fkey FOREIGN KEY (area_registradora_id) REFERENCES new_horizons.area(id_area);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_estado_civil_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_estado_civil_id_fkey FOREIGN KEY (estado_civil_id) REFERENCES new_horizons.estado_civil(estado_civil_id);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_etnia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_etnia_id_fkey FOREIGN KEY (etnia_id) REFERENCES new_horizons.etnia(etnia_id);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_ficha_atencion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_ficha_atencion_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_nacionalidad_pais_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_nacionalidad_pais_id_fkey FOREIGN KEY (nacionalidad_pais_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_nivel_estudio_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_nivel_estudio_id_fkey FOREIGN KEY (nivel_estudio_id) REFERENCES new_horizons.nivel_estudio(nivel_estudio_id);


--
-- Name: ficha_atencion_foto_demografica ficha_atencion_foto_demografica_ocupacion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT ficha_atencion_foto_demografica_ocupacion_id_fkey FOREIGN KEY (ocupacion_id) REFERENCES new_horizons.ocupacion(ocupacion_id);


--
-- Name: ficha_guarderia ficha_guarderia_escolaridad_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_guarderia
    ADD CONSTRAINT ficha_guarderia_escolaridad_id_fkey FOREIGN KEY (escolaridad_id) REFERENCES new_horizons.nivel_estudio(nivel_estudio_id);


--
-- Name: ficha_guarderia ficha_guarderia_etnia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_guarderia
    ADD CONSTRAINT ficha_guarderia_etnia_id_fkey FOREIGN KEY (etnia_id) REFERENCES new_horizons.etnia(etnia_id);


--
-- Name: ficha_guarderia ficha_guarderia_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_guarderia
    ADD CONSTRAINT ficha_guarderia_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: ficha_atencion ficha_inicial_estado_migratorio_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT ficha_inicial_estado_migratorio_id_fkey FOREIGN KEY (estado_migratorio_id) REFERENCES new_horizons.estado_migratorio(estado_migratorio_id);


--
-- Name: ficha_atencion ficha_inicial_idioma_atencion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT ficha_inicial_idioma_atencion_id_fkey FOREIGN KEY (idioma_atencion_id) REFERENCES new_horizons.idioma_atencion(idioma_atencion_id);


--
-- Name: ficha_atencion_motivo_consulta ficha_inicial_motivo_consulta_ficha_inicial_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_motivo_consulta
    ADD CONSTRAINT ficha_inicial_motivo_consulta_ficha_inicial_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_atencion_motivo_consulta ficha_inicial_motivo_consulta_motivo_consulta_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_motivo_consulta
    ADD CONSTRAINT ficha_inicial_motivo_consulta_motivo_consulta_id_fkey FOREIGN KEY (motivo_consulta_id) REFERENCES new_horizons.motivo_consulta(motivo_consulta_id);


--
-- Name: ficha_atencion_objeto_agresion ficha_inicial_objeto_agresion_ficha_inicial_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_objeto_agresion
    ADD CONSTRAINT ficha_inicial_objeto_agresion_ficha_inicial_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_atencion_objeto_agresion ficha_inicial_objeto_agresion_objeto_agresor_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_objeto_agresion
    ADD CONSTRAINT ficha_inicial_objeto_agresion_objeto_agresor_id_fkey FOREIGN KEY (objeto_agresor_id) REFERENCES new_horizons.objeto_agresor(objeto_agresor_id);


--
-- Name: ficha_atencion ficha_inicial_origen_referencia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT ficha_inicial_origen_referencia_id_fkey FOREIGN KEY (origen_referencia_id) REFERENCES new_horizons.origen_referencia(origen_referencia_id);


--
-- Name: ficha_atencion_seccion ficha_inicial_seccion_ficha_inicial_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_seccion
    ADD CONSTRAINT ficha_inicial_seccion_ficha_inicial_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_atencion_situacion_socioeconomica ficha_inicial_situacion_socioe_situacion_socioeconomica_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_situacion_socioeconomica
    ADD CONSTRAINT ficha_inicial_situacion_socioe_situacion_socioeconomica_id_fkey FOREIGN KEY (situacion_socioeconomica_id) REFERENCES new_horizons.situacion_socioeconomica(situacion_socioeconomica_id);


--
-- Name: ficha_atencion_situacion_socioeconomica ficha_inicial_situacion_socioeconomica_ficha_inicial_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_situacion_socioeconomica
    ADD CONSTRAINT ficha_inicial_situacion_socioeconomica_ficha_inicial_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_legal ficha_legal_demandado_agresor_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_legal
    ADD CONSTRAINT ficha_legal_demandado_agresor_id_fkey FOREIGN KEY (demandado_agresor_id) REFERENCES new_horizons.agresor(agresor_id);


--
-- Name: ficha_legal ficha_legal_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_legal
    ADD CONSTRAINT ficha_legal_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: ficha_objeto_otro ficha_objeto_otro_ficha_atencion_id_objeto_agresor_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_objeto_otro
    ADD CONSTRAINT ficha_objeto_otro_ficha_atencion_id_objeto_agresor_id_fkey FOREIGN KEY (ficha_atencion_id, objeto_agresor_id) REFERENCES new_horizons.ficha_atencion_objeto_agresion(ficha_atencion_id, objeto_agresor_id);


--
-- Name: ficha_referencia_recomendada ficha_referencia_recomendada_ficha_atencion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_referencia_recomendada
    ADD CONSTRAINT ficha_referencia_recomendada_ficha_atencion_id_fkey FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_referencia_recomendada ficha_referencia_recomendada_referencia_externa_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_referencia_recomendada
    ADD CONSTRAINT ficha_referencia_recomendada_referencia_externa_id_fkey FOREIGN KEY (referencia_externa_id) REFERENCES new_horizons.referencia_externa(referencia_externa_id);


--
-- Name: ficha_referencia_recomendada ficha_referencia_recomendada_referencia_interna_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_referencia_recomendada
    ADD CONSTRAINT ficha_referencia_recomendada_referencia_interna_id_fkey FOREIGN KEY (referencia_interna_id) REFERENCES new_horizons.referencia_interna(referencia_interna_id);


--
-- Name: ficha_riesgo_otro ficha_riesgo_otro_ficha_atencion_id_situacion_riesgo_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_riesgo_otro
    ADD CONSTRAINT ficha_riesgo_otro_ficha_atencion_id_situacion_riesgo_id_fkey FOREIGN KEY (ficha_atencion_id, situacion_riesgo_id) REFERENCES new_horizons.ficha_atencion_sit_riesgo(ficha_atencion_id, situacion_riesgo_id);


--
-- Name: ficha_social ficha_social_area_coordinacion_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_social
    ADD CONSTRAINT ficha_social_area_coordinacion_id_fkey FOREIGN KEY (area_coordinacion_id) REFERENCES new_horizons.area(id_area);


--
-- Name: ficha_social ficha_social_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_social
    ADD CONSTRAINT ficha_social_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: ficha_violencia_otra ficha_violencia_otra_ficha_atencion_id_tipo_violencia_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_violencia_otra
    ADD CONSTRAINT ficha_violencia_otra_ficha_atencion_id_tipo_violencia_id_fkey FOREIGN KEY (ficha_atencion_id, tipo_violencia_id) REFERENCES new_horizons.ficha_atencion_tipo_violencia(ficha_atencion_id, tipo_violencia_id);


--
-- Name: departamento fk_12_departamento; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.departamento
    ADD CONSTRAINT fk_12_departamento FOREIGN KEY (pais_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: municipio fk_13_municipio; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.municipio
    ADD CONSTRAINT fk_13_municipio FOREIGN KEY (departamento_id) REFERENCES new_horizons.departamento(departamento_id);


--
-- Name: empleado fk_19_empleado; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.empleado
    ADD CONSTRAINT fk_19_empleado FOREIGN KEY (supervisor) REFERENCES new_horizons.empleado(id_empleado);


--
-- Name: empleado fk_20_empleado; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.empleado
    ADD CONSTRAINT fk_20_empleado FOREIGN KEY (rol_id) REFERENCES new_horizons.rol(id_rol);


--
-- Name: activos_albergue fk_22_activos_albergue; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.activos_albergue
    ADD CONSTRAINT fk_22_activos_albergue FOREIGN KEY (beneficiaria_id) REFERENCES new_horizons.beneficiaria(id_beneficiaria);


--
-- Name: rol_permisos_por_recurso fk_24_rol_permisos_por_recurso; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.rol_permisos_por_recurso
    ADD CONSTRAINT fk_24_rol_permisos_por_recurso FOREIGN KEY (id_rol) REFERENCES new_horizons.rol(id_rol);


--
-- Name: rol_permisos_por_recurso fk_25_rol_permisos_por_recurso; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.rol_permisos_por_recurso
    ADD CONSTRAINT fk_25_rol_permisos_por_recurso FOREIGN KEY (id_permisos) REFERENCES new_horizons.permisos(id_permisos);


--
-- Name: rol_permisos_por_recurso fk_26_rol_permisos_por_recurso; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.rol_permisos_por_recurso
    ADD CONSTRAINT fk_26_rol_permisos_por_recurso FOREIGN KEY (id_recursos) REFERENCES new_horizons.recursos(id_recursos);


--
-- Name: movimiento_albergue fk_27_movimiento_albergue; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_albergue
    ADD CONSTRAINT fk_27_movimiento_albergue FOREIGN KEY (activo_albergue_id) REFERENCES new_horizons.activos_albergue(activo_albergue_id);


--
-- Name: rol fk_28_rol; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.rol
    ADD CONSTRAINT fk_28_rol FOREIGN KEY (id_area) REFERENCES new_horizons.area(id_area);


--
-- Name: usuario fk_29_usuario; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.usuario
    ADD CONSTRAINT fk_29_usuario FOREIGN KEY (id_empleado) REFERENCES new_horizons.empleado(id_empleado);


--
-- Name: ficha_atencion fk_34_ficha_inicial; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT fk_34_ficha_inicial FOREIGN KEY (empleado_id) REFERENCES new_horizons.empleado(id_empleado);


--
-- Name: ficha_atencion fk_35_ficha_inicial; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT fk_35_ficha_inicial FOREIGN KEY (duracion_agresion_id) REFERENCES new_horizons.duracion_agresion(duracion_agresion_id);


--
-- Name: ficha_atencion_tipo_violencia fk_37_ficha_inicial_tipo_violencia; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_tipo_violencia
    ADD CONSTRAINT fk_37_ficha_inicial_tipo_violencia FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: ficha_atencion_tipo_violencia fk_38_ficha_inicial_tipo_violencia; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_tipo_violencia
    ADD CONSTRAINT fk_38_ficha_inicial_tipo_violencia FOREIGN KEY (tipo_violencia_id) REFERENCES new_horizons.tipo_violencia(tipo_violencia_id);


--
-- Name: ficha_atencion_sit_riesgo fk_39_ficha_inicial_sit_riesgo; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_sit_riesgo
    ADD CONSTRAINT fk_39_ficha_inicial_sit_riesgo FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: beneficiaria fk_3_beneficiaria; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_3_beneficiaria FOREIGN KEY (lugar_ocupacion_id) REFERENCES new_horizons.lugar_ocupacion(lugar_ocupacion_id);


--
-- Name: ficha_atencion_sit_riesgo fk_40_ficha_inicial_sit_riesgo; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_sit_riesgo
    ADD CONSTRAINT fk_40_ficha_inicial_sit_riesgo FOREIGN KEY (situacion_riesgo_id) REFERENCES new_horizons.situacion_riesgo(situacion_riesgo_id);


--
-- Name: beneficiaria fk_4_beneficiaria; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_4_beneficiaria FOREIGN KEY (estado_civil_id) REFERENCES new_horizons.estado_civil(estado_civil_id);


--
-- Name: agresores_ficha_atencion fk_51_agresores_ficha_inicial; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresores_ficha_atencion
    ADD CONSTRAINT fk_51_agresores_ficha_inicial FOREIGN KEY (id_agresor) REFERENCES new_horizons.agresor(agresor_id);


--
-- Name: agresores_ficha_atencion fk_52_agresores_ficha_inicial; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.agresores_ficha_atencion
    ADD CONSTRAINT fk_52_agresores_ficha_inicial FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: beneficiaria fk_5_beneficiaria; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_5_beneficiaria FOREIGN KEY (ocupacion_id) REFERENCES new_horizons.ocupacion(ocupacion_id);


--
-- Name: beneficiaria fk_6_beneficiaria; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_6_beneficiaria FOREIGN KEY (nivel_estudio_id) REFERENCES new_horizons.nivel_estudio(nivel_estudio_id);


--
-- Name: beneficiaria fk_7_beneficiaria; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_7_beneficiaria FOREIGN KEY (residencia_id) REFERENCES new_horizons.residencia(id_residencia);


--
-- Name: asignacion_expediente fk_asignacion_area; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.asignacion_expediente
    ADD CONSTRAINT fk_asignacion_area FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: asignacion_expediente fk_asignacion_empleado; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.asignacion_expediente
    ADD CONSTRAINT fk_asignacion_empleado FOREIGN KEY (empleado_id) REFERENCES new_horizons.empleado(id_empleado);


--
-- Name: asignacion_expediente fk_asignacion_expediente; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.asignacion_expediente
    ADD CONSTRAINT fk_asignacion_expediente FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: asignacion_expediente fk_asignacion_usuario_asignador; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.asignacion_expediente
    ADD CONSTRAINT fk_asignacion_usuario_asignador FOREIGN KEY (asignado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: autorizacion_modificacion_ficha fk_autorizacion_ficha_atencion; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.autorizacion_modificacion_ficha
    ADD CONSTRAINT fk_autorizacion_ficha_atencion FOREIGN KEY (ficha_atencion_id) REFERENCES new_horizons.ficha_atencion(id_ficha_atencion);


--
-- Name: beneficiaria fk_ben_depto_origen_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_ben_depto_origen_nivel FOREIGN KEY (departamento_origen_id) REFERENCES new_horizons.departamento(departamento_id);


--
-- Name: beneficiaria fk_ben_municipio_origen_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_ben_municipio_origen_nivel FOREIGN KEY (municipio_origen_id) REFERENCES new_horizons.municipio(municipio_id);


--
-- Name: beneficiaria fk_ben_pais_origen_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.beneficiaria
    ADD CONSTRAINT fk_ben_pais_origen_nivel FOREIGN KEY (pais_origen_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: documento_area fk_documento_previo_expediente_area; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.documento_area
    ADD CONSTRAINT fk_documento_previo_expediente_area FOREIGN KEY (documento_anterior_id, expediente_id, area_id) REFERENCES new_horizons.documento_area(id, expediente_id, area_id);


--
-- Name: entrada_evolutiva fk_entrada_nino_expediente; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.entrada_evolutiva
    ADD CONSTRAINT fk_entrada_nino_expediente FOREIGN KEY (nino_id, expediente_id) REFERENCES new_horizons.nino(nino_id, expediente_id);


--
-- Name: evento_albergue fk_evento_movimiento_misma_estancia; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.evento_albergue
    ADD CONSTRAINT fk_evento_movimiento_misma_estancia FOREIGN KEY (movimiento_id, estancia_id) REFERENCES new_horizons.movimiento_albergue(movimiento_albergue_id, activo_albergue_id);


--
-- Name: ficha_atencion fk_ficha_atencion_usuario_creador; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT fk_ficha_atencion_usuario_creador FOREIGN KEY (creado_por_usuario_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: ficha_atencion fk_ficha_expediente; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion
    ADD CONSTRAINT fk_ficha_expediente FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: formulario_area fk_firma; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT fk_firma FOREIGN KEY (firma_documento_id) REFERENCES new_horizons.documento_area(id);


--
-- Name: ficha_atencion_foto_demografica fk_foto_depto_origen_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT fk_foto_depto_origen_nivel FOREIGN KEY (departamento_origen_id) REFERENCES new_horizons.departamento(departamento_id);


--
-- Name: ficha_atencion_foto_demografica fk_foto_depto_res_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT fk_foto_depto_res_nivel FOREIGN KEY (departamento_residencia_id) REFERENCES new_horizons.departamento(departamento_id);


--
-- Name: ficha_atencion_foto_demografica fk_foto_municipio_origen_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT fk_foto_municipio_origen_nivel FOREIGN KEY (municipio_origen_id) REFERENCES new_horizons.municipio(municipio_id);


--
-- Name: ficha_atencion_foto_demografica fk_foto_municipio_res_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT fk_foto_municipio_res_nivel FOREIGN KEY (municipio_residencia_id) REFERENCES new_horizons.municipio(municipio_id);


--
-- Name: ficha_atencion_foto_demografica fk_foto_pais_origen_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT fk_foto_pais_origen_nivel FOREIGN KEY (pais_origen_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: ficha_atencion_foto_demografica fk_foto_pais_res_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.ficha_atencion_foto_demografica
    ADD CONSTRAINT fk_foto_pais_res_nivel FOREIGN KEY (pais_residencia_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: nino fk_nino_expediente; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.nino
    ADD CONSTRAINT fk_nino_expediente FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: residencia fk_res_depto_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.residencia
    ADD CONSTRAINT fk_res_depto_nivel FOREIGN KEY (departamento_residencia_id) REFERENCES new_horizons.departamento(departamento_id);


--
-- Name: residencia fk_res_municipio_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.residencia
    ADD CONSTRAINT fk_res_municipio_nivel FOREIGN KEY (municipio_residencia_id) REFERENCES new_horizons.municipio(municipio_id);


--
-- Name: residencia fk_res_pais_nivel; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.residencia
    ADD CONSTRAINT fk_res_pais_nivel FOREIGN KEY (pais_residencia_id) REFERENCES new_horizons.pais(pais_id);


--
-- Name: usuario fk_usuario_desactivado_por; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.usuario
    ADD CONSTRAINT fk_usuario_desactivado_por FOREIGN KEY (desactivado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: formulario_area formulario_area_capturado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_capturado_por_fkey FOREIGN KEY (capturado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: formulario_area formulario_area_estado_codigo_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_estado_codigo_fkey FOREIGN KEY (estado_codigo) REFERENCES new_horizons.estado_formulario(codigo);


--
-- Name: formulario_area formulario_area_expediente_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_expediente_id_fkey FOREIGN KEY (expediente_id) REFERENCES new_horizons.expediente(id_expediente);


--
-- Name: formulario_area formulario_area_nino_id_expediente_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_nino_id_expediente_id_fkey FOREIGN KEY (nino_id, expediente_id) REFERENCES new_horizons.nino(nino_id, expediente_id);


--
-- Name: formulario_area formulario_area_profesional_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_profesional_id_fkey FOREIGN KEY (profesional_id) REFERENCES new_horizons.empleado(id_empleado);


--
-- Name: formulario_area formulario_area_tipo_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.formulario_area
    ADD CONSTRAINT formulario_area_tipo_fkey FOREIGN KEY (tipo) REFERENCES new_horizons.tipo_formulario(codigo);


--
-- Name: foto_categoria_residencial foto_categoria_residencial_categoria_codigo_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_categoria_residencial
    ADD CONSTRAINT foto_categoria_residencial_categoria_codigo_fkey FOREIGN KEY (categoria_codigo) REFERENCES new_horizons.tipo_categoria_residencial(codigo);


--
-- Name: foto_categoria_residencial foto_categoria_residencial_foto_demografica_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_categoria_residencial
    ADD CONSTRAINT foto_categoria_residencial_foto_demografica_id_fkey FOREIGN KEY (foto_demografica_id) REFERENCES new_horizons.ficha_atencion_foto_demografica(id);


--
-- Name: foto_discapacidad foto_discapacidad_foto_demografica_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_discapacidad
    ADD CONSTRAINT foto_discapacidad_foto_demografica_id_fkey FOREIGN KEY (foto_demografica_id) REFERENCES new_horizons.ficha_atencion_foto_demografica(id);


--
-- Name: foto_discapacidad foto_discapacidad_tipo_discapacidad_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.foto_discapacidad
    ADD CONSTRAINT foto_discapacidad_tipo_discapacidad_id_fkey FOREIGN KEY (tipo_discapacidad_id) REFERENCES new_horizons.tipo_discapacidad(tipo_discapacidad_id);


--
-- Name: guarderia_responsable guarderia_responsable_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.guarderia_responsable
    ADD CONSTRAINT guarderia_responsable_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.ficha_guarderia(formulario_id);


--
-- Name: guarderia_responsable guarderia_responsable_persona_relacionada_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.guarderia_responsable
    ADD CONSTRAINT guarderia_responsable_persona_relacionada_id_fkey FOREIGN KEY (persona_relacionada_id) REFERENCES new_horizons.persona_relacionada(id);


--
-- Name: movimiento_albergue movimiento_albergue_usuario_asignado_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_albergue
    ADD CONSTRAINT movimiento_albergue_usuario_asignado_id_fkey FOREIGN KEY (usuario_asignado_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: movimiento_nino movimiento_nino_estancia_nino_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_nino
    ADD CONSTRAINT movimiento_nino_estancia_nino_id_fkey FOREIGN KEY (estancia_nino_id) REFERENCES new_horizons.estancia_nino(id);


--
-- Name: movimiento_nino movimiento_nino_registrado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.movimiento_nino
    ADD CONSTRAINT movimiento_nino_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: padre_nino padre_nino_nino_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.padre_nino
    ADD CONSTRAINT padre_nino_nino_id_fkey FOREIGN KEY (nino_id) REFERENCES new_horizons.nino(nino_id);


--
-- Name: padre_nino padre_nino_persona_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.padre_nino
    ADD CONSTRAINT padre_nino_persona_id_fkey FOREIGN KEY (persona_id) REFERENCES new_horizons.persona_relacionada(id);


--
-- Name: psicologia_examen_mental psicologia_examen_mental_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_examen_mental
    ADD CONSTRAINT psicologia_examen_mental_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: psicologia_mujer_conyuge psicologia_mujer_conyuge_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_conyuge
    ADD CONSTRAINT psicologia_mujer_conyuge_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.psicologia_mujer(formulario_id);


--
-- Name: psicologia_mujer_conyuge psicologia_mujer_conyuge_persona_relacionada_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_conyuge
    ADD CONSTRAINT psicologia_mujer_conyuge_persona_relacionada_id_fkey FOREIGN KEY (persona_relacionada_id) REFERENCES new_horizons.persona_relacionada(id);


--
-- Name: psicologia_mujer psicologia_mujer_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer
    ADD CONSTRAINT psicologia_mujer_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: psicologia_mujer_foto_hijo psicologia_mujer_foto_hijo_foto_hijos_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijo
    ADD CONSTRAINT psicologia_mujer_foto_hijo_foto_hijos_id_fkey FOREIGN KEY (foto_hijos_id) REFERENCES new_horizons.psicologia_mujer_foto_hijos(id);


--
-- Name: psicologia_mujer_foto_hijo psicologia_mujer_foto_hijo_nino_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijo
    ADD CONSTRAINT psicologia_mujer_foto_hijo_nino_id_fkey FOREIGN KEY (nino_id) REFERENCES new_horizons.nino(nino_id);


--
-- Name: psicologia_mujer_foto_hijos psicologia_mujer_foto_hijos_confirmado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijos
    ADD CONSTRAINT psicologia_mujer_foto_hijos_confirmado_por_fkey FOREIGN KEY (confirmado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: psicologia_mujer_foto_hijos psicologia_mujer_foto_hijos_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_mujer_foto_hijos
    ADD CONSTRAINT psicologia_mujer_foto_hijos_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.psicologia_mujer(formulario_id);


--
-- Name: psicologia_ninez psicologia_ninez_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.psicologia_ninez
    ADD CONSTRAINT psicologia_ninez_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: referencia_legal referencia_legal_formulario_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.referencia_legal
    ADD CONSTRAINT referencia_legal_formulario_id_fkey FOREIGN KEY (formulario_id) REFERENCES new_horizons.formulario_area(id);


--
-- Name: revision_registro revision_registro_actor_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.revision_registro
    ADD CONSTRAINT revision_registro_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: sesion_usuario sesion_usuario_id_usuario_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.sesion_usuario
    ADD CONSTRAINT sesion_usuario_id_usuario_fkey FOREIGN KEY (id_usuario) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: tipo_formulario tipo_formulario_area_id_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.tipo_formulario
    ADD CONSTRAINT tipo_formulario_area_id_fkey FOREIGN KEY (area_id) REFERENCES new_horizons.area(id_area);


--
-- Name: usuario usuario_desactivado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.usuario
    ADD CONSTRAINT usuario_desactivado_por_fkey FOREIGN KEY (desactivado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: valor_otro_ficha_inicial valor_otro_ficha_inicial_actualizado_por_fkey; Type: FK CONSTRAINT; Schema: new_horizons; Owner: -
--

ALTER TABLE ONLY new_horizons.valor_otro_ficha_inicial
    ADD CONSTRAINT valor_otro_ficha_inicial_actualizado_por_fkey FOREIGN KEY (actualizado_por) REFERENCES new_horizons.usuario(id_usuario);


--
-- Name: FUNCTION confirmar_foto_hijos_psicologia(p_formulario bigint); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.confirmar_foto_hijos_psicologia(p_formulario bigint) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_acciones_primera_atencion_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_acciones_primera_atencion_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_demografia_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_demografia_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_gestacion_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_gestacion_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_hijos_categoria_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_hijos_categoria_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_hijos_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_hijos_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_mujeres_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_mujeres_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_mujeres_por_tipo_periodo(inicio date, fin_exclusivo date, tipo_ficha text); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_mujeres_por_tipo_periodo(inicio date, fin_exclusivo date, tipo_ficha text) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_ocupacion_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_ocupacion_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION reporteria_primera_atencion_periodo(inicio date, fin_exclusivo date); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.reporteria_primera_atencion_periodo(inicio date, fin_exclusivo date) FROM PUBLIC;


--
-- Name: FUNCTION resolver_jerarquia_geografica(p_pais bigint, p_departamento bigint, p_municipio bigint); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.resolver_jerarquia_geografica(p_pais bigint, p_departamento bigint, p_municipio bigint) FROM PUBLIC;


--
-- Name: FUNCTION sincronizar_agresor_ficha(p_agresor bigint, p_ficha bigint); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.sincronizar_agresor_ficha(p_agresor bigint, p_ficha bigint) FROM PUBLIC;


--
-- Name: FUNCTION verificar_permiso_modificacion_ficha(p_tipo text, p_id bigint); Type: ACL; Schema: new_horizons; Owner: -
--

REVOKE ALL ON FUNCTION new_horizons.verificar_permiso_modificacion_ficha(p_tipo text, p_id bigint) FROM PUBLIC;


--
-- PostgreSQL database dump complete
--


