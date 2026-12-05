BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo Psicología',true);
DO $$
DECLARE expediente bigint; area bigint; formulario bigint; biologico bigint; legal bigint;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  SELECT area_id INTO STRICT area FROM new_horizons.tipo_formulario WHERE codigo='PSICOLOGIA_NINEZ';
  INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES (expediente,100,area,'PSICOLOGIA_NINEZ','BORRADOR',clock_timestamp(),1,1) RETURNING id INTO formulario;
  INSERT INTO new_horizons.psicologia_ninez(formulario_id) VALUES (formulario);
  IF NOT EXISTS (SELECT 1 FROM new_horizons.v_psicologia_ninez_familia
      WHERE formulario_id=formulario AND madre_id=100 AND nombre_madre IS NOT NULL AND padre_persona_id IS NULL) THEN
    RAISE EXCEPTION 'No se mostró la madre cuando no hay padre registrado';
  END IF;
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES ('Padre biológico de ensayo') RETURNING id INTO biologico;
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES ('Padre legal de ensayo') RETURNING id INTO legal;
  INSERT INTO new_horizons.padre_nino(nino_id,persona_id,tipo_vinculo)
    VALUES (100,biologico,'BIOLOGICO'),(100,legal,'LEGAL');
  IF (SELECT count(*) FROM new_horizons.v_psicologia_ninez_familia WHERE formulario_id=formulario)<>2
     OR NOT EXISTS (SELECT 1 FROM new_horizons.v_psicologia_ninez_familia
       WHERE formulario_id=formulario AND padre_persona_id=biologico AND tipo_vinculo_padre='BIOLOGICO')
     OR NOT EXISTS (SELECT 1 FROM new_horizons.v_psicologia_ninez_familia
       WHERE formulario_id=formulario AND padre_persona_id=legal AND tipo_vinculo_padre='LEGAL') THEN
    RAISE EXCEPTION 'La vista no muestra ambos padres con su categoría';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid='new_horizons.v_psicologia_ninez_familia'::regclass
      AND 'security_invoker=true'=ANY(coalesce(c.reloptions,ARRAY[]::text[])))
     OR EXISTS (SELECT 1 FROM pg_class c, LATERAL aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a
       WHERE c.oid='new_horizons.v_psicologia_ninez_familia'::regclass AND a.grantee=0 AND a.privilege_type='SELECT') THEN
    RAISE EXCEPTION 'La vista no conserva el control de acceso previsto';
  END IF;
END $$;
ROLLBACK;
