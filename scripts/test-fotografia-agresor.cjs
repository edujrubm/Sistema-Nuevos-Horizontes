const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Prueba de fotografías históricas y rechazo de migración sin conciliación.
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_agresor_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect();let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("086_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.persona_relacionada(id,nombre) OVERRIDING SYSTEM VALUE VALUES(987650,'Ensayo');
      INSERT INTO new_horizons.agresor(agresor_id,persona_id) OVERRIDING SYSTEM VALUE VALUES(987650,987650);
      INSERT INTO new_horizons.agresores_ficha_atencion(id_agresor,ficha_atencion_id)
        SELECT 987650,id_ficha_atencion FROM new_horizons.ficha_atencion LIMIT 1; COMMIT;`]);
    let rechazo=false;
    try{psql(['-f',rutaComponente("086_fotografia_agresor_ficha.sql")]);}
    catch(error){if(!error.stderr?.toString().includes('requieren conciliación previa')) throw error;rechazo=true;}
    if(!rechazo) throw Error('No se protegieron los vínculos históricos');
    psql(['-c','TRUNCATE new_horizons.agresores_ficha_atencion']);
    psql(['-f',rutaComponente("086_fotografia_agresor_ficha.sql")]);
    psql(['-f','test/fotografia-agresor-ficha.sql']);
    psql(['-f',rutaComponente("087_actualizar_agresor_confirmacion.sql")]);
    psql(['-f','test/sincronizacion-agresor-ficha.sql']);
    console.log('Fotografía y sincronización de agresores verificadas.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
