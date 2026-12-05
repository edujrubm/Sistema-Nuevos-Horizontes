const { Client } = require('pg');

// No devuelve identificadores ni contenido personal: sólo cantidades para
// planificar la conciliación antes de transformar el esquema de identidad.
const consultaHistorica = `
WITH fuentes AS (
  SELECT cui,nombre,telefono,direccion,false AS documento_sin_tipo FROM new_horizons.padre_nino
  UNION ALL
  SELECT CASE WHEN tipo_documento='DPI_CUI' OR tipo_documento IS NULL THEN cui END,nombre,telefono,lugar_residencia,
    (tipo_documento IS NULL AND cui IS NOT NULL AND btrim(cui)<>'') FROM new_horizons.agresor
), normalizadas AS (
  SELECT CASE WHEN cui IS NULL OR btrim(cui)='' THEN NULL ELSE cui END AS documento,
    documento_sin_tipo,
    CASE WHEN nombre IS NULL OR btrim(nombre)='' THEN NULL ELSE nombre END AS nombre,
    CASE WHEN telefono IS NULL OR btrim(telefono)='' THEN NULL ELSE telefono END AS telefono,
    CASE WHEN direccion IS NULL OR btrim(direccion)='' THEN NULL ELSE direccion END AS direccion
  FROM fuentes
)
SELECT (SELECT count(*)::int FROM normalizadas) AS registros,
  (SELECT count(*)::int FROM normalizadas WHERE documento IS NULL) AS sin_dpi_cui,
  (SELECT count(*)::int FROM normalizadas WHERE documento_sin_tipo) AS documento_sin_tipo,
  (SELECT count(*)::int FROM normalizadas WHERE nombre IS NULL) AS sin_nombre,
  (SELECT count(*)::int FROM new_horizons.v_conciliacion_identidades WHERE NOT requiere_revision) AS grupos_unificables,
  (SELECT count(*)::int FROM new_horizons.v_conciliacion_identidades WHERE requiere_revision) AS grupos_revision,
  (SELECT coalesce(sum(registros),0)::int FROM new_horizons.v_conciliacion_identidades WHERE requiere_revision) AS registros_en_revision`;

// En el modelo consolidado cada identidad tiene un solo registro y puede tener ambos roles.
const consulta = `SELECT
  (SELECT count(*)::int FROM new_horizons.persona_relacionada) AS personas,
  (SELECT count(*)::int FROM new_horizons.persona_relacionada WHERE cui IS NULL OR btrim(cui)='') AS sin_documento,
  (SELECT count(*)::int FROM new_horizons.padre_nino) AS vinculos_padre,
  (SELECT count(*)::int FROM new_horizons.agresor) AS roles_agresor,
  (SELECT count(DISTINCT p.persona_id)::int FROM new_horizons.padre_nino p
    JOIN new_horizons.agresor a ON a.persona_id=p.persona_id) AS personas_con_ambos_roles`;

async function main() {
  const host = process.env.DATABASE_HOST;
  const database = process.env.DATABASE_NAME;
  if (!['127.0.0.1', 'localhost', '::1'].includes(host) || database !== 'new_horizons')
    throw new Error('La inspección sólo admite la base local new_horizons.');
  const client = new Client({ host, database, port: Number(process.env.DATABASE_PORT || 5432),
    user: process.env.DATABASE_USER, password: process.env.DATABASE_PASSWORD });
  await client.connect();
  try {
    await client.query('BEGIN READ ONLY');
    const { rows } = await client.query(consulta);
    await client.query('COMMIT');
    console.log(JSON.stringify(rows[0]));
  } finally {
    await client.end();
  }
}

if (require.main === module) main().catch((error) => {
  console.error('No se completó la inspección de identidades:', error.message);
  process.exitCode = 1;
});

module.exports = { consulta, consultaHistorica };
