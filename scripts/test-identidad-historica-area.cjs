const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Ensaya fotografías e interrupción ante JSON histórico sin tocar la base de trabajo.
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_identidad_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect(); let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("085_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por,identidad_al_atender)
      OVERRIDING SYSTEM VALUE SELECT 987650,n.expediente_id,n.nino_id,t.area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1,'{"nombre":"Dato histórico"}'::jsonb
      FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='GUARDERIA';
      INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(987650); COMMIT;`]);
    let rechazo=false;
    try{psql(['-f',rutaComponente("085_identidad_historica_formulario.sql")]);}
    catch(error){if(!error.stderr?.toString().includes('requieren conciliación previa')) throw error;rechazo=true;}
    if(!rechazo) throw Error('No se protegió el JSON histórico');
    // La eliminación se limita a la ficha sintética en esta base desechable.
    psql(['-c','TRUNCATE new_horizons.formulario_area CASCADE']);
    psql(['-f',rutaComponente("085_identidad_historica_formulario.sql")]);
    psql(['-f','test/identidad-historica-area.sql']);
    console.log('Identidad histórica en campos separados y preservación de JSON verificados.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
