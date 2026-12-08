BEGIN;

-- No se depuran registros históricos durante el despliegue.
LOCK TABLE new_horizons.beneficiaria, new_horizons.expediente,
  new_horizons.ficha_atencion IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM new_horizons.beneficiaria b
    WHERE NOT EXISTS (
      SELECT 1 FROM new_horizons.expediente e
      JOIN new_horizons.ficha_atencion f ON f.expediente_id=e.id_expediente
      WHERE e.beneficiaria_id=b.id_beneficiaria
        AND f.tipo='INICIAL' AND f.estado IN ('BORRADOR','CONFIRMADA')
    )
  ) THEN
    RAISE EXCEPTION 'Existen beneficiarias sin ficha inicial vigente; se requiere conciliación';
  END IF;
END $$;

-- Permiso interno por fila y transacción. Un parámetro de sesión no habilita DELETE.
CREATE TABLE new_horizons.permiso_interno_descarte (
  transaccion xid8 NOT NULL,
  tabla name NOT NULL,
  columna name NOT NULL,
  valor bigint NOT NULL,
  PRIMARY KEY (transaccion, tabla, columna, valor)
);
REVOKE ALL ON new_horizons.permiso_interno_descarte FROM PUBLIC;

CREATE OR REPLACE FUNCTION new_horizons.impedir_borrado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF TG_OP='DELETE' AND TG_TABLE_SCHEMA='new_horizons' AND EXISTS (
    SELECT 1 FROM new_horizons.permiso_interno_descarte p
    WHERE p.transaccion=pg_current_xact_id_if_assigned()
      AND p.tabla=TG_TABLE_NAME AND to_jsonb(OLD)->>p.columna=p.valor::text
  ) THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Borrado fisico no permitido';
END $$;

-- Solo se invoca desde el disparador de descarte. Las tablas y columnas
-- proceden de la lista cerrada del procedimiento.
CREATE FUNCTION new_horizons.eliminar_filas_descarte(p_tabla name, p_columna name, p_valor bigint)
RETURNS void LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF p_valor IS NULL THEN RETURN; END IF;
  INSERT INTO new_horizons.permiso_interno_descarte
    VALUES (pg_current_xact_id(),p_tabla,p_columna,p_valor);
  EXECUTE format('DELETE FROM new_horizons.%I WHERE %I=$1',p_tabla,p_columna) USING p_valor;
END $$;
REVOKE ALL ON FUNCTION new_horizons.eliminar_filas_descarte(name,name,bigint) FROM PUBLIC;

CREATE FUNCTION new_horizons.purgar_inicial_descartada()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  actor bigint := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
  ficha bigint := OLD.id_ficha_atencion;
  persona new_horizons.beneficiaria%ROWTYPE;
  hijo bigint;
  foto bigint;
  revision bigint;
  tabla name;
