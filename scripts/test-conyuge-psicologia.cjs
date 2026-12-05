const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Comprueba la identidad y el retiro seguro del modelo anterior en PostgreSQL local.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_conyuge_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  const migracion = ['-f', rutaComponente("074_conyuge_psicologia_vacio.sql")];
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql',
      'test/fixtures/seed-local.sql', 'test/fixtures/fixture-migracion-test.sql',
      'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("074_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987654,n.expediente_id,t.area_id,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='PSICOLOGIA_MUJER';
      INSERT INTO new_horizons.psicologia_mujer(formulario_id) VALUES (987654);
      INSERT INTO new_horizons.familiar_declarado(formulario_id,vinculo,nombre) VALUES (987654,'CONYUGE','Ensayo histórico'); COMMIT;`]);
    let rechazo = false;
    try { psql(migracion); }
    catch (error) {
      if (!error.stderr?.toString().includes('requieren conciliación')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó familiares históricos sin conciliación.');
    psql(['-c', `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM new_horizons.familiar_declarado WHERE formulario_id=987654)
      THEN RAISE EXCEPTION 'No se conservó el familiar histórico'; END IF; END $$;
      TRUNCATE new_horizons.familiar_declarado;
      CREATE VIEW new_horizons.qa_dependencia_familiar AS SELECT id FROM new_horizons.familiar_declarado;`]);
    rechazo = false;
    try { psql(migracion); } catch { rechazo = true; }
    if (!rechazo) throw new Error('El cambio eliminó una dependencia inesperada.');
    psql(['-c', `DO $$ BEGIN IF to_regclass('new_horizons.familiar_declarado') IS NULL
      OR to_regclass('new_horizons.psicologia_mujer_conyuge') IS NOT NULL
      THEN RAISE EXCEPTION 'No se revirtió el cambio'; END IF; END $$;
      DROP VIEW new_horizons.qa_dependencia_familiar;`]);
    psql(migracion);
    psql(['-f', 'test/conyuge-psicologia.sql']);
    console.log('Cónyuge: identidad, fotografía, cardinalidad, auditoría y protección histórica verificadas.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
