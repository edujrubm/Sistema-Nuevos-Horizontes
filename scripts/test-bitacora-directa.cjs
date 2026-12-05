const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
// Prueba el cambio sólo en una base desechable creada por el ensayo.
const { Client } = require("pg");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const manifest = require("../database/migrations/manifest.json");
async function main() {
  const {
    DATABASE_HOST: host,
    DATABASE_USER: user,
    DATABASE_PASSWORD: password,
  } = process.env;
  const port = String(process.env.DATABASE_PORT || 5432);
  if (
    !["localhost", "127.0.0.1", "::1"].includes(host) ||
    process.env.DATABASE_NAME !== "new_horizons"
  )
    throw new Error("El ensayo requiere la base local new_horizons.");
  const nombre = `codex_bitacora_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({
    host,
    port: Number(port),
    user,
    password,
    database: "postgres",
  });
  const env = { ...process.env, PGPASSWORD: password };
  const args = [
    "-X",
    "-q",
    "-v",
    "ON_ERROR_STOP=1",
    "-h",
    host,
    "-p",
    port,
    "-U",
    user,
    "-d",
    nombre,
  ];
  const psql = (argumentos) =>
    execFileSync("psql", [...args, ...argumentos], {
      env,
      stdio: ["ignore", "ignore", "pipe"],
    });
  await admin.connect();
  let creada = false;
  try {
    await admin.query(`CREATE DATABASE "${nombre}"`);
    creada = true;
    for (const archivo of [
      "test/fixtures/01_new_horizons_postgresql.sql",
      "test/fixtures/seed-local.sql",
      "test/fixtures/fixture-migracion-test.sql",
      "test/fixtures/02_ampliacion_formularios.sql",
      ...manifest.migraciones
        .filter((m) => m.archivo < "067_")
        .map((m) => `database/migrations/${m.archivo}`),
    ]) {
      psql(["-f", archivo]);
    }
    psql([
      "-c",
      `BEGIN;
      SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Ensayo',true);
      WITH b AS (INSERT INTO new_horizons.beneficiaria(nombre) VALUES ('Ensayo') RETURNING id_beneficiaria),
           ex AS (INSERT INTO new_horizons.expediente(beneficiaria_id) SELECT id_beneficiaria FROM b RETURNING id_expediente)
      INSERT INTO new_horizons.entrada_evolutiva(expediente_id,area_id,tipo_accion_evolutiva_id,accion,contenido,fecha_atencion,profesional_id,capturado_por)
        SELECT ex.id_expediente,1,t.tipo_accion_evolutiva_id,'Ensayo','Ensayo',clock_timestamp(),1,1
        FROM ex CROSS JOIN new_horizons.tipo_accion_evolutiva t WHERE t.codigo='AREA_LEGAL'; COMMIT;`,
    ]);
    let rechazo = false;
    try {
      psql(["-f", rutaComponente("067_bitacora_expediente_directa.sql")]);
    } catch (error) {
      if (!error.stderr?.toString().includes("requiere conciliación"))
        throw error;
      rechazo = true;
    }
    if (!rechazo)
      throw new Error("El cambio aceptó entradas históricas sin conciliación.");
    // TRUNCATE afecta únicamente la entrada ficticia de esta base desechable.
    psql(["-c", "TRUNCATE new_horizons.entrada_evolutiva"]);
    psql(["-f", rutaComponente("067_bitacora_expediente_directa.sql")]);
    psql(["-f", "test/bitacora-directa.sql"]);
    execFileSync(
      process.execPath,
      [
        "-r",
        "ts-node/register",
        "--test",
        "test/evolucion-directa.integration.cjs",
      ],
      {
        cwd: require("node:path").resolve(__dirname, ".."),
        env: {
          ...env,
          NODE_ENV: "test",
          AUDIT_ACTOR_USERNAME: "laboratorio-local",
          AREA_TEST_NOMBRE: "Legal",
          AREA_TEST_ROL: "COORDINACION",
          EVOLUCION_TEST_HOST: "127.0.0.1",
          EVOLUCION_TEST_PORT: port,
          EVOLUCION_TEST_DATABASE: nombre,
          EVOLUCION_TEST_USER: user,
          EVOLUCION_TEST_PASSWORD: password,
        },
        stdio: "inherit",
      },
    );
    console.log(
      "Bitácora directa: identidad de expediente, niñez, acción y autoría verificadas.",
    );
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${nombre}"`);
    await admin.end();
  }
}
main().catch((error) => {
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
});
