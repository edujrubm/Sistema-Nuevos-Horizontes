BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE exp bigint; f bigint; p bigint; responsable bigint; posterior bigint;
BEGIN
  SELECT expediente_id INTO STRICT exp FROM new_horizons.nino WHERE nino_id=100;
  INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
    SELECT exp,100,area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1 FROM new_horizons.tipo_formulario
    WHERE codigo='GUARDERIA' RETURNING id INTO f;
  INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(f);
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento,telefono)
    VALUES('Responsable','1234567890123','DPI_CUI','12345678') RETURNING id INTO p;
  INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion)
    VALUES(f,'Responsable','1234567890123','12345678','Tía') RETURNING id INTO responsable;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.guarderia_responsable WHERE id=responsable AND persona_relacionada_id=p) THEN
    RAISE EXCEPTION 'No se vinculó la identidad existente'; END IF;
  UPDATE new_horizons.persona_relacionada SET nombre='Nombre corregido' WHERE id=p;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.guarderia_responsable WHERE id=responsable AND nombre='Responsable') THEN
    RAISE EXCEPTION 'Cambió la fotografía de autorización'; END IF;
  BEGIN
    INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion)
      VALUES(f,'Nombre diferente','1234567890123','12345678','Tío');
    RAISE EXCEPTION 'Se aceptó identidad contradictoria';
  EXCEPTION WHEN check_violation THEN NULL; END;
  INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion)
    VALUES(f,'Persona independiente','9999999999999','87654321','Vecina');
  INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento,telefono)
    VALUES('Persona independiente','9999999999999','DPI_CUI','87654321') RETURNING id INTO posterior;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.guarderia_responsable WHERE formulario_id=f AND cui='9999999999999' AND persona_relacionada_id=posterior) THEN
    RAISE EXCEPTION 'No se vinculó la identidad creada después'; END IF;
  INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion)
    VALUES(f,'Nombre previo','3333333333333','87654321','Vecina');
  BEGIN
    INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento,telefono)
      VALUES('Nombre contradictorio','3333333333333','DPI_CUI','87654321');
    RAISE EXCEPTION 'Se aceptó una identidad posterior contradictoria';
  EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
