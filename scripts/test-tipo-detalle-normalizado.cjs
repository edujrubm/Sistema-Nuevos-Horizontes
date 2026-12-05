const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Reconstruye la historia y ensaya los nueve tipos en una base local desechable.
const { Client }=require('pg');
const { execFileSync }=require('node:child_process');
const { randomUUID }=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main() {
  const { DATABASE_HOST: host,DATABASE_USER:user,DATABASE_PASSWORD:password }=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if (!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_tipo_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect(); let creada=false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`); creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("084_"),
      rutaComponente("084_tipo_detalle_formulario_normalizado.sql"),'test/tipo-detalle-normalizado.sql']) psql(['-f',archivo]);
    console.log('Tipos de formularios y detalles comprobados sin columna redundante.');
  } finally { if(creada) await admin.query(`DROP DATABASE "${nombre}"`); await admin.end(); }
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
