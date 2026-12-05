BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
DO $$
DECLARE b bigint; exp bigint; f1 bigint; f2 bigint; p bigint; a bigint; ar bigint;
BEGIN
  SELECT id_area INTO ar FROM new_horizons.area ORDER BY id_area LIMIT 1;
  INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Ensayo') RETURNING id_beneficiaria INTO b;
  INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES(b) RETURNING id_expediente INTO exp;
  INSERT INTO new_horizons.persona_relacionada(nombre,telefono,direccion) VALUES('Persona','Inicial','Inicial') RETURNING id INTO p;
  INSERT INTO new_horizons.agresor(persona_id) VALUES(p) RETURNING agresor_id INTO a;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',ar,'BORRADOR','2026-01-01') RETURNING id_ficha_atencion INTO f1;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,telefono_atencion,direccion_atencion,horario_inicio_atencion,horario_fin_atencion)
    VALUES(a,f1,'Uno','Lugar uno','22:00','06:00');
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f1;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.agresor g JOIN new_horizons.persona_relacionada r ON r.id=g.persona_id
    WHERE g.agresor_id=a AND g.horario_inicio='22:00' AND g.horario_fin='06:00' AND r.telefono='Uno' AND r.direccion='Lugar uno') THEN
    RAISE EXCEPTION 'No se actualizó el contacto o turno nocturno'; END IF;
  INSERT INTO new_horizons.ficha_atencion(expediente_id,tipo,area_registradora_id,estado,creado_en)
    VALUES(exp,'SEGUIMIENTO',ar,'BORRADOR','2026-02-01') RETURNING id_ficha_atencion INTO f2;
  INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id,telefono_atencion)
    VALUES(a,f2,'Dos');
  UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=f2;
  UPDATE new_horizons.agresores_ficha_atencion SET telefono_atencion='Corrección antigua' WHERE ficha_atencion_id=f1 AND id_agresor=a;
  IF NOT EXISTS(SELECT 1 FROM new_horizons.agresor g JOIN new_horizons.persona_relacionada r ON r.id=g.persona_id
    WHERE g.agresor_id=a AND g.horario_inicio='22:00' AND g.horario_fin='06:00' AND r.telefono='Dos' AND r.direccion='Lugar uno') THEN
    RAISE EXCEPTION 'No se conservaron datos actuales al confirmar fichas'; END IF;
END $$;
ROLLBACK;
