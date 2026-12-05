const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Comprueba la clave compuesta y la protección de registros históricos en una base desechable.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons') throw Error('Destino no local');
  const nombre = `codex_albergue_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port:Number(port), user, password, database:'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql = (a) => execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect(); let creada=false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada=true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("080_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.beneficiaria(id_beneficiaria,nombre) OVERRIDING SYSTEM VALUE VALUES (900001,'Ensayo uno'),(900002,'Ensayo dos');
      INSERT INTO new_horizons.activos_albergue(activo_albergue_id,fecha_ingreso,beneficiaria_id) OVERRIDING SYSTEM VALUE VALUES (900001,CURRENT_DATE,900001),(900002,CURRENT_DATE,900002);
      INSERT INTO new_horizons.movimiento_albergue(movimiento_albergue_id,salida,activo_albergue_id) OVERRIDING SYSTEM VALUE VALUES (900001,clock_timestamp(),900001);
      INSERT INTO new_horizons.evento_albergue(estancia_id,tipo,registrado_por,motivo,movimiento_id) VALUES (900002,'SALIDA_TEMPORAL',1,'Ensayo',900001);
      COMMIT;`]);
    let rechazo=false;
    try { psql(['-f',rutaComponente("080_coherencia_evento_movimiento_albergue.sql")]); }
    catch (error) { if (!error.stderr?.toString().includes('requieren conciliación previa')) throw error; rechazo=true; }
    if (!rechazo) throw Error('No se detectó el evento histórico inconsistente');
    // Sólo se elimina el dato sintético en la base temporal del ensayo.
    psql(['-c','TRUNCATE new_horizons.evento_albergue']);
    psql(['-f',rutaComponente("080_coherencia_evento_movimiento_albergue.sql")]);
    psql(['-f','test/coherencia-evento-albergue.sql']);
    console.log('Integridad de eventos de Albergue y protección histórica verificadas.');
  } finally { if (creada) await admin.query(`DROP DATABASE "${nombre}"`); await admin.end(); }
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
