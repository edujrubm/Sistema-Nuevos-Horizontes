const { rutaComponente, rutasAntesDe } = require("./migraciones-consolidadas.cjs");
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { Client } = require("pg");
const { DataSource } = require("typeorm");
const {
  ReportesRepository,
} = require("../dist/modules/reportes/repositories/reportes.repository.js");

const raiz = path.resolve(__dirname, "..");

async function main() {
  const host = process.env.DATABASE_HOST;
  if (!["127.0.0.1", "localhost", "::1"].includes(host))
    throw new Error("El ensayo requiere PostgreSQL local.");
  const puerto = Number(process.env.DATABASE_PORT || 5432);
  const usuario = process.env.DATABASE_USER;
  const password = process.env.DATABASE_PASSWORD;
  const base = `codex_reportes_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({
    host,
    port: puerto,
    user: usuario,
    password,
    database: "template1",
  });
  let creada = false;
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${base}"`);
    creada = true;
    const entorno = { ...process.env, PGPASSWORD: password };
    const argumentos = [
      "-X",
      "-q",
      "-v",
      "ON_ERROR_STOP=1",
      "-h",
      host,
      "-p",
      String(puerto),
      "-U",
      usuario,
      "-d",
      base,
    ];
    for (const archivo of [
      "database/schema/001_esquema_base.sql",
      "database/seeds/002_catalogos_iniciales.sql",
      "database/seeds/003_paises_miembros_onu.sql",
      rutaComponente("034_catalogos_reportes_administracion.sql"),
      "test/categorias-reportes-administracion.sql",
    ])
      execFileSync("psql", [...argumentos, "-f", archivo], {
        cwd: raiz,
        env: entorno,
        stdio: ["ignore", "ignore", "pipe"],
      });

    const dataSource = new DataSource({
      type: "postgres",
      host,
      port: puerto,
      username: usuario,
      password,
      database: base,
      schema: "new_horizons",
      entities: [],
      synchronize: false,
      migrationsRun: false,
    });
    await dataSource.initialize();
    try {
      const reporte = await new ReportesRepository(
        dataSource,
      ).consultarAdministracion("2026-01-01", "2027-01-01");
      const bloques = [
        "mujeresAtendidas",
        "edades",
        "hijasHijosGestacion",
        "estadoCivil",
        "escolaridad",
        "ocupaciones",
        "etnias",
        "nacionalidades",
        "procedencias",
        "areasResidencia",
        "origenReferencia",
        "personasAgresoras",
        "tiposViolencia",
        "motivosVisita",
        "referenciasExternas",
        "referenciasInternas",
        "accionesPrimeraAtencion",
      ];
      for (const bloque of bloques)
        if (!(bloque in reporte)) throw new Error(`Falta el bloque ${bloque}`);
      const rangos = reporte.edades.filas.map((fila) => fila.nombre);
      if (!rangos.includes("0 a 5") || !rangos.includes("6 a 10"))
        throw new Error("Los rangos de edad se superponen o están incompletos");
      if (
        !reporte.areasResidencia.filas.some(
          (fila) => fila.codigo === "MUNICIPIO",
        )
      )
        throw new Error("El reporte no expone Municipio");
      for (const codigo of ["MUJER", "DESCONOCIDO"])
        if (
          !reporte.personasAgresoras.filas.some(
            (fila) => fila.codigo === codigo,
          )
        )
          throw new Error(`El reporte no expone ${codigo}`);
      for (const bloque of [
        "ocupaciones",
        "origenReferencia",
        "personasAgresoras",
      ])
        if (!Array.isArray(reporte[bloque].subtotales))
          throw new Error(`El bloque ${bloque} no expone subtotales`);
      console.log(
        "Consolidado administrativo validado en PostgreSQL temporal.",
      );
    } finally {
      await dataSource.destroy();
    }
  } finally {
    if (creada) await admin.query(`DROP DATABASE "${base}"`);
    await admin.end();
  }
}

main().catch((error) => {
  console.error(error.stderr?.toString() || error.message);
  process.exitCode = 1;
});
