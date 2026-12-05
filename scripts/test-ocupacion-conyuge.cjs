const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Ensaya la ocupación declarada y evita retirar valores anteriores sin revisión.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_ocupacion_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  const migracion = ['-f', rutaComponente("075_ocupacion_conyuge_declarada.sql")];
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql',
      'test/fixtures/seed-local.sql', 'test/fixtures/fixture-migracion-test.sql',
      'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("075_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987654,n.expediente_id,t.area_id,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='PSICOLOGIA_MUJER';
      INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES (987654);
      INSERT INTO new_horizons.psicologia_mujer_conyuge(formulario_id,nombre_atencion,ocupacion_id)
        SELECT 987654,'Ensayo histórico',ocupacion_id FROM new_horizons.ocupacion ORDER BY ocupacion_id LIMIT 1; COMMIT;`]);
    let rechazo = false;
    try { psql(migracion); }
    catch (error) {
      if (!error.stderr?.toString().includes('requieren conciliación')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó una ocupación histórica sin conciliación.');
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer_conyuge
        WHERE formulario_id=987654 AND ocupacion_id IS NOT NULL) THEN RAISE EXCEPTION 'No se conservó la ocupación histórica'; END IF; END $$;
      UPDATE new_horizons.psicologia_mujer_conyuge SET ocupacion_id=NULL WHERE formulario_id=987654; COMMIT;`]);
    psql(migracion);
    psql(['-f', 'test/ocupacion-conyuge-declarada.sql']);
    console.log('Ocupación declarada: registro, auditoría y protección de valores históricos verificados.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
