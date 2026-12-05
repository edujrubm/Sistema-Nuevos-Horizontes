const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Comprueba el cambio sobre una copia sin datos y su rechazo con datos existentes.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_identidad_${randomUUID().replaceAll('-', '')}`;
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
      ...rutasAntesDe("064_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', "INSERT INTO new_horizons.agresor(nombre) VALUES ('Ensayo histórico')"]);
    let rechazo = false;
    try { psql(['-f', rutaComponente("064_identidad_compartida_vacia.sql")]); }
    catch (error) {
      if (!error.stderr?.toString().includes('requiere tablas vacías')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó datos históricos sin conciliación.');
    psql(['-c', "DELETE FROM new_horizons.agresor WHERE nombre='Ensayo histórico'"]);
    psql(['-f', rutaComponente("064_identidad_compartida_vacia.sql")]);
    psql(['-f', 'test/identidad-compartida.sql']);
    console.log('Identidad compartida: restricciones, auditoría y rechazo de datos históricos verificados.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
