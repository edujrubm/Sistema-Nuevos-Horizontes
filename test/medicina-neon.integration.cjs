const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { Client } = require("pg");
const {
  MedicinaRepository,
} = require("../dist/modules/formularios/medicina/repositories/medicina.repository");
const {
  MedicinaService,
} = require("../dist/modules/formularios/medicina/medicina.service");

const archivoDocker = process.env.NH_MEDICINA_DOCKER_TEST_URL_FILE;
const archivoConexion = archivoDocker || process.env.NH_MEDICINA_TEST_URL_FILE;

test("Medicina: historia de beneficiarias y niñez con cursor y datos históricos", {
  skip: !archivoConexion,
  timeout: 45000,
}, async (context) => {
  const url = new URL(readFileSync(archivoConexion, "utf8").trim());
  assert.equal(url.protocol, "postgresql:");
  const baseEsperada = archivoDocker ? "nh_frente_c_demo" : "nh_validacion_aislada";
  assert.equal(url.pathname, `/${baseEsperada}`);
  if (archivoDocker) {
    assert.equal(url.hostname, "127.0.0.1");
    assert.equal(url.port, "5434");
    url.searchParams.set("sslmode", "disable");
  } else {
    assert.ok(url.hostname.endsWith(".neon.tech"));
    url.searchParams.set("sslmode", "verify-full");
  }
  const db = new Client({ connectionString: url.toString(), statement_timeout: 10000 });
  await db.connect();
  context.after(() => db.end());

  const query = async (sql, args) => (await db.query(sql, args)).rows;
  const [base] = await query("SELECT current_database() AS nombre");
  assert.equal(base.nombre, baseEsperada);

  const ids = [];
  await db.query("BEGIN");
  try {
    const [actor] = await query(
      `SELECT id_usuario::text AS usuario, id_empleado::text AS empleado
       FROM new_horizons.usuario WHERE nombre_usuario=$1`,
      ["qa.coordinador_medicina"],
    );
    const [caso] = await query(
      `SELECT e.id_expediente::text AS expediente,
              e.beneficiaria_id::text AS beneficiaria,
              n.nino_id::text AS nino
       FROM new_horizons.ficha_atencion f
       JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
       JOIN new_horizons.nino n ON n.expediente_id=e.id_expediente
       WHERE f.correlativo=$1 AND f.estado='CONFIRMADA'
       ORDER BY n.nino_id LIMIT 1`,
      [archivoDocker ? "SYN-FI-002" : "SYN-FI-004"],
    );
    assert.ok(actor && caso, "El laboratorio debe tener la cuenta y el caso sintéticos");
    await query(
      "SELECT set_config('new_horizons.actor_id',$1,true), set_config('new_horizons.motivo',$2,true)",
      [actor.usuario, "Verificación reversible de Medicina"],
    );

    const variantes = [
      { tipo: "MEDICINA_MUJER", nino: null, nacimiento: "1990-01-01", edad: 36 },
      { tipo: "MEDICINA_ADOLESCENTE", nino: null, nacimiento: "2010-01-01", edad: 16 },
      { tipo: "MEDICINA_NINEZ", nino: caso.nino, nacimiento: "2020-01-01", edad: 6 },
    ];
    for (const variante of variantes) {
      const [ficha] = await query(
        `INSERT INTO new_horizons.formulario_area
           (expediente_id,nino_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por,
            nombre_atencion,fecha_nacimiento_atencion)
         VALUES ($1,$2,$3,'BORRADOR','2026-12-07T18:00Z',$4,$5,$6,$7)
         RETURNING id::text`,
        [caso.expediente, variante.nino, variante.tipo, actor.empleado,
          actor.usuario, "Identidad histórica sintética", variante.nacimiento],
      );
      ids.push(ficha.id);
      await query(
        "INSERT INTO new_horizons.consulta_medica(formulario_id,motivo_consulta) VALUES($1,$2)",
        [ficha.id, "Motivo de consulta sintético"],
      );
    }

    const service = new MedicinaService(new MedicinaRepository({ query }));
    const primera = await service.obtenerFichasBeneficiaria(caso.beneficiaria, { limit: 1 });
    assert.equal(primera.data[0].id, ids[1]);
    assert.deepEqual(primera.page, { hasMore: true, nextCursor: ids[1] });
    const segunda = await service.obtenerFichasBeneficiaria(caso.beneficiaria, {
      limit: 1,
      cursor: primera.page.nextCursor,
    });
    assert.equal(segunda.data[0].id, ids[0]);

    const infantil = await service.obtenerFichasHijo(caso.nino, { limit: 10 });
    assert.equal(infantil.data[0].id, ids[2]);
    assert.ok(infantil.data.every((ficha) => ficha.tipo === "MEDICINA_NINEZ"));
    for (const [ficha, variante] of [
      [segunda.data[0], variantes[0]],
      [primera.data[0], variantes[1]],
      [infantil.data[0], variantes[2]],
    ]) {
      assert.equal(ficha.tipo, variante.tipo);
      assert.equal(ficha.edadAlAtender, variante.edad);
      assert.equal(ficha.identidadAlAtender.nombre, "Identidad histórica sintética");
      assert.equal(ficha.identidadAlAtender.fechaNacimiento, variante.nacimiento);
      assert.equal(ficha.detalle.motivoConsulta, "Motivo de consulta sintético");
      assert.equal(ficha.capturadoPor.id, actor.empleado);
      assert.ok(!Object.hasOwn(ficha, "datosGenerales"));
      assert.ok(!Object.hasOwn(ficha, "familiaresDeclarados"));
    }
  } finally {
    await db.query("ROLLBACK");
  }

  const [residuos] = await query(
    `SELECT EXISTS(SELECT 1 FROM new_horizons.formulario_area WHERE id=ANY($1::bigint[])) AS cabecera,
            EXISTS(SELECT 1 FROM new_horizons.consulta_medica WHERE formulario_id=ANY($1::bigint[])) AS detalle`,
    [ids],
  );
  assert.deepEqual(residuos, { cabecera: false, detalle: false });
});
