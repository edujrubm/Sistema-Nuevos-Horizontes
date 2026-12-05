const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Comprueba el texto libre y protege las relaciones históricas de catálogo.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const manifest = require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons')
    throw new Error('El ensayo requiere la base local new_horizons.');
  const nombre = `codex_vinculo_${randomUUID().replaceAll('-', '')}`;
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  const env = { ...process.env, PGPASSWORD: password };
  const args = ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user, '-d', nombre];
  const psql = (argumentos) => execFileSync('psql', [...args, ...argumentos], { env, stdio: ['ignore', 'ignore', 'pipe'] });
  const migracion = ['-f', rutaComponente("077_relacion_libre_responsable_guarderia.sql")];
  await admin.connect(); let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada = true;
    for (const archivo of ['test/fixtures/01_new_horizons_postgresql.sql',
      'test/fixtures/seed-local.sql', 'test/fixtures/fixture-migracion-test.sql',
      'test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("077_")]) {
      psql(['-f', archivo]);
    }
    psql(['-c', `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987654,n.expediente_id,n.nino_id,t.area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='GUARDERIA';
      INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(987654);
      INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,parentesco_id,otro_parentesco)
        SELECT 987654,'Responsable sintético','123','456',parentesco_id,'Vecina de ensayo'
        FROM new_horizons.parentesco WHERE es_otro; COMMIT;`]);
    let rechazo = false;
    try { psql(migracion); }
    catch (error) {
      if (!error.stderr?.toString().includes('requieren conciliación')) throw error;
      rechazo = true;
    }
    if (!rechazo) throw new Error('El cambio aceptó relaciones históricas sin conciliación.');
    psql(['-c', `DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM new_horizons.guarderia_responsable
      WHERE formulario_id=987654 AND otro_parentesco='Vecina de ensayo')
      THEN RAISE EXCEPTION 'No se conservó el vínculo histórico'; END IF; END $$;
      TRUNCATE new_horizons.guarderia_responsable;`]);
    psql(migracion);
    psql(['-f', 'test/relacion-libre-responsable.sql']);
    console.log('Vínculo libre: captura, auditoría y conservación de relaciones históricas verificadas.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
