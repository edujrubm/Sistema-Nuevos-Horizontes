BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; f bigint; p bigint; a bigint;
BEGIN
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,estado) VALUES(exp,'INICIAL','CONFIRMADA') RETURNING id_ficha_atencion INTO f;
  INSERT INTO new_horizons.persona_relacionada(nombre) VALUES('Nombre actual') RETURNING id INTO p;
  INSERT INTO new_horizons.agresor(persona_id,edad,ocupacion) VALUES(p,30,'Ocupación actual') RETURNING agresor_id INTO a;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,nombre_atencion,documento_atencion,edad_atencion,ocupacion_atencion)
    VALUES(a,f,'Nombre declarado','Documento declarado',30,'Ocupación declarada');
  UPDATE new_horizons.agresor SET edad=31,ocupacion='Ocupación actualizada' WHERE agresor_id=a;
  UPDATE new_horizons.persona_relacionada SET nombre='Nombre actualizado' WHERE id=p;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.agresores_ficha_atencion WHERE id_agresor=a AND ficha_atencion_id=f
    AND nombre_atencion='Nombre declarado' AND documento_atencion='Documento declarado' AND edad_atencion=30 AND ocupacion_atencion='Ocupación declarada') THEN
    RAISE EXCEPTION 'La fotografía se modificó al cambiar la identidad vigente';
  END IF;
END $$;
ROLLBACK;
