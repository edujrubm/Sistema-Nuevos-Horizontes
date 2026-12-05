const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Comprueba la migración y sus invariantes en una base local desechable.
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_area_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect();let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("097_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN; SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987640,n.expediente_id,n.nino_id,t.area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='GUARDERIA';
      INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(987640); COMMIT;`]);
    psql(['-f',rutaComponente("097_formulario_area_normalizada.sql")]);
    psql(['-c',`DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM new_horizons.formulario_area f
      JOIN new_horizons.tipo_formulario t ON t.codigo=f.tipo JOIN new_horizons.ficha_guarderia g ON g.formulario_id=f.id
      WHERE f.id=987640 AND t.codigo='GUARDERIA') THEN RAISE EXCEPTION 'No se conservó el formulario'; END IF; END $$;`]);
    psql(['-f','test/formulario-area-normalizada.sql']);
    console.log('Área obtenida del tipo; firma y detalles coherentes.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
