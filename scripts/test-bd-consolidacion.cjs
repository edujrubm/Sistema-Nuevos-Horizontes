// Aplica la serie activa completa únicamente en una base PostgreSQL local desechable.
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const path = require("node:path");
const { Client } = require("pg");
const manifest = require("../database/migrations/manifest.json");

async function main() {
  const host = process.env.DATABASE_HOST;
  if (
    !["127.0.0.1", "localhost", "::1"].includes(host) ||
    process.env.DATABASE_SSL === "true"
  )
    throw new Error("El ensayo requiere PostgreSQL local sin SSL remoto.");
  const database = `codex_ficha_${randomUUID().replaceAll("-", "")}`;
  const config = {
    host,
    port: Number(process.env.DATABASE_PORT || 5432),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: "template1",
    connectionTimeoutMillis: 5000,
  };
  const admin = new Client(config);
  let creada = false;
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${database}"`);
    creada = true;
    const env = {
      ...process.env,
      PGPASSWORD: config.password,
      FICHA_TEST_HOST: "127.0.0.1",
      FICHA_TEST_PORT: String(config.port),
      FICHA_TEST_DATABASE: database,
      FICHA_TEST_USER: config.user,
      FICHA_TEST_PASSWORD: config.password,
    };
    const psql = process.env.QA_POSTGRES_BIN
      ? path.join(
          process.env.QA_POSTGRES_BIN,
          process.platform === "win32" ? "psql.exe" : "psql",
        )
      : "psql";
    const scripts = [
      "test/fixtures/01_new_horizons_postgresql.sql",
      "test/fixtures/seed-local.sql",
      "test/fixtures/fixture-migracion-test.sql",
      "test/fixtures/02_ampliacion_formularios.sql",
      ...manifest.migraciones.map(
        ({ archivo }) => `database/migrations/${archivo}`,
      ),
    ];
    for (const script of scripts) {
      try {
        execFileSync(
          psql,
          [
            "-X",
            "-v",
            "ON_ERROR_STOP=1",
            "-q",
            "-h",
            host,
            "-p",
            String(config.port),
            "-U",
            config.user,
            "-d",
            database,
            "-f",
            script,
          ],
          {
            cwd: path.resolve(__dirname, ".."),
            env,
            stdio: ["ignore", "ignore", "pipe"],
          },
        );
      } catch (error) {
        throw new Error(
          `Falló ${script}: ${error.stderr?.toString().trim() || error.message}`,
        );
      }
    }
    const prueba = new Client({ ...config, database });
    await prueba.connect();
    try {
      const {
        rows: [estado],
      } = await prueba.query(`SELECT
        (SELECT count(*)::int FROM pg_tables WHERE schemaname='new_horizons') AS tablas,
        to_regclass('new_horizons.ficha_atencion') IS NOT NULL AS ficha,
        to_regclass('new_horizons.persona_relacionada') IS NOT NULL AS identidad,
        to_regclass('new_horizons.v_estado_estancia_albergue') IS NOT NULL AS estado_albergue,
        to_regclass('new_horizons.ficha_inicial') IS NULL AS sin_ficha_heredada,
        to_regclass('new_horizons.area_residencial') IS NULL AS sin_area_residencial,
        to_regclass('new_horizons.estado_estudio') IS NULL AS sin_estado_estudio,
        NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema='new_horizons'
            AND table_name IN ('entrada_evolutiva','documento_area','derivacion_area')
            AND column_name='formulario_id'
        ) AS vinculos_directos,
        NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema='new_horizons' AND table_name='formulario_area'
            AND column_name='area_id'
        ) AS formulario_normalizado`);
      const validaciones = Object.entries(estado).filter(
        ([clave, valor]) => clave !== "tablas" && valor !== true,
      );
      if (estado.tablas !== 90 || validaciones.length)
        throw new Error(`Estado final inesperado: ${JSON.stringify(estado)}`);
    } finally {
      await prueba.end();
    }
    console.log(
      `Serie activa aprobada: ${manifest.migraciones.length} migraciones, incluidas 7 consolidadas.`,
    );
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${database}"`);
    await admin.end();
  }
}

main().catch((error) => {
  console.error("No se completó el ensayo de consolidación:", error.message);
  process.exitCode = 1;
});