BEGIN
  IF TG_RELID <> 'new_horizons.ficha_atencion'::regclass OR TG_OP <> 'UPDATE'
     OR OLD.tipo <> 'INICIAL' OR NEW.tipo <> 'INICIAL' OR NEW.estado <> 'DESCARTADA'
     OR NEW.id_ficha_atencion IS DISTINCT FROM ficha THEN
    RAISE EXCEPTION 'Transición inválida para el descarte inicial' USING ERRCODE='23514';
  END IF;
  IF OLD.estado <> 'BORRADOR' OR OLD.confirmada_en IS NOT NULL OR NEW.confirmada_en IS NOT NULL
     OR NEW.confirmacion_transaccion IS NOT NULL THEN
    RAISE EXCEPTION 'Solo se elimina una ficha inicial nunca confirmada' USING ERRCODE='23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM new_horizons.revision_registro r
    WHERE r.tabla IN ('ficha_atencion','ficha_inicial') AND r.registro_id=ficha::text
      AND 'CONFIRMADA' IN (r.anterior->>'estado',r.nuevo->>'estado')
  ) THEN
    RAISE EXCEPTION 'La auditoría registra una confirmación anterior' USING ERRCODE='23514';
  END IF;
  IF actor IS NULL OR actor IS DISTINCT FROM OLD.creado_por_usuario_id OR NOT EXISTS (
    SELECT 1 FROM new_horizons.usuario WHERE id_usuario=actor AND activo
  ) THEN
    RAISE EXCEPTION 'El descarte manual requiere a la persona creadora activa' USING ERRCODE='42501';
  END IF;
  PERFORM 1 FROM new_horizons.expediente WHERE id_expediente=OLD.expediente_id FOR UPDATE;
  SELECT b.* INTO STRICT persona FROM new_horizons.beneficiaria b
    JOIN new_horizons.expediente e ON e.beneficiaria_id=b.id_beneficiaria
    WHERE e.id_expediente=OLD.expediente_id FOR UPDATE OF b;

  -- Los vínculos externos inesperados quedan protegidos por sus claves foráneas.
  FOR foto IN SELECT id FROM new_horizons.ficha_atencion_foto_demografica
      WHERE ficha_atencion_id=ficha
  LOOP
    PERFORM new_horizons.eliminar_filas_descarte('foto_categoria_residencial','foto_demografica_id',foto);
    PERFORM new_horizons.eliminar_filas_descarte('foto_discapacidad','foto_demografica_id',foto);
  END LOOP;
  FOREACH tabla IN ARRAY ARRAY[
    'ficha_violencia_otra','ficha_objeto_otro','ficha_riesgo_otro',
    'ficha_atencion_seccion','ficha_atencion_foto_demografica','acompanante_ficha_inicial',
    'agresores_ficha_atencion','ficha_atencion_tipo_violencia','ficha_atencion_objeto_agresion',
    'ficha_atencion_sit_riesgo','ficha_atencion_motivo_consulta',
    'ficha_atencion_situacion_socioeconomica','apoyo_previo_ficha','ficha_referencia_recomendada'
  ] LOOP
    PERFORM new_horizons.eliminar_filas_descarte(tabla,'ficha_atencion_id',ficha);
  END LOOP;
  FOR hijo IN SELECT nino_id FROM new_horizons.nino WHERE expediente_id=OLD.expediente_id FOR UPDATE
  LOOP
    PERFORM new_horizons.eliminar_filas_descarte('padre_nino','nino_id',hijo);
  END LOOP;
  PERFORM new_horizons.eliminar_filas_descarte('nino','expediente_id',OLD.expediente_id);
  PERFORM new_horizons.eliminar_filas_descarte('ficha_atencion','id_ficha_atencion',ficha);
  PERFORM new_horizons.eliminar_filas_descarte('expediente','id_expediente',OLD.expediente_id);
  PERFORM new_horizons.eliminar_filas_descarte('beneficiaria_discapacidad','beneficiaria_id',persona.id_beneficiaria);
  PERFORM new_horizons.eliminar_filas_descarte('documento_identificacion_beneficiaria','beneficiaria_id',persona.id_beneficiaria);
  PERFORM new_horizons.eliminar_filas_descarte('beneficiaria','id_beneficiaria',persona.id_beneficiaria);

  -- Una residencia u ocupación compartida conserva los datos de otros perfiles.
  PERFORM 1 FROM new_horizons.residencia WHERE id_residencia=persona.residencia_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.beneficiaria WHERE residencia_id=persona.residencia_id) THEN
    PERFORM new_horizons.eliminar_filas_descarte('area_residencial_categoria','residencia_id',persona.residencia_id);
    PERFORM new_horizons.eliminar_filas_descarte('residencia','id_residencia',persona.residencia_id);
  END IF;
  PERFORM 1 FROM new_horizons.lugar_ocupacion WHERE lugar_ocupacion_id=persona.lugar_ocupacion_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.beneficiaria WHERE lugar_ocupacion_id=persona.lugar_ocupacion_id) THEN
    PERFORM new_horizons.eliminar_filas_descarte('lugar_ocupacion','lugar_ocupacion_id',persona.lugar_ocupacion_id);
  END IF;

  FOR revision IN
    SELECT r.id FROM new_horizons.revision_registro r
    WHERE EXISTS (
      SELECT 1 FROM new_horizons.permiso_interno_descarte p
      WHERE p.transaccion=pg_current_xact_id()
        AND (p.tabla=r.tabla OR
          (r.tabla LIKE 'ficha_inicial%' AND replace(r.tabla,'ficha_inicial','ficha_atencion')=p.tabla)
          OR (r.tabla='agresores_ficha_inicial' AND p.tabla='agresores_ficha_atencion'))
        AND (r.anterior->>p.columna=p.valor::text OR r.nuevo->>p.columna=p.valor::text
          OR (p.columna='ficha_atencion_id' AND p.valor::text IN (
            r.anterior->>'ficha_inicial_id',r.nuevo->>'ficha_inicial_id',
            r.anterior->>'id_ficha_inicial',r.nuevo->>'id_ficha_inicial'))
          OR (p.tabla='ficha_atencion' AND r.registro_id=p.valor::text))
    )
  LOOP
    PERFORM new_horizons.eliminar_filas_descarte('revision_registro','id',revision);
  END LOOP;
  INSERT INTO new_horizons.revision_registro(tabla,registro_id,operacion,nuevo,actor_id)
    VALUES ('ficha_atencion',ficha::text,'DELETE',
      jsonb_build_object('nombre_beneficiaria',persona.nombre,
        'creado_en',OLD.creado_en,'creado_por_usuario_id',OLD.creado_por_usuario_id),
      actor);
  -- registrado_en registra la fecha de eliminación.
  DELETE FROM new_horizons.permiso_interno_descarte WHERE transaccion=pg_current_xact_id();
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION new_horizons.purgar_inicial_descartada() FROM PUBLIC;

