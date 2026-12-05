const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Reconstruye el modelo anterior y ensaya el cambio sólo en una base local desechable.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_residencia_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql',
      'test/fixtures/seed-local.sql', 'test/fixtures/fixture-migracion-test.sql',
      'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("068_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', 'INSERT INTO new_horizons.area_residencial(id_area_residencial) VALUES (987654)']);
    let rechazo = false;
    try { psql(['-f', rutaComponente("068_categorias_por_residencia_vacia.sql")]); }
    catch (error) {
      if (!error.stderr?.toString().includes('requieren conciliación')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó un grupo histórico sin conciliación.');
    psql(['-c', `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM new_horizons.area_residencial WHERE id_area_residencial=987654)
      THEN RAISE EXCEPTION 'No se conservó el grupo histórico'; END IF; END $$;
      DELETE FROM new_horizons.area_residencial WHERE id_area_residencial=987654`]);
    psql(['-f', rutaComponente("068_categorias_por_residencia_vacia.sql")]);
    psql(['-f', 'test/categorias-por-residencia.sql']);
    console.log('Categorías residenciales independientes, integridad, auditoría y protección histórica verificadas.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
