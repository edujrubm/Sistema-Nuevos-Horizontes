const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
const {Client}=require('pg');
const {execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const manifest=require('../database/migrations/manifest.json');
async function main(){
  const {DATABASE_HOST:host,DATABASE_USER:user,DATABASE_PASSWORD:password}=process.env;
  const port=String(process.env.DATABASE_PORT||5432);
  if(!['localhost','127.0.0.1','::1'].includes(host)||process.env.DATABASE_NAME!=='new_horizons') throw Error('Destino no local');
  const nombre=`codex_guardia_${randomUUID().replaceAll('-','')}`;
  const admin=new Client({host,port:Number(port),user,password,database:'postgres'});
  const env={...process.env,PGPASSWORD:password};
  const args=['-X','-q','-v','ON_ERROR_STOP=1','-h',host,'-p',port,'-U',user,'-d',nombre];
  const psql=a=>execFileSync('psql',[...args,...a],{env,stdio:['ignore','ignore','pipe']});
  await admin.connect();let creada=false;
  try{
    await admin.query(`CREATE DATABASE "${nombre}"`);creada=true;
    for(const archivo of ['test/fixtures/01_new_horizons_postgresql.sql','test/fixtures/seed-local.sql',
      'test/fixtures/fixture-migracion-test.sql','test/fixtures/02_ampliacion_formularios.sql',
      ...rutasAntesDe("090_")]) psql(['-f',archivo]);
    psql(['-c',`BEGIN; SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      INSERT INTO new_horizons.formulario_area(id,expediente_id,nino_id,area_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
        OVERRIDING SYSTEM VALUE SELECT 987650,n.expediente_id,n.nino_id,t.area_id,'GUARDERIA','BORRADOR',clock_timestamp(),1,1
        FROM new_horizons.nino n CROSS JOIN new_horizons.tipo_formulario t WHERE n.nino_id=100 AND t.codigo='GUARDERIA';
      INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES(987650);
      INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion) VALUES(987650,'Histórico','123','456','Vecina'); COMMIT;`]);
    let rechazo=false;
    try{psql(['-f',rutaComponente("090_identidad_responsable_guarderia.sql")]);}
    catch(error){if(!error.stderr?.toString().includes('requieren conciliación previa')) throw error;rechazo=true;}
    if(!rechazo) throw Error('No se protegió el responsable histórico');
    psql(['-c','TRUNCATE new_horizons.guarderia_responsable']);
    psql(['-f',rutaComponente("090_identidad_responsable_guarderia.sql")]);
    psql(['-f',rutaComponente("092_vincular_responsable_identidad_posterior.sql")]);
    psql(['-f','test/identidad-responsable-guarderia.sql']);
    const conexion={host,port:Number(port),user,password,database:nombre};
    const primero=new Client(conexion),segundo=new Client(conexion);
    await primero.connect(); await segundo.connect();
    try {
      for (const c of [primero,segundo]) {
        await c.query('BEGIN');
        await c.query("SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo concurrente',true)");
      }
      await primero.query("INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion) VALUES(987650,'Concurrente','1234567899999','12345678','Vecina')");
      const insercion=segundo.query("INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento,telefono) VALUES('Concurrente','1234567899999','DPI_CUI','12345678') RETURNING id");
      await new Promise(resolve=>setTimeout(resolve,100));
      await primero.query('COMMIT');
      const persona=await insercion;
      await segundo.query('COMMIT');
      const vinculo=await primero.query("SELECT persona_relacionada_id FROM new_horizons.guarderia_responsable WHERE cui='1234567899999'");
      if(vinculo.rows[0]?.persona_relacionada_id!==persona.rows[0].id) throw Error('La creación concurrente no vinculó la identidad');
      for (const c of [primero,segundo]) {
        await c.query('BEGIN');
        await c.query("SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo concurrente',true)");
      }
      const personaPrimero=await primero.query("INSERT INTO new_horizons.persona_relacionada(nombre,cui,tipo_documento,telefono) VALUES('Concurrente dos','1234567888888','DPI_CUI','12345678') RETURNING id");
      const responsableDespues=segundo.query("INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,telefono,relacion) VALUES(987650,'Concurrente dos','1234567888888','12345678','Vecina') RETURNING persona_relacionada_id");
      await new Promise(resolve=>setTimeout(resolve,100));
      await primero.query('COMMIT');
      const guardado=await responsableDespues;
      await segundo.query('COMMIT');
      if(guardado.rows[0].persona_relacionada_id!==personaPrimero.rows[0].id) throw Error('La identidad concurrente no se encontró');
    } finally { await primero.end();await segundo.end(); }
    console.log('Identidad compartida y fotografía del responsable verificadas.');
  }finally{if(creada) await admin.query(`DROP DATABASE "${nombre}"`);await admin.end();}
}
main().catch(error=>{console.error(error.stderr?.toString()||error.message);process.exitCode=1;});
