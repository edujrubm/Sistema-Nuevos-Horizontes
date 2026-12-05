const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_autorizacion_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect();let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("100_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN; SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo histórico',true);
      INSERT INTO new_horizons.autorizacion_modificacion_ficha(ficha_atencion_id,version_ficha,solicitante_usuario_id,area_id,motivo_solicitud)
        VALUES(100,1,1,1,'Histórico sintético'); COMMIT;`]);
    let rechazo=false;
    try{psql(['-f',rutaComponente("100_autorizaciones_ficha_vigentes.sql")]);}
    catch(error){if(!error.stderr?.toString().includes('requieren conciliación previa')) throw error;rechazo=true;}
    if(!rechazo) throw Error('No se protegieron las autorizaciones históricas');
    psql(['-c','TRUNCATE new_horizons.autorizacion_modificacion_ficha']);
    psql(['-f',rutaComponente("100_autorizaciones_ficha_vigentes.sql")]);
    psql(['-f',rutaComponente("101_exigir_autorizacion_ficha.sql")]);
    psql(['-f','test/autorizacion-fichas-confirmadas.sql']);
    psql(['-c',`BEGIN; SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo concurrente',true);
      INSERT INTO new_horizons.autorizacion_modificacion_ficha(id_autorizacion,ficha_atencion_id,solicitante_usuario_id,motivo_solicitud)
        OVERRIDING SYSTEM VALUE VALUES(987643,987640,1,'Ensayo concurrente');
      SELECT set_config('new_horizons.actor_id','987641',true);
      UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='APROBADA',motivo_resolucion='Ensayo' WHERE id_autorizacion=987643; COMMIT;`]);
    const config={host,port:Number(port),user,password,database:nombre};
    const correccion=new Client(config),revocacion=new Client(config);
    await correccion.connect();await revocacion.connect();
    try {
      await correccion.query('BEGIN');
      await correccion.query("SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Corrección concurrente',true)");
      await correccion.query("UPDATE new_horizons.ficha_atencion SET lugar='Corrección concurrente' WHERE id_ficha_atencion=987640");
      await revocacion.query('BEGIN');
      await revocacion.query("SELECT set_config('new_horizons.actor_id','987641',true),set_config('new_horizons.motivo','Revocación concurrente',true)");
      let terminada=false;
      const pendiente=revocacion.query("UPDATE new_horizons.autorizacion_modificacion_ficha SET estado='REVOCADA' WHERE id_autorizacion=987643")
        .then(()=>{terminada=true;return null;},error=>{terminada=true;return error;});
      await new Promise(resolve=>setTimeout(resolve,100));
      if(terminada) throw Error('La revocación no esperó la corrección en curso');
      await correccion.query('COMMIT');
      const error=await pendiente;if(error) throw error;
      await revocacion.query('COMMIT');
      await correccion.query('BEGIN');
      await correccion.query("SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true)");
      let rechazada=false;
      try{await correccion.query("UPDATE new_horizons.ficha_atencion SET lugar='Después de revocar' WHERE id_ficha_atencion=987640");}
      catch(error){if(error.code!=='42501') throw error;rechazada=true;}
      await correccion.query('ROLLBACK');
      if(!rechazada) throw Error('Se aceptó una corrección posterior a la revocación');
    }finally{await correccion.end();await revocacion.end();}
    console.log('Autorización personal de fichas confirmadas y revocación verificadas.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
