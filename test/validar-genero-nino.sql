BEGIN;
SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo género',true);
DO $$
DECLARE expediente bigint; nino_valido bigint; valor text;
BEGIN
  SELECT expediente_id INTO STRICT expediente FROM new_horizons.nino WHERE nino_id=100;
  UPDATE new_horizons.nino SET nombre='Nombre histórico corregido' WHERE nino_id=100;
  UPDATE new_horizons.nino SET genero=genero WHERE nino_id=100;
  SELECT genero INTO STRICT valor FROM new_horizons.nino WHERE nino_id=100;
  IF valor IS DISTINCT FROM 'X' THEN RAISE EXCEPTION 'Se alteró el código histórico'; END IF;
  INSERT INTO new_horizons.nino(expediente_id,nombre,genero) VALUES
    (expediente,'Ensayo F','F'),(expediente,'Ensayo M','M'),
    (expediente,'Ensayo O','O'),(expediente,'Ensayo sin dato',NULL);
  SELECT max(nino_id) INTO nino_valido FROM new_horizons.nino WHERE expediente_id=expediente AND genero='F';
  BEGIN
    INSERT INTO new_horizons.nino(expediente_id,nombre,genero) VALUES (expediente,'Ensayo inválido','X');
    RAISE EXCEPTION 'Se aceptó un código nuevo desconocido';
  EXCEPTION WHEN check_violation THEN NULL; END;
  BEGIN
    UPDATE new_horizons.nino SET genero='X' WHERE nino_id=nino_valido;
    RAISE EXCEPTION 'Se aceptó cambiar a un código desconocido';
  EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE new_horizons.nino SET genero='O' WHERE nino_id=100;
  IF NOT EXISTS (SELECT 1 FROM new_horizons.nino WHERE nino_id=100 AND genero='O') THEN
    RAISE EXCEPTION 'No se permitió corregir el código histórico';
  END IF;
END $$;
ROLLBACK;
