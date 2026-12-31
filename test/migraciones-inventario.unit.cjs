const { test } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const {
  planInstalacionLimpia,
  verificar,
} = require("../scripts/verificar-migraciones.cjs");
const manifest = require("../database/migrations/manifest.json");
const root = path.resolve(__dirname, "..");

test("Migraciones: inventario íntegro, numeración única y consecutiva", () => {
  assert.deepEqual(verificar(root), {
    inventarioValido: true,
    total: 63,
    estadoBD: "NO_VERIFICADO",
  });
});
test("Migraciones: la instalación limpia omite sólo scripts sustituidos", () => {
  const plan = planInstalacionLimpia(root);
  assert.equal(plan.length, 61);
  assert.ok(!plan.includes("025_area_albergue.sql"));
  assert.ok(!plan.includes("029_autorizaciones_ficha_inicial.sql"));
  assert.ok(plan.includes("038_ficha_atencion_consolidada.sql"));
  assert.ok(plan.includes("042_integridad_historia_consolidada.sql"));
  assert.equal(plan.at(-1), "065_consulta_movimientos_albergue.sql");
});
test("Migraciones: un nombre histórico con hash válido no se presenta como pendiente", () => {
  for (const migracion of manifest.migraciones)
    for (const anterior of migracion.antecedentes) {
      const resultado = verificar(root, { aplicadas: [anterior] });
      assert.deepEqual(resultado.reconocidas, [migracion.archivo]);
      assert.ok(!resultado.porRevisar.includes(migracion.archivo));
    }
});
test("Migraciones: rechaza hash alterado, nombre desconocido y duplicación por renombre", () => {
  const migracion = manifest.migraciones.find((m) => m.antecedentes.length);
  assert.throws(
    () =>
      verificar(root, {
        aplicadas: [{ archivo: migracion.archivo, sha256: "incorrecto" }],
      }),
    /no reconocido/,
  );
  assert.throws(
    () =>
      verificar(root, {
        aplicadas: [{ archivo: "desconocido.sql", sha256: "incorrecto" }],
      }),
    /no reconocido/,
  );
  assert.throws(
    () =>
      verificar(root, {
        aplicadas: [
          migracion.antecedentes[0],
          { archivo: migracion.archivo, sha256: migracion.sha256 },
        ],
      }),
    /duplicado/,
  );
});
test("Migraciones: el plan conserva el orden del inventario y aplica sustituciones posteriores", () => {
  const plan = planInstalacionLimpia(root);
  const posiciones = new Map(
    manifest.migraciones.map(({ archivo }, indice) => [archivo, indice]),
  );
  assert.deepEqual(
    plan,
    manifest.migraciones
      .filter(({ aplicarEnInstalacionLimpia }) =>
        aplicarEnInstalacionLimpia !== false,
      )
      .map(({ archivo }) => archivo),
  );
  for (const migracion of manifest.migraciones.filter(
    ({ aplicarEnInstalacionLimpia }) => aplicarEnInstalacionLimpia === false,
  )) {
    assert.ok(
      posiciones.get(migracion.sustituidaPor) > posiciones.get(migracion.archivo),
    );
  }
});