CREATE TRIGGER zz_purgar_inicial_descartada AFTER UPDATE ON new_horizons.ficha_atencion
  FOR EACH ROW WHEN (OLD.estado IS DISTINCT FROM NEW.estado
    AND NEW.estado='DESCARTADA' AND NEW.tipo='INICIAL')
  EXECUTE FUNCTION new_horizons.purgar_inicial_descartada();

-- Las tres altas se completan en la misma transacción.
CREATE FUNCTION new_horizons.exigir_inicial_para_beneficiaria()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM new_horizons.beneficiaria WHERE id_beneficiaria=NEW.id_beneficiaria)
     AND NOT EXISTS (
       SELECT 1 FROM new_horizons.expediente e
       JOIN new_horizons.ficha_atencion f ON f.expediente_id=e.id_expediente
       WHERE e.beneficiaria_id=NEW.id_beneficiaria
         AND f.tipo='INICIAL' AND f.estado IN ('BORRADOR','CONFIRMADA')
     ) THEN
    RAISE EXCEPTION 'La beneficiaria requiere una ficha inicial' USING ERRCODE='23514';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER exigir_inicial_al_alta AFTER INSERT ON new_horizons.beneficiaria
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION new_horizons.exigir_inicial_para_beneficiaria();

CREATE FUNCTION new_horizons.validar_ingreso_atencion()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE destino bigint;
BEGIN
  IF TG_TABLE_NAME='ficha_atencion' THEN
    IF TG_OP='UPDATE' AND (NEW.expediente_id,NEW.tipo) IS DISTINCT FROM (OLD.expediente_id,OLD.tipo) THEN
      RAISE EXCEPTION 'No se permite trasladar ni cambiar el tipo de ficha' USING ERRCODE='23514';
    END IF;
    IF NEW.tipo='INICIAL' THEN
      IF TG_OP='INSERT' AND NEW.estado='DESCARTADA' THEN
        RAISE EXCEPTION 'El descarte exige un borrador existente' USING ERRCODE='23514';
      END IF;
      RETURN NEW;
    END IF;
  END IF;
  IF TG_TABLE_NAME='activos_albergue' THEN
    SELECT id_expediente INTO destino FROM new_horizons.expediente WHERE beneficiaria_id=NEW.beneficiaria_id;
  ELSE
    destino := NEW.expediente_id;
  END IF;
  PERFORM 1 FROM new_horizons.ficha_atencion
    WHERE expediente_id=destino AND tipo='INICIAL' AND estado='CONFIRMADA' FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'La atención requiere una ficha inicial confirmada' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE tabla name;
BEGIN
  FOREACH tabla IN ARRAY ARRAY['ficha_atencion','formulario_area','documento_area',
    'entrada_evolutiva','activos_albergue','derivacion_area']
  LOOP
    EXECUTE format('CREATE TRIGGER validar_ingreso_atencion BEFORE INSERT OR UPDATE ON new_horizons.%I
      FOR EACH ROW EXECUTE FUNCTION new_horizons.validar_ingreso_atencion()',tabla);
  END LOOP;
END $$;

COMMIT;
