BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
SET CONSTRAINTS ALL IMMEDIATE;
DO $$
DECLARE b bigint; exp bigint; inicial bigint; seguimiento bigint; siguiente bigint; foto bigint; repetida bigint;
  ar bigint; ec bigint; ne bigint; oc bigint; et bigint; pais bigint; extranjero bigint; discapacidad bigint;
BEGIN
  SELECT id_area INTO ar FROM new_horizons.area ORDER BY id_area LIMIT 1;
  SELECT estado_civil_id INTO ec FROM new_horizons.estado_civil ORDER BY estado_civil_id LIMIT 1;
  SELECT nivel_estudio_id INTO ne FROM new_horizons.nivel_estudio ORDER BY nivel_estudio_id LIMIT 1;
  SELECT ocupacion_id INTO oc FROM new_horizons.ocupacion WHERE nombre<>'Otra' ORDER BY ocupacion_id LIMIT 1;
  SELECT etnia_id INTO et FROM new_horizons.etnia ORDER BY etnia_id LIMIT 1;
  SELECT pais_id INTO pais FROM new_horizons.pais ORDER BY pais_id LIMIT 1;
  SELECT pais_id INTO extranjero FROM new_horizons.pais WHERE lower(nombre)<>'guatemala' LIMIT 1;
  SELECT tipo_discapacidad_id INTO discapacidad FROM new_horizons.tipo_discapacidad WHERE codigo='OTRA' LIMIT 1;
  INSERT INTO new_horizons.beneficiaria(nombre,fecha_nac) VALUES('Ensayo','1990-01-01') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado,fecha,creado_en)
    VALUES(exp,'INICIAL','BORRADOR','2026-01-01','2026-01-01') RETURNING id_ficha_atencion INTO inicial;
  INSERT INTO new_horizons.ficha_atencion_foto_demografica(ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,nacionalidad_pais_id,pais_origen_id,pais_residencia_id)
    VALUES(inicial,'Nombre histórico','Nacionalidad histórica','1990-01-01',ec,ne,false,oc,et,pais,extranjero,extranjero) RETURNING id INTO foto;
  INSERT INTO new_horizons.foto_categoria_residencial(foto_demografica_id,categoria_codigo,detalle) VALUES(foto,'ZONA','04');
  INSERT INTO new_horizons.foto_discapacidad(foto_demografica_id,tipo_discapacidad_id,detalle_otra) VALUES(foto,discapacidad,'Discapacidad declarada');
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=inicial;
  UPDATE new_horizons.beneficiaria SET nombre='Nombre actualizado',nacionalidad_declarada='Actualizada' WHERE id_beneficiaria=b;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',ar,'BORRADOR','2026-02-01') RETURNING id_ficha_atencion INTO seguimiento;
  BEGIN
    UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=seguimiento;
    RAISE EXCEPTION 'Se confirmó seguimiento sin fotografía';
  EXCEPTION WHEN check_violation THEN NULL; END;
  foto:=new_horizons.inicializar_foto_seguimiento(seguimiento);
  repetida:=new_horizons.inicializar_foto_seguimiento(seguimiento);
  IF NOT EXISTS(SELECT 1 FROM new_horizons.foto_categoria_residencial WHERE foto_demografica_id=foto AND categoria_codigo='ZONA' AND detalle='04') OR NOT EXISTS(SELECT 1 FROM new_horizons.foto_discapacidad WHERE foto_demografica_id=foto AND tipo_discapacidad_id=discapacidad AND detalle_otra='Discapacidad declarada') THEN RAISE EXCEPTION 'No se copiaron las categorías o discapacidad'; END IF;
  IF foto IS NULL OR foto<>repetida OR NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica
    WHERE id=foto AND fecha_nacimiento='1990-01-01' AND alfabetismo=false AND tipo_documento_atencion IS NULL AND nombre_atencion='Nombre histórico' AND nacionalidad_declarada='Nacionalidad histórica') THEN
    RAISE EXCEPTION 'La copia no conservó los datos o no fue idempotente'; END IF;
  UPDATE new_horizons.ficha_atencion_foto_demografica SET alfabetismo=true WHERE id=foto;
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=seguimiento;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',ar,'BORRADOR','2026-03-01') RETURNING id_ficha_atencion INTO siguiente;
  foto:=new_horizons.inicializar_foto_seguimiento(siguiente);
  IF NOT EXISTS(SELECT 1 FROM new_horizons.ficha_atencion_foto_demografica WHERE id=foto AND alfabetismo=true AND nombre_atencion='Nombre histórico' AND nacionalidad_declarada='Nacionalidad histórica') THEN
    RAISE EXCEPTION 'No se copió la ficha confirmada más reciente'; END IF;
END $$;
ROLLBACK;
