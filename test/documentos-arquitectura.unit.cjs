const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(path.join(dir,e.name)):[path.join(dir,e.name)]);}
test('Documentos: controladores y servicios no ejecutan persistencia',()=>{
 for(const module of ['documentos'])for(const f of files('src/modules/'+module).filter(f=>/\.(service|controller)\.ts$/.test(f))){assert.doesNotMatch(fs.readFileSync(f,'utf8'),/\.query\s*\(|\.createQueryBuilder\s*\(|\.getRepository\s*\(/,f);}
});
test('Documentos: no dependen de implementaciones privadas de otras áreas',()=>{
 for(const module of ['documentos'])for(const f of files('src/modules/'+module).filter(f=>f.endsWith('.ts'))){assert.doesNotMatch(fs.readFileSync(f,'utf8'),/from\s+["'][^"']*(?:formularios\/(?:legal|social|guarderia)\/|evolucion\/dto)/,f);}
});

test('Documentos: un niño ausente nunca amplía la consulta de inscripción',async()=>{const {DocumentosRepository}=require('../dist/modules/documentos/repositories/documentos.repository');let calls=0;const repository=new DocumentosRepository({}, {manager:{getRepository(){calls++;throw Error('No debe consultar')}}});for(const id of [null,undefined,''])assert.equal(await repository.inscrito(id),false);assert.equal(calls,0);});

test('Documentos: el contrato público excluye claves privadas y metadatos retirados',()=>{
 const {DocumentosService}=require('../dist/modules/documentos/documentos.service');
 const service=new DocumentosService({}, {}, {});
 for(const anulado_en of [null,new Date('2026-11-24T12:00:00Z')]){
  const result=service.presentar({id:'67',formulario_id:'2',version_registro:3,anulado_en,
   autor_nombre:'Profesional ficticio',motivo_cambio:'Corrección ficticia',objeto_privado:'privado',
   estado_revision_codigo:'REVISADO',revisado_por:'1',revisado_en:new Date(),columna_interna_futura:'privado'});
  assert.equal(result.formularioId,'2');assert.equal(result.versionRegistro,3);
  assert.equal(result.autorNombre,'Profesional ficticio');assert.equal(result.motivoCambio,'Corrección ficticia');
  assert.equal(result.estado,anulado_en?'ANULADO':'VIGENTE');
  for(const key of ['objetoPrivado','estadoRevisionCodigo','revisadoPor','revisadoEn','columnaInternaFutura'])assert.equal(Object.hasOwn(result,key),false);
 }
});

test('Documentos: la descarga verifica el formulario de los metadatos que utiliza', async () => {
  const { createHash } = require('node:crypto');
  const { tmpdir } = require('node:os');
  const { DocumentosService } = require('../dist/modules/documentos/documentos.service');
  const { AmbitoLocalService } = require('../dist/common/registros-area/ambito-local.service');
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'nh-pdf-unit-'));
  const previous = {
    DOCUMENTOS_DIR: process.env.DOCUMENTOS_DIR,
    NODE_ENV: process.env.NODE_ENV,
    AREA_TEST_NOMBRE: process.env.AREA_TEST_NOMBRE,
  };
  try {
    Object.assign(process.env, { DOCUMENTOS_DIR: dir, NODE_ENV: 'test', AREA_TEST_NOMBRE: 'Legal' });
    const pdf = fs.readFileSync('test/fixtures/documento.pdf');
    const pdfPath = path.join(dir, 'documento.pdf');
    fs.writeFileSync(pdfPath, pdf);
    const metadatos = {
      formulario_id: '24',
      objeto_privado: 'documento.pdf',
      tamano_bytes: pdf.length,
      sha256: createHash('sha256').update(pdf).digest('hex'),
    };
    const consultas = [];
    const servicio = new DocumentosService(
      { async formulario(id) { consultas.push(['formulario', id]); return { area_id: '8', tipo: 'LEGAL' }; } },
      new AmbitoLocalService(),
      {
        async documento(id) { consultas.push(['documento', id]); return metadatos; },
        async areaNombre(id) { consultas.push(['area', id]); return 'Legal'; },
      },
    );

    assert.deepEqual(await servicio.archivo('67'), pdf);
    assert.deepEqual(consultas, [['documento', '67'], ['formulario', '24'], ['area', '8']]);

    const alterado = Buffer.from(pdf);
    alterado[0] ^= 1;
    fs.writeFileSync(pdfPath, alterado);
    await assert.rejects(servicio.archivo('67'), { codigo: 'INTEGRIDAD_DOCUMENTO_NO_VERIFICADA' });
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    fs.rmSync(dir, { recursive: true });
  }
});

test('Documentos: los PDF y directorios nuevos se crean con acceso exclusivo del propietario', {
  skip: process.platform === 'win32',
}, async () => {
  const { tmpdir } = require('node:os');
  const { CargaPdfService } = require('../dist/modules/documentos/carga-pdf.service');
  const root = fs.mkdtempSync(path.join(tmpdir(), 'nh-pdf-permisos-'));
  const directory = path.join(root, 'privado');
  const previous = process.env.DOCUMENTOS_DIR;
  const pdf = fs.readFileSync('test/fixtures/documento.pdf');
  let registered;
  const service = new CargaPdfService({
    async registrar(_beneficiaria, _dto, metadata) {
      registered = metadata;
    },
  }, { area: () => 'Legal' });
  try {
    process.env.DOCUMENTOS_DIR = directory;
    await service.cargar('1', { formularioId: '2', categoria: 'Prueba' }, {
      buffer: pdf,
      originalname: 'documento.pdf',
      mimetype: 'application/pdf',
      size: pdf.length,
    });

    const file = path.join(directory, registered.key);
    assert.equal(fs.statSync(directory).mode & 0o077, 0);
    assert.equal(fs.statSync(file).mode & 0o077, 0);
    assert.deepEqual(fs.readFileSync(file), pdf);
  } finally {
    if (previous === undefined) delete process.env.DOCUMENTOS_DIR;
    else process.env.DOCUMENTOS_DIR = previous;
    fs.rmSync(root, { recursive: true });
  }
});
