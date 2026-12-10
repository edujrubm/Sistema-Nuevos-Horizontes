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
 const service=new DocumentosService({}, {}, {}, {});
 for(const anulado_en of [null,new Date('2026-11-24T12:00:00Z')]){
  const result=service.presentar({id:'67',formulario_id:'2',version_registro:3,anulado_en,
   autor_nombre:'Profesional ficticio',motivo_cambio:'Corrección ficticia',objeto_privado:'privado',
   estado_revision_codigo:'REVISADO',revisado_por:'1',revisado_en:new Date(),columna_interna_futura:'privado'});
  assert.equal(result.versionRegistro,3);
  assert.equal(result.autorNombre,'Profesional ficticio');assert.equal(result.motivoCambio,'Corrección ficticia');
  assert.equal(result.estado,anulado_en?'ANULADO':'VIGENTE');
  for(const key of ['formularioId','objetoPrivado','estadoRevisionCodigo','revisadoPor','revisadoEn','columnaInternaFutura'])assert.equal(Object.hasOwn(result,key),false);
 }
});

test('Documentos: la descarga autoriza el documento antes de leer sus metadatos', async () => {
  const { createHash } = require('node:crypto');
  const { tmpdir } = require('node:os');
  const { DocumentosService } = require('../dist/modules/documentos/documentos.service');
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'nh-pdf-unit-'));
  const previous = process.env.DOCUMENTOS_DIR;
  try {
    process.env.DOCUMENTOS_DIR = dir;
    const pdf = fs.readFileSync('test/fixtures/documento.pdf');
    const pdfPath = path.join(dir, 'documento.pdf');
    fs.writeFileSync(pdfPath, pdf);
    const metadatos = {
      objeto_privado: 'documento.pdf',
      tamano_bytes: pdf.length,
      sha256: createHash('sha256').update(pdf).digest('hex'),
    };
    const consultas = [];
    const usuario = { id_usuario: '1' };
    const servicio = new DocumentosService(
      {},
      {},
      {
        async documento(id) { consultas.push(['documento', id]); return metadatos; },
      },
      { async exigir(id, actor) { consultas.push(['autorización', id, actor]); } },
    );

    assert.deepEqual(await servicio.archivo('67', usuario), pdf);
    assert.deepEqual(consultas, [['autorización', '67', usuario], ['documento', '67']]);

    const alterado = Buffer.from(pdf);
    alterado[0] ^= 1;
    fs.writeFileSync(pdfPath, alterado);
    await assert.rejects(servicio.archivo('67', usuario), { codigo: 'INTEGRIDAD_DOCUMENTO_NO_VERIFICADA' });
  } finally {
    if (previous === undefined) delete process.env.DOCUMENTOS_DIR;
    else process.env.DOCUMENTOS_DIR = previous;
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
  const usuario = { id_usuario: '1' };
  const service = new CargaPdfService({
    async registrar(_beneficiaria, _dto, metadata, actor) {
      assert.equal(actor, usuario);
      registered = metadata;
    },
  }, { async exigirCarga(formulario, beneficiaria, actor) {
    assert.deepEqual([formulario, beneficiaria, actor], ['2', '1', usuario]);
  } });
  try {
    process.env.DOCUMENTOS_DIR = directory;
    await service.cargar('1', { formularioId: '2', categoria: 'Prueba' }, {
      buffer: pdf,
      originalname: 'documento.pdf',
      mimetype: 'application/pdf',
      size: pdf.length,
    }, usuario);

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
