-- Semilla exclusiva del laboratorio: no son estados institucionales aprobados.
INSERT INTO new_horizons.estado_formulario(codigo,descripcion) VALUES ('BORRADOR','Sintético'),('CONFIRMADO','Sintético')
ON CONFLICT (codigo) DO NOTHING;
BEGIN;
SET LOCAL new_horizons.actor_id='1';
SET LOCAL new_horizons.motivo='Semilla sintética áreas';
-- Este ensayo parte de una ficha histórica ya confirmada; no prueba su flujo de confirmación.
SET LOCAL session_replication_role='replica';
UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA'
WHERE expediente_id=(SELECT id_expediente FROM new_horizons.expediente WHERE beneficiaria_id=100)
  AND tipo='INICIAL';
SET LOCAL session_replication_role='origin';
DO $$
DECLARE t text; fid bigint; ex bigint;
BEGIN
 SELECT id_expediente INTO ex FROM new_horizons.expediente WHERE beneficiaria_id=100;
 FOREACH t IN ARRAY ARRAY['SOCIAL','LEGAL','GUARDERIA','PSICOLOGIA_MUJER','MEDICINA_MUJER'] LOOP
  INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
  VALUES(ex,CASE WHEN t='GUARDERIA' THEN 100 ELSE NULL END,t,
    CASE WHEN t='GUARDERIA' THEN 'BORRADOR' ELSE 'CONFIRMADO' END,
    '2026-10-26T09:00:00-06:00',1,1) RETURNING id INTO fid;
  CASE t
   WHEN 'SOCIAL' THEN INSERT INTO new_horizons.ficha_social(formulario_id,historia_violencia) VALUES(fid,'Historia sintética');
   WHEN 'LEGAL' THEN INSERT INTO new_horizons.ficha_legal(formulario_id,diagnostico_juridico) VALUES(fid,'Diagnóstico sintético');
   WHEN 'GUARDERIA' THEN
    INSERT INTO new_horizons.ficha_guarderia(formulario_id,observaciones) VALUES(fid,'Ficha sintética infantil');
    INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,relacion,telefono)
    VALUES(fid,'Responsable sintético','0000000000001','Familiar sintético','0000-0000');
    UPDATE new_horizons.formulario_area SET estado_codigo='CONFIRMADO' WHERE id=fid;
   WHEN 'PSICOLOGIA_MUJER' THEN INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES(fid);
   WHEN 'MEDICINA_MUJER' THEN INSERT INTO new_horizons.consulta_medica(formulario_id) VALUES(fid);
  END CASE;
 END LOOP;
END $$;
COMMIT;
