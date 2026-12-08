-- La firma se genera a partir de la cuenta de sesión en la primera confirmación.
BEGIN;

ALTER TABLE new_horizons.ficha_atencion
  ADD COLUMN firmado_por_usuario_id bigint REFERENCES new_horizons.usuario(id_usuario),
  ADD COLUMN firmado_en timestamptz,
  ADD CHECK ((firmado_por_usuario_id IS NULL) = (firmado_en IS NULL));

ALTER TABLE new_horizons.formulario_area
  ADD COLUMN firmado_por_usuario_id bigint REFERENCES new_horizons.usuario(id_usuario),
  ADD COLUMN firmado_en timestamptz,
  ADD CHECK ((firmado_por_usuario_id IS NULL) = (firmado_en IS NULL));

CREATE FUNCTION new_horizons.firmar_al_confirmar_por_cuenta() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
DECLARE
  estado_anterior text;
  estado_nuevo text := to_jsonb(NEW)->>TG_ARGV[0];
  actor bigint;
BEGIN
  IF TG_OP='UPDATE' THEN
    estado_anterior := to_jsonb(OLD)->>TG_ARGV[0];
    IF (NEW.firmado_por_usuario_id,NEW.firmado_en)
       IS DISTINCT FROM (OLD.firmado_por_usuario_id,OLD.firmado_en) THEN
      RAISE EXCEPTION 'La firma original no se modifica' USING ERRCODE='42501';
    END IF;
    IF (to_jsonb(NEW)->>'firma_documento_id') IS DISTINCT FROM (to_jsonb(OLD)->>'firma_documento_id') THEN
      RAISE EXCEPTION 'La firma se registra por cuenta' USING ERRCODE='23514';
    END IF;
  ELSE
    IF NEW.firmado_por_usuario_id IS NOT NULL OR NEW.firmado_en IS NOT NULL THEN
      RAISE EXCEPTION 'La firma la genera el servidor' USING ERRCODE='42501';
    END IF;
    IF to_jsonb(NEW)->>'firma_documento_id' IS NOT NULL THEN
      RAISE EXCEPTION 'La firma se registra por cuenta' USING ERRCODE='23514';
    END IF;
  END IF;

  IF estado_nuevo=TG_ARGV[1] AND estado_anterior IS DISTINCT FROM estado_nuevo
     AND NEW.firmado_por_usuario_id IS NULL THEN
    actor := nullif(current_setting('new_horizons.actor_id',true),'')::bigint;
    IF NOT EXISTS (SELECT 1 FROM new_horizons.usuario u WHERE u.id_usuario=actor AND u.activo) THEN
      RAISE EXCEPTION 'La firma exige una cuenta activa' USING ERRCODE='42501';
    END IF;
    NEW.firmado_por_usuario_id := actor;
    NEW.firmado_en := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER firma_por_cuenta BEFORE INSERT OR UPDATE ON new_horizons.ficha_atencion
  FOR EACH ROW EXECUTE FUNCTION new_horizons.firmar_al_confirmar_por_cuenta('estado','CONFIRMADA');
CREATE TRIGGER firma_por_cuenta BEFORE INSERT OR UPDATE ON new_horizons.formulario_area
  FOR EACH ROW EXECUTE FUNCTION new_horizons.firmar_al_confirmar_por_cuenta('estado_codigo','CONFIRMADO');

COMMIT;
