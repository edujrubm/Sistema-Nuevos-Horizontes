const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Ensaya el rechazo de totales históricos y la captura atómica en PostgreSQL local desechable.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_fotohijos_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  const migracion = ['-f', rutaComponente("073_fotografia_hijos_psicologia.sql")];
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql',
      'test/fixtures/seed-local.sql', 'test/fixtures/fixture-migracion-test.sql',
      'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("073_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987654,n.expediente_id,t.area_id,'PSICOLOGIA_MUJER','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='PSICOLOGIA_MUJER';
      INSERT INTO new_horizons.psicologia_mujer(formulario_id,hijos_vivos_reportados) VALUES (987654,2); COMMIT;`]);
    let rechazo = false;
    try { psql(migracion); }
    catch (error) {
      if (!error.stderr?.toString().includes('totales históricos')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó totales históricos sin conciliación.');
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM new_horizons.psicologia_mujer
        WHERE formulario_id=987654 AND hijos_vivos_reportados=2) THEN RAISE EXCEPTION 'No se conservó el total histórico'; END IF; END $$;
      UPDATE new_horizons.psicologia_mujer SET hijos_vivos_reportados=NULL WHERE formulario_id=987654; COMMIT;`]);
    psql(migracion);
    psql(['-f', 'test/foto-hijos-psicologia.sql']);
    console.log('Fotografía psicológica: estados, totales, historia, integridad y auditoría verificados.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
