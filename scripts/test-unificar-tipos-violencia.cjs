const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Ensaya la migración y su rollback únicamente en una base local desechable.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_violencia_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  const migracion = ['-f', rutaComponente("069_unificar_tipos_violencia_vacio.sql")];
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql',
      'test/fixtures/seed-local.sql', 'test/fixtures/fixture-migracion-test.sql',
      'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("069_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.agresiones(agresiones_id,nombre) VALUES (987654,'Ensayo');
      INSERT INTO new_horizons.ficha_atencion_agresion(ficha_atencion_id,agresion_id) VALUES (100,987654);
      COMMIT;`]);
    let rechazo = false;
    try { psql(migracion); }
    catch (error) {
      if (!error.stderr?.toString().includes('requieren conciliación')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó agresiones históricas sin conciliación.');
    psql(['-c', `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM new_horizons.agresiones WHERE agresiones_id=987654)
      OR NOT EXISTS (SELECT 1 FROM new_horizons.ficha_atencion_agresion WHERE agresion_id=987654)
      THEN RAISE EXCEPTION 'No se conservaron los datos históricos'; END IF; END $$;
      TRUNCATE new_horizons.ficha_atencion_agresion;
      DELETE FROM new_horizons.agresiones WHERE agresiones_id=987654;
      CREATE VIEW new_horizons.qa_dependencia_agresion AS SELECT agresiones_id FROM new_horizons.agresiones;`]);
    rechazo = false;
    try { psql(migracion); } catch { rechazo = true; }
    if (!rechazo) throw new Error('El cambio eliminó una dependencia inesperada.');
    psql(['-c', `DO $$ BEGIN IF to_regclass('new_horizons.ficha_atencion_agresion') IS NULL
      OR to_regclass('new_horizons.agresiones') IS NULL THEN RAISE EXCEPTION 'No se revirtió el cambio'; END IF; END $$;
      DROP VIEW new_horizons.qa_dependencia_agresion;`]);
    psql(migracion);
    psql(['-f', 'test/unificar-tipos-violencia.sql']);
    console.log('Violencia unificada: historial protegido, rollback y relación conservada verificados.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
