-- Solo para probar claves y relaciones existentes de V1, nunca para una instalación real.
-- Las narrativas requieren conciliación humana y se prueban como precondición bloqueante aparte.
INSERT INTO new_horizons.beneficiaria(id_beneficiaria,nombre) VALUES(100,'Beneficiaria histórica sintética');
INSERT INTO new_horizons.beneficiaria(id_beneficiaria,nombre) VALUES
  (200,'Beneficiaria secundaria sintética'),(300,'Beneficiaria sin formularios sintética');
INSERT INTO new_horizons.nino(nino_id,nombre,beneficiaria_id) VALUES(100,'Infante histórico sintético',100);
INSERT INTO new_horizons.nino(nino_id,nombre,beneficiaria_id) VALUES(200,'Otro hijo sintético',200);
INSERT INTO new_horizons.ficha_inicial(id_ficha_inicial,beneficiaria_id) VALUES
  (100,100),(200,200),(300,300);
SELECT setval(pg_get_serial_sequence('new_horizons.beneficiaria','id_beneficiaria'),300);
SELECT setval(pg_get_serial_sequence('new_horizons.ficha_inicial','id_ficha_inicial'),300);
