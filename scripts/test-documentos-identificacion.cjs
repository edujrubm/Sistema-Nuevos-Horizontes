const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Ensaya convivencia de documentos y protección de datos anteriores.
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_identificacion_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect();let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("088_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN; SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.beneficiaria(nombre,cui) VALUES('Ensayo histórico','1234567890123'); COMMIT;`]);
    let rechazo=false;
    try{psql(['-f',rutaComponente("088_documentos_identificacion_beneficiaria.sql")]);}
    catch(error){if(!error.stderr?.toString().includes('requieren conciliación previa')) throw error;rechazo=true;}
    if(!rechazo) throw Error('No se protegieron documentos anteriores');
    // La base y los datos de este ensayo son desechables.
    psql(['-c','TRUNCATE new_horizons.beneficiaria CASCADE']);
    psql(['-f',rutaComponente("088_documentos_identificacion_beneficiaria.sql")]);
    psql(['-f',rutaComponente("089_prioridad_documento_identidad.sql")]);
    psql(['-f',rutaComponente("091_identificacion_fuera_json.sql")]);
    psql(['-f','test/documentos-identificacion-beneficiaria.sql']);
    console.log('Documentos vigentes, fotografía histórica y protección de datos anteriores verificados.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
