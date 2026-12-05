BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; ficha bigint; foto bigint; persona bigint; agresor bigint; total integer;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,detalle_otra_duracion_agresion)
    VALUES(exp,'INICIAL','BORRADOR','Periodo sintetico') RETURNING id_ficha_atencion INTO ficha;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id) VALUES(ficha) RETURNING id INTO foto;
  INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle) VALUES(foto,'OTRO','Residencia sintetica');
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES('Persona sintética') RETURNING id INTO persona;
  INSERT INTO new_horizons.agresor(persona_id) VALUES(persona) RETURNING agresor_id INTO agresor;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,detalle_otra_relacion,otro_tipo_documento_atencion)
    VALUES(agresor,ficha,'Vinculo sintetico','Documento sintetico');
  SELECT count(*) INTO total FROM new_horizons.valor_otro_ficha_inicial WHERE
    (seccion,campo,valor_normalizado) IN (
      ('residencia','otroDetalleResidencial','residencia sintetica'),
      ('situaciones-riesgo','otroPeriodo','periodo sintetico'),
      ('situaciones-riesgo','otroVinculoAgresor','vinculo sintetico'),
      ('agresores','otroTipoDocumento','documento sintetico'));
  IF total<>4 THEN RAISE EXCEPTION 'Faltan clasificaciones estructuradas'; END IF;
  BEGIN
    INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
      VALUES(ficha,'situaciones-riesgo','{"otroPeriodo":"Duplicado"}'::jsonb);
    RAISE EXCEPTION 'Se aceptó duplicación en JSON';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
    VALUES(ficha,'entrevista-inicial','{"relato":"Narrativa"}'::jsonb);
END $$;
ROLLBACK;
