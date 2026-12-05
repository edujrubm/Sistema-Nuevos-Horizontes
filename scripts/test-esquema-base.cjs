// Restaura sólo el esquema en una base local desechable y compara su definición.
const { Client } = require('pg');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');

async function main() {
  const { DATABASE_HOST: host, DATABASE_USER: user, DATABASE_PASSWORD: password } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (!['localhost', '127.0.0.1', '::1'].includes(host) || process.env.DATABASE_NAME !== 'new_horizons') {
    throw new Error('La verificación sólo admite la base local new_horizons.');
  }
  const nombre = `codex_base_${randomUUID().replaceAll('-', '')}`;
  const env = { ...process.env, PGPASSWORD: password };
  const admin = new Client({ host, port: Number(port), user, password, database: 'postgres' });
  await admin.connect();
  let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`);
    creada = true;
    execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user,
      '-d', nombre, '-f', 'database/schema/001_esquema_base.sql'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    // El archivo documental y el catálogo sin uso se conservan sólo en la base anterior.
    const dump = (base) => execFileSync('pg_dump', ['--schema-only', '--no-owner', '--schema=new_horizons',
      '--exclude-table=new_horizons.archivo_revision_documental', '--exclude-table=new_horizons.parentesco',
      '-h', host, '-p', port, '-U', user, '-d', base], { env, encoding: 'utf8', maxBuffer: 50_000_000 });
    const normalizar = (s) => s.split('\n').filter((linea) =>
      !/^\\(un)?restrict\b/.test(linea) && !/^-- Dumped (from|by)/.test(linea) &&
      !/^SET transaction_timeout =/.test(linea)).join('\n')
      // PostgreSQL 16 reescribe este elenco al restaurar una expresión equivalente.
      .replace(/\(ARRAY\[((?:'[^']*'::character varying)(?:, '[^']*'::character varying)*)\]\)::text\[\]/g,
        (_, valores) => `ARRAY[${valores.split(', ').map((valor) => `(${valor})::text`).join(', ')}]`);
    if (normalizar(dump(nombre)) !== normalizar(dump(process.env.DATABASE_NAME))) {
      throw new Error('El esquema restaurado no coincide con la base local.');
    }
    const prueba = new Client({ host, port: Number(port), user, password, database: nombre });
    await prueba.connect();
    try {
      const archivo = await prueba.query("SELECT to_regclass('new_horizons.archivo_revision_documental') AS tabla");
      if (archivo.rows[0].tabla !== null) throw new Error('La instalación nueva contiene el archivo documental histórico.');
      const parentesco = await prueba.query("SELECT to_regclass('new_horizons.parentesco') AS tabla");
      if (parentesco.rows[0].tabla !== null) throw new Error('La instalación nueva contiene el catálogo de parentescos retirado.');
      const estudio = await prueba.query(`SELECT to_regclass('new_horizons.estado_estudio') AS tabla,
        EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name='beneficiaria'
          AND column_name='estudia_actualmente' AND data_type='boolean') AS atributo`);
      if(estudio.rows[0].tabla!==null || !estudio.rows[0].atributo) throw new Error('El estado de estudio no está normalizado como booleano.');
      const albergueDerivado=await prueba.query("SELECT to_regclass('new_horizons.estado_albergue') AS tabla,to_regclass('new_horizons.v_estado_estancia_albergue') AS vista");
      if(albergueDerivado.rows[0].tabla!==null || albergueDerivado.rows[0].vista===null) throw new Error('El estado de Albergue no se obtiene de movimientos.');
      const vinculo = await prueba.query("SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name='guarderia_responsable' AND column_name IN ('relacion','parentesco_id','otro_parentesco')");
      if (vinculo.rows.length !== 1 || vinculo.rows[0].column_name !== 'relacion' || vinculo.rows[0].is_nullable !== 'NO')
        throw new Error('El vínculo de responsables no es el texto libre requerido.');
      const { rows } = await prueba.query("SELECT tablename FROM pg_tables WHERE schemaname = 'new_horizons'");
      for (const { tablename } of rows) {
        const identificador = '"' + tablename.replaceAll('"', '""') + '"';
        const result = await prueba.query(`SELECT EXISTS (SELECT 1 FROM new_horizons.${identificador}) AS hay_filas`);
        if (result.rows[0].hay_filas) throw new Error(`La tabla ${tablename} contiene datos.`);
      }
      execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user,
        '-d', nombre, '-f', 'database/seeds/002_catalogos_iniciales.sql'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
      const antes = await prueba.query("SELECT pais_id FROM new_horizons.pais WHERE nombre='Guatemala'");
      execFileSync('psql', ['-X', '-q', '-v', 'ON_ERROR_STOP=1', '-h', host, '-p', port, '-U', user,
        '-d', nombre, '-f', 'database/seeds/003_paises_miembros_onu.sql'], { env, stdio: ['ignore', 'ignore', 'pipe'] });
      const despues = await prueba.query("SELECT pais_id FROM new_horizons.pais WHERE nombre='Guatemala'");
      if (antes.rows.length !== 1 || despues.rows.length !== 1 || antes.rows[0].pais_id !== despues.rows[0].pais_id)
        throw new Error('No se conservó la identidad de Guatemala.');
      const { rows: [catalogos] } = await prueba.query(`SELECT
        (SELECT count(*)::int FROM new_horizons.area) AS areas,
        (SELECT count(*)::int FROM new_horizons.tipo_formulario) AS tipos_formulario,
        (SELECT count(*)::int FROM new_horizons.pais) AS paises,
        (SELECT count(*)::int FROM new_horizons.departamento) AS departamentos,
        (SELECT count(*)::int FROM new_horizons.municipio) AS municipios,
        (SELECT count(*)::int FROM new_horizons.tipo_accion_evolutiva) AS acciones,
        (SELECT count(*)::int FROM new_horizons.tipo_categoria_residencial) AS categorias,
        (SELECT count(*)::int FROM new_horizons.parentesco_acompanante) AS parentescos_acompanante,
        (SELECT count(*)::int FROM new_horizons.duracion_agresion) AS duraciones,
        (SELECT count(*)::int FROM new_horizons.estado_formulario WHERE codigo IN ('BORRADOR','CONFIRMADO','DESCARTADO')) AS estados,
        (SELECT count(*)::int FROM new_horizons.usuario) AS usuarios,
        (SELECT count(*)::int FROM new_horizons.ocupacion WHERE nombre='Otra') AS ocupacion_otra,
        (SELECT count(*)::int FROM new_horizons.ocupacion WHERE nombre IN
          ('Profesional con maestría', 'Profesional en Maestría')) AS ocupaciones_ambiguas`);
      const asociaciones = await prueba.query(`SELECT t.codigo, a.nombre_area
        FROM new_horizons.tipo_formulario t JOIN new_horizons.area a ON a.id_area = t.area_id`);
      const albergue = await prueba.query("SELECT count(*)::int AS total FROM new_horizons.area WHERE nombre_area = 'Albergue Temporal'");
      const esperadas = {
        PSICOLOGIA_MUJER: 'Psicología', PSICOLOGIA_NINEZ: 'Psicología', SOCIAL: 'Trabajo Social',
        MEDICINA_NINEZ: 'Medicina', MEDICINA_ADOLESCENTE: 'Medicina', MEDICINA_MUJER: 'Medicina',
        LEGAL: 'Legal', REFERENCIA_LEGAL: 'Legal', GUARDERIA: 'Guardería',
      };
      if (catalogos.areas !== 6 || albergue.rows[0].total !== 1 || catalogos.tipos_formulario !== 9 ||
          asociaciones.rows.some(({ codigo, nombre_area }) => esperadas[codigo] !== nombre_area)) {
        throw new Error('Las áreas o sus tipos de formulario no coinciden con la base local.');
      }
      if (catalogos.paises !== 193 || catalogos.departamentos !== 22 || catalogos.municipios < 300 || catalogos.acciones !== 18 ||
          catalogos.categorias !== 8 || catalogos.parentescos_acompanante !== 9 || catalogos.duraciones !== 4 || catalogos.estados !== 3 || catalogos.usuarios !== 0 ||
          catalogos.ocupacion_otra !== 1 || catalogos.ocupaciones_ambiguas !== 0) {
        throw new Error(`Los catálogos iniciales no cumplen las comprobaciones: ${JSON.stringify(catalogos)}`);
      }
    } finally { await prueba.end(); }
    console.log('Esquema restaurado sin datos; coincide con la base local salvo archivo documental y catálogo de parentescos excluidos. Catálogos cargados sin usuarios.');
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => { console.error(error.stderr?.toString() || error.message); process.exitCode = 1; });
