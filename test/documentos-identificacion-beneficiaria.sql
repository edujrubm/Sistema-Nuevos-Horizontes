BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; doc bigint; formulario bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo documentos') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero)
    VALUES(b,'PASAPORTE','Pasaporte inicial');
  INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero)
    VALUES(b,'DPI_CUI','1234567890123') RETURNING id INTO doc;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','CONFIRMADA') RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,tipo_documento_atencion,documento_identificacion_atencion)
    VALUES(ficha,'DPI_CUI','1234567890123');
  UPDATE new_horizons.documento_identificacion_beneficiaria SET numero='1234567890124' WHERE id=doc;
  INSERT INTO new_horizons.formulario_area(expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por,nombre_atencion,documento_identificacion_atencion,tipo_documento_atencion,fecha_nacimiento_atencion)
    SELECT exp,area_id,'LEGAL','BORRADOR','2026-01-02 12:00+00',1,1,'Nombre de atención','1234567890123','DPI_CUI','2000-01-01'
    FROM new_horizons.tipo_formulario WHERE codigo='LEGAL' RETURNING id INTO formulario;
  INSERT INTO new_horizons.ficha_legal(formulario_id) VALUES(formulario);
  UPDATE new_horizons.beneficiaria SET nombre='Nombre actualizado' WHERE id_beneficiaria=b;
  IF (SELECT count(*) FROM new_horizons.documento_identificacion_beneficiaria WHERE beneficiaria_id=b)<>2
     OR NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=ficha
       AND tipo_documento_atencion='DPI_CUI' AND documento_identificacion_atencion='1234567890123') THEN
    RAISE EXCEPTION 'No se conservaron documentos vigentes y fotografía histórica';
  END IF;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.v_identidad_formulario WHERE formulario_id=formulario
    AND nombre='Nombre de atención' AND documento='1234567890123' AND tipo_documento='DPI_CUI' AND edad_a_la_atencion=26) THEN
    RAISE EXCEPTION 'La vista no conserva la identidad de la atención';
  END IF;
  IF (SELECT prioridad FROM new_horizons.v_documentos_beneficiaria_priorizados WHERE beneficiaria_id=b AND tipo_documento='DPI_CUI') >=
     (SELECT prioridad FROM new_horizons.v_documentos_beneficiaria_priorizados WHERE beneficiaria_id=b AND tipo_documento='PASAPORTE') THEN
    RAISE EXCEPTION 'El DPI no tiene prioridad';
  END IF;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'entrevista-inicial','{"texto":"Narrativa de ensayo"}'::jsonb);
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,'identificacion','{"documentoAlternativo":"Dato duplicado"}'::jsonb);
    RAISE EXCEPTION 'Se aceptó documento duplicado en JSON';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.documento_identificacion_beneficiaria(beneficiaria_id,tipo_documento,numero,otro_tipo_documento)
    VALUES(b,'OTRO','Documento sintético','Constancia especial');
  IF NOT EXISTS(SELECT 1 FROM new_horizons.valor_otro_ficha_inicial
    WHERE seccion='identificacion' AND campo='otroTipoDocumento' AND valor_normalizado='constancia especial') THEN
    RAISE EXCEPTION 'No se conservó la clasificación de otro tipo de documento';
  END IF;
END $$;
ROLLBACK;
