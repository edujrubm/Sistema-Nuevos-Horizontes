BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo fotografía',true);
DO $$
DECLARE b bigint; ex bigint; b2 bigint; ex2 bigint; area bigint; f bigint; f2 bigint;
  n1 bigint; n2 bigint; n3 bigint; inactivo bigint; ajeno bigint; foto bigint; foto_vacia bigint; resumen record;
BEGIN
  SELECT area_id INTO STRICT area FROM new_horizons.tipo_formulario WHERE codigo='PSICOLOGIA_MUJER';
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Mujer de ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES (b) RETURNING id_expediente INTO ex;
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Otra mujer') RETURNING id_beneficiaria INTO b2;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES (b2) RETURNING id_expediente INTO ex2;
  INSERT INTO new_horizons.nino(expediente_id,nombre,fecha_nac,condicion_vida)
    VALUES (ex,'Hija viva','2016-08-02','VIVO') RETURNING nino_id INTO n1;
  INSERT INTO new_horizons.nino(expediente_id,nombre,fecha_nac,condicion_vida)
    VALUES (ex,'Hijo fallecido','2018-01-01','FALLECIDO') RETURNING nino_id INTO n2;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (ex,'Hija sin dato') RETURNING nino_id INTO n3;
  INSERT INTO new_horizons.nino(expediente_id,nombre,activo,inactivado_en,motivo_inactivacion)
    VALUES (ex,'Registro inactivo',false,clock_timestamp(),'Ensayo') RETURNING nino_id INTO inactivo;
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES (ex,area,'PSICOLOGIA_MUJER','BORRADOR','2026-08-01 18:00+00',1,1) RETURNING id INTO f;
  INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES (f);
  SELECT * INTO STRICT resumen FROM new_horizons.v_psicologia_mujer_hijos_resumen WHERE formulario_id=f;
  IF resumen.foto_hijos_id IS NOT NULL OR resumen.total IS NOT NULL THEN
    RAISE EXCEPTION 'Una ficha pendiente se interpretó como lista vacía confirmada';
  END IF;
  foto := new_horizons.confirmar_foto_hijos_psicologia(f);
  SELECT * INTO STRICT resumen FROM new_horizons.v_psicologia_mujer_hijos_resumen WHERE formulario_id=f;
  IF resumen.total<>3 OR resumen.vivos<>1 OR resumen.fallecidos<>1 OR resumen.sin_dato<>1
     OR EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_foto_hijo WHERE foto_hijos_id=foto AND nino_id=inactivo) THEN
    RAISE EXCEPTION 'La fotografía no calculó correctamente activos y condiciones';
  END IF;
  UPDATE new_horizons.nino SET condicion_vida='FALLECIDO',fecha_nac='2010-01-01' WHERE nino_id=n1;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_foto_hijo
      WHERE foto_hijos_id=foto AND nino_id=n1 AND edad_atencion=9 AND condicion_vida='VIVO') THEN
    RAISE EXCEPTION 'La fotografía cambió después de modificar el expediente';
  END IF;
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    VALUES (ex2,area,'PSICOLOGIA_MUJER','BORRADOR','2026-08-01 18:00+00',1,1) RETURNING id INTO f2;
  INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES (f2);
  foto_vacia := new_horizons.confirmar_foto_hijos_psicologia(f2);
  SELECT * INTO STRICT resumen FROM new_horizons.v_psicologia_mujer_hijos_resumen WHERE formulario_id=f2;
  IF resumen.foto_hijos_id IS DISTINCT FROM foto_vacia OR resumen.total<>0 OR resumen.sin_dato<>0 THEN
    RAISE EXCEPTION 'No se distinguió una lista vacía confirmada';
  END IF;
  INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES (ex2,'Niño de otro expediente') RETURNING nino_id INTO ajeno;
  BEGIN
    INSERT INTO new_horizons.psicologia_mujer_foto_hijo(foto_hijos_id,nino_id) VALUES (foto,ajeno);
    RAISE EXCEPTION 'Se aceptó un hijo de otro expediente';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE new_horizons.nino SET expediente_id=ex2 WHERE nino_id=n1;
    RAISE EXCEPTION 'Se permitió trasladar un niño fotografiado';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    PERFORM new_horizons.confirmar_foto_hijos_psicologia(f);
    RAISE EXCEPTION 'Se permitió confirmar dos veces';
  EXCEPTION WHEN unique_violation THEN NULL; END;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='psicologia_mujer_foto_hijos' AND registro_id=foto::text)
     OR NOT EXISTS (SELECT 1 FROM new_horizons.revision_registro WHERE tabla='psicologia_mujer_foto_hijo') THEN
    RAISE EXCEPTION 'La confirmación o el detalle no quedaron auditados';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid='new_horizons.v_psicologia_mujer_hijos_resumen'::regclass
      AND 'security_invoker=true'=ANY(coalesce(c.reloptions,ARRAY[]::text[])))
     OR EXISTS (SELECT 1 FROM pg_proc p, LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
       WHERE p.oid='new_horizons.confirmar_foto_hijos_psicologia(bigint)'::regprocedure
         AND a.grantee=0 AND a.privilege_type='EXECUTE') THEN
    RAISE EXCEPTION 'La vista o la función no conservan sus restricciones de acceso';
  END IF;
END $$;
ROLLBACK;
