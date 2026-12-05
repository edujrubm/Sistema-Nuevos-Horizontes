const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Ensaya las migraciones únicamente en una base local desechable.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_documentos_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql', 'test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql', 'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("078_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987653,n.expediente_id,n.nino_id,t.area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='GUARDERIA';
      INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(987653);
      INSERT INTO new_horizons.derivacion_area(formulario_id,tipo_destino,referencia_interna_id,motivo,fecha_derivacion,registrado_por)
        SELECT 987653,'INTERNA',referencia_interna_id,'Ensayo',clock_timestamp(),1 FROM new_horizons.referencia_interna LIMIT 1;
      INSERT INTO new_horizons.documento_area(formulario_id,categoria,objeto_privado,mime,tamano_bytes,sha256,version_documento,cargado_por)
        VALUES(987653,'Ensayo','historico-sintetico','application/pdf',1,repeat('c',64),1,1);
      COMMIT;`]);
    for (const [archivo, tabla] of [['078_derivaciones_expediente_area.sql', 'derivacion_area'],
      ['079_documentos_expediente_area.sql', 'documento_area']]) {
      let rechazo = false;
      try { psql(['-f', `database/migrations/${archivo}`]); }
      catch (error) {
        if (!error.stderr?.toString().includes('requieren conciliación previa')) throw error;
        rechazo = true;
      }
      if (!rechazo) throw new Error(`No se protegieron los registros históricos de ${tabla}.`);
    }
    // El truncado afecta únicamente los registros sintéticos de esta base desechable.
    psql(['-c', 'TRUNCATE new_horizons.derivacion_area, new_horizons.documento_area CASCADE']);
    for (const archivo of ['078_derivaciones_expediente_area.sql', '079_documentos_expediente_area.sql'])
      psql(['-f', `database/migrations/${archivo}`]);
    psql(['-f', 'test/documentos-derivaciones-directos.sql']);
    psql(['-f', 'test/firma-expediente-area.sql']);
    console.log('Documentos, derivaciones y firma por expediente y área verificados.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
