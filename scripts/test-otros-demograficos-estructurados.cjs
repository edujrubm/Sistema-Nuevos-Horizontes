const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_demografia_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect();let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("099_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN; SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.ficha_atencion_seccion(ficha_atencion_id,seccion,contenido)
        SELECT id_ficha_atencion,'datos-generales','{"otraEtnia":"Dato anterior"}'::jsonb FROM new_horizons.ficha_atencion LIMIT 1; COMMIT;`]);
    let rechazo=false;
    try{psql(['-f',rutaComponente("099_otros_demograficos_estructurados.sql")]);}
    catch(error){if(!error.stderr?.toString().includes('requieren conciliación previa')) throw error;rechazo=true;}
    if(!rechazo) throw Error('No se protegió el JSON histórico');
    psql(['-c','TRUNCATE new_horizons.ficha_atencion_seccion']);
    psql(['-f',rutaComponente("099_otros_demograficos_estructurados.sql")]);
    psql(['-f','test/otros-demograficos-estructurados.sql']);
    console.log('Campos demográficos estructurados, borrador y conservación histórica verificados.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
