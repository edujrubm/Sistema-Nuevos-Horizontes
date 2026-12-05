const { Client } = require('pg');

// Diagnóstico local: no lee contenido de fichas ni altera el esquema.
async function main() {
  const host = process.env.DATABASE_HOST;
  if (!['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error('El diagnóstico sólo admite PostgreSQL local.');
  }
  const client = new Client({
    host,
    port: Number(process.env.DATABASE_PORT || 5432),
    database: process.env.DATABASE_NAME,
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    ssl: false,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const tablas = [
      'ficha_inicial', 'ficha_atencion',
      'ficha_inicial_seccion', 'ficha_atencion_seccion',
      'agresores_ficha_inicial', 'agresores_ficha_atencion',
      'ficha_inicial_motivo_consulta', 'ficha_atencion_motivo_consulta',
      'ficha_inicial_situacion_socioeconomica', 'ficha_atencion_situacion_socioeconomica',
      'ficha_inicial_sit_riesgo', 'ficha_atencion_sit_riesgo',
      'ficha_inicial_tipo_violencia', 'ficha_atencion_tipo_violencia',
      'ficha_inicial_agresion', 'ficha_atencion_agresion',
      'ficha_inicial_objeto_agresion', 'ficha_atencion_objeto_agresion',
    ];
    const resultado = [];
    for (const tabla of tablas) {
      const { rows: [objeto] } = await client.query(
        `SELECT c.relkind, EXISTS (
           SELECT 1 FROM pg_constraint p WHERE p.conrelid=c.oid AND p.contype='p'
         ) AS clave_primaria
         FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
         WHERE n.nspname='new_horizons' AND c.relname=$1 AND c.relkind IN ('r','p')`,
        [tabla],
      );
      if (!objeto) {
        resultado.push({ tabla, existe: false });
        continue;
      }
      // Los nombres proceden de la lista fija anterior, nunca de la entrada.
      const { rows: [conteo] } = await client.query(
        `SELECT count(*)::text AS filas FROM new_horizons."${tabla}"`,
      );
      resultado.push({ tabla, existe: true, clavePrimaria: objeto.clave_primaria, filas: conteo.filas });
    }
    const { rows: [auditoria] } = await client.query(
      `SELECT position('id_ficha_inicial' IN pg_get_functiondef(p.oid)) > 0 AS inicial,
              position('id_ficha_atencion' IN pg_get_functiondef(p.oid)) > 0 AS atencion
       FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
       WHERE n.nspname='new_horizons' AND p.proname='auditar' AND p.pronargs=0`,
    );
    await client.query('ROLLBACK');
    console.log(JSON.stringify({ tablas: resultado, auditoria: auditoria ?? null }, null, 2));
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('No se pudo inspeccionar la transición:', error.code || error.message);
  process.exitCode = 1;
});
