const { Client } = require(process.cwd()+'/node_modules/pg');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const assert = require('node:assert/strict');
(async()=>{
 const env=process.env;
 assert.match(env.LEGAL_TEST_DATABASE ?? "", /^legal_orm_test_[a-f0-9]{8}$/);
 assert.equal(env.LEGAL_TEST_HOST, "127.0.0.1");
 execFileSync(env.REPORTES_PSQL,['-h','127.0.0.1','-p',env.LEGAL_TEST_PORT,'-U',env.LEGAL_TEST_USER,'-d',env.LEGAL_TEST_DATABASE,'-v','ON_ERROR_STOP=1','-v','base_objetivo='+env.LEGAL_TEST_DATABASE,'-v','actor_usuario=laboratorio-local','-q','-f','database/seeds/001_persona1_datos_sinteticos.sql']);
 const db=new Client({host:'127.0.0.1',port:Number(env.LEGAL_TEST_PORT),user:env.LEGAL_TEST_USER,database:env.LEGAL_TEST_DATABASE});
 await db.connect();
 try {
  await db.query("BEGIN; SET LOCAL session_replication_role=replica");
  await db.query(`UPDATE new_horizons.ficha_atencion SET estado=CASE WHEN correlativo='SYN-FI-002' THEN 'BORRADOR' ELSE 'CONFIRMADA' END,
   creado_en=CASE correlativo WHEN 'SYN-FI-001' THEN '2026-01-01 06:00+00'::timestamptz WHEN 'SYN-FI-002' THEN '2026-01-15 06:00+00'::timestamptz ELSE '2026-02-01 06:00+00'::timestamptz END WHERE correlativo LIKE 'SYN-FI-%';
   INSERT INTO new_horizons.ficha_atencion_motivo_consulta(ficha_atencion_id,motivo_consulta_id)
   SELECT f.id_ficha_atencion,m.motivo_consulta_id FROM new_horizons.ficha_atencion f CROSS JOIN new_horizons.motivo_consulta m
   WHERE f.correlativo IN ('SYN-FI-001','SYN-FI-002','SYN-FI-003') AND m.codigo='ORIENTACION';
   INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,accion,contenido,fecha_atencion,profesional_id,capturado_por,tipo_accion_evolutiva_id)
   SELECT f.expediente_id,a.id_area,'Acción ficticia','Sesión de área ficticia','2026-01-20 12:00+00',u.id_empleado,u.id_usuario,t.tipo_accion_evolutiva_id
   FROM new_horizons.ficha_atencion f CROSS JOIN new_horizons.area a CROSS JOIN new_horizons.usuario u CROSS JOIN new_horizons.tipo_accion_evolutiva t
   WHERE f.correlativo='SYN-FI-001' AND u.nombre_usuario='laboratorio-local' LIMIT 1;
   UPDATE new_horizons.ficha_atencion SET acciones_iniciales=ARRAY['OTRA'],otra_accion_inicial='Acción ficticia manual' WHERE correlativo IN ('SYN-FI-001','SYN-FI-002','SYN-FI-003');    UPDATE new_horizons.ficha_atencion SET en_gestacion=true,en_lactancia=false WHERE correlativo='SYN-FI-001';
   UPDATE new_horizons.ficha_atencion_foto_demografica SET alfabetismo=false,nacionalidad_pais_id=NULL,etnia_id=NULL
   WHERE ficha_atencion_id=(SELECT id_ficha_atencion FROM new_horizons.ficha_atencion WHERE correlativo='SYN-FI-001');
   INSERT INTO new_horizons.nino(expediente_id,nombre,fecha_nac,genero)
   SELECT expediente_id,'Hija adulta ficticia','1985-01-01','F' FROM new_horizons.ficha_atencion WHERE correlativo='SYN-FI-001';
SET LOCAL session_replication_role=origin;`);
  const sql=fs.readFileSync('src/modules/reportes/repositories/reportes-administracion.query.ts','utf8').split(String.fromCharCode(96))[1];
  const run=async (a,b)=>(await db.query(sql,[a,b])).rows[0].data;
  const enero=await run('2026-01-01','2026-02-01');
  assert.equal(enero.escolaridad.noSabeLeerEscribir,1);
  assert.equal(enero.escolaridad.alfabetismoSinDato,0);
  assert.equal(enero.nacionalidades.find(r=>r.codigo==='SIN_DATO').cantidad,1);
  assert.equal(enero.etnias.sinDato,1);
  assert.equal(enero.hijasHijosGestacion.gestacion,1);
  const [hijos] = (await db.query("SELECT count(*)::int AS total FROM new_horizons.reporteria_hijos_periodo('2026-01-01','2026-02-01') WHERE genero='F'")).rows;
  assert.equal(enero.hijasHijosGestacion.mujeres,hijos.total);
  assert.ok(hijos.total>=1);
  assert.equal(enero.accionesPrimeraAtencion.total,1);
  assert.equal(enero.accionesPrimeraAtencion.filas.find(r=>r.codigo==='OTRA').cantidad,1);
  assert.notDeepEqual(enero.accionesPrimeraAtencion,enero.motivosVisita);
  const febrero=await run('2026-02-01','2026-03-01');
  assert.equal(febrero.accionesPrimeraAtencion.total,1);
  const marzo=await run('2026-03-01','2026-04-01');
  assert.equal(marzo.accionesPrimeraAtencion.total,0);
  const { ReportesRepository } = require(process.cwd()+'/dist/modules/reportes/repositories/reportes.repository');
  const repo = new ReportesRepository({query:async (sql,args)=>(await db.query(sql,args)).rows});
  for(const tipo of ['ANUAL','MINGOB']) {
    const meses=[['2026-01-01','2026-02-01'],['2026-02-01','2026-03-01'],['2026-03-01','2026-04-01']];
    for (const [inicio,fin] of meses) {
      const filas=await repo.listarPersonas(inicio,fin,{tipo,limite:25});
      assert.equal(filas.length,(await run(inicio,fin)).mujeresAtendidas.total);
      if(filas.length) assert.equal(filas[0].fecha,inicio);
    }
    const anual=await repo.listarPersonas('2026-01-01','2027-01-01',{tipo,limite:1});
    assert.equal(anual.length,2);
    const siguiente=await repo.listarPersonas('2026-01-01','2027-01-01',{tipo,limite:1,cursor:anual[0].id});
    assert.equal(siguiente[0].id,anual[1].id);
  }
  console.log('Listados ANUAL y MINGOB alineados con consolidado; fecha local y cursor verificados.');
  console.log('Bloque 17: enero 1, febrero 1, marzo 0. Borrador y hoja evolutiva excluidos.');
  const rangos=sql.match(/rangos_edad\(orden,codigo,nombre,edad_minima,edad_maxima\) AS \(VALUES[\s\S]*?(?=, edades AS)/)[0];
  const {rows: limites}=await db.query(`WITH ${rangos}
    SELECT e.edad,array_agg(r.codigo) AS bandas FROM generate_series(0,125) e(edad)
    LEFT JOIN rangos_edad r ON e.edad>=r.edad_minima AND (r.edad_maxima IS NULL OR e.edad<=r.edad_maxima)
    GROUP BY e.edad ORDER BY e.edad`);
  const esperados=['0_5','6_10','11_15','16_20','21_25','26_30','31_35','36_40','41_45','46_50','51_55','56_60','61_MAS'];
  for(const fila of limites) assert.deepEqual(fila.bandas,[esperados[fila.edad<=5?0:Math.min(12,Math.floor((fila.edad-1)/5))]]);
  const fuente=fs.readFileSync('frontend/src/modules/admission/config/admission-pages.ts','utf8')
    .split('name: "accionesIniciales"')[1].split('name: "otraAccionInicial"')[0];
  const codigos=[...fuente.matchAll(/value: "([A-Z_]+)"/g)].map(m=>m[1]);
  assert.equal(codigos.length,19);
  assert.deepEqual(enero.accionesPrimeraAtencion.filas.map(r=>r.codigo),codigos);
  await db.query("SET LOCAL session_replication_role=replica");
  for(const codigo of codigos) {
    await db.query("UPDATE new_horizons.ficha_atencion SET acciones_iniciales=ARRAY[$1::text], otra_accion_inicial=CASE WHEN $1='OTRA' THEN 'Acción ficticia' END WHERE correlativo='SYN-FI-001'",[codigo]);
    const reporte=await run('2026-01-01','2026-02-01');
    assert.equal(reporte.accionesPrimeraAtencion.total,1);
    assert.deepEqual(reporte.accionesPrimeraAtencion.filas.filter(f=>f.cantidad>0).map(f=>f.codigo),[codigo]);
  }
  console.log('13 rangos sin solapamientos ni huecos entre 0 y 125; 19 códigos de acciones verificados.');
  const permisos=(await db.query(`SELECT r.tipo_rol,p.tipo_permisos FROM new_horizons.rol_permisos_por_recurso rp
    JOIN new_horizons.rol r USING(id_rol) JOIN new_horizons.permisos p USING(id_permisos)
    JOIN new_horizons.recursos re USING(id_recursos)
    WHERE re.tipo_recursos='reportes_institucionales' AND p.tipo_permisos IN ('consultar','imprimir','exportar')
    ORDER BY 1,2`)).rows;
  assert.deepEqual(permisos.map(x=>x.tipo_rol+':'+x.tipo_permisos),
    ['administrador_general','directora'].flatMap(rol=>['consultar','exportar','imprimir'].map(p=>rol+':'+p)));
  const {ReportesService}=require(process.cwd()+'/dist/modules/reportes/reportes.service');
  for(const tipo of ['ANUAL','MINGOB']) {
    const service=new ReportesService(repo);
    const mensual=(await service.exportarPersonas({anio:'2026',mes:'1',tipo,limite:1},'excel')).toString('utf8');
    const anual=(await service.exportarPersonas({anio:'2026',tipo,limite:1},'excel')).toString('utf8');
    assert.equal((mensual.match(/<Row>/g)||[]).length,2);
    assert.equal((anual.match(/<Row>/g)||[]).length,1+(await run('2026-01-01','2027-01-01')).mujeresAtendidas.total);
    assert.match(mensual,/2026-01-01/);
    assert.doesNotMatch(mensual,/2026-02-01/);
  }
  console.log('Permisos institucionales y exportación Excel de ambos listados verificados.');
  const { Reflector } = require('@nestjs/core');
  const { ReportesController } = require('../dist/modules/reportes/reportes.controller');
  const { PermisosGuard } = require('../dist/modules/seguridad/guards/permisos.guard');
  const guard = new PermisosGuard(new Reflector(), { query: async (sql, args) => (await db.query(sql,args)).rows });
  const roles = (await db.query("SELECT id_rol,tipo_rol FROM new_horizons.rol WHERE tipo_rol IN ('administrador_general','directora','secretaria')")).rows;
  assert.equal(roles.length,3);
  for (const endpoint of ['consultarAdministracion','listarPersonas','exportarPersonas','imprimirPersonas']) {
    const contexto = usuario => ({
      getHandler: () => ReportesController.prototype[endpoint],
      getClass: () => ReportesController,
      switchToHttp: () => ({getRequest: () => ({usuario})}),
    });
    await assert.rejects(guard.canActivate(contexto(undefined)), {status:403});
    for (const rol of roles) {
      const decision = guard.canActivate(contexto({id_rol:rol.id_rol,id_usuario:'0'}));
      if (rol.tipo_rol==='secretaria') await assert.rejects(decision,{status:403});
      else assert.equal(await decision,true);
    }
  }
  const sumar = filas => filas.reduce((acum,fila)=>acum+fila.cantidad,0);
  for (const reporte of [enero,febrero,marzo]) {
    const total = reporte.mujeresAtendidas.total;
    for (const clave of ['edades','estadoCivil','escolaridad','ocupaciones','etnias']) {
      assert.equal(sumar(reporte[clave].filas)+reporte[clave].sinDato,total,clave);
    }
    for (const clave of ['nacionalidades','procedencias']) assert.equal(sumar(reporte[clave]),total,clave);
    for (const clave of ['origenReferencia','personasAgresoras','tiposViolencia','motivosVisita','referenciasInternas','referenciasExternas','accionesPrimeraAtencion']) {
      assert.equal(sumar(reporte[clave].filas),reporte[clave].total,clave);
      if (reporte === marzo) assert.equal(reporte[clave].total,0,clave);
    }
    const {escolaridad} = reporte;
    assert.equal(escolaridad.sabeLeerEscribir+escolaridad.noSabeLeerEscribir+escolaridad.alfabetismoSinDato,total);
  }
  console.log('Filas y totales conciliados; permisos de los cuatro métodos comprobados mediante el guard.');
  await db.query('ROLLBACK');
 } finally {await db.end();}
})().catch(e=>{console.error(e);process.exitCode=1;});