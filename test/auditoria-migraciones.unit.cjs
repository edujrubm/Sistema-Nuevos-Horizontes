const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const { construirAuditoria } = require("../scripts/auditar-migraciones.cjs");

const root = path.resolve(__dirname, "..");

test("la auditoría cubre la serie consolidada 028-034 y sus 92 orígenes", () => {
  const auditoria = construirAuditoria(root);
  assert.equal(auditoria.alcance.total, 7);
  assert.equal(auditoria.alcance.componentes_historicos, 92);
  assert.deepEqual(
    auditoria.migraciones.map(({ numero }) => numero),
    Array.from({ length: 7 }, (_, indice) => indice + 28),
  );
  assert.equal(
    auditoria.migraciones.some(({ tipos }) => tipos.length === 0),
    false,
  );
});

test("la auditoría conserva los ciclos de renombre y retiro relevantes", () => {
  const auditoria = construirAuditoria(root);
  const porTabla = new Map(
    auditoria.tablas.inventario.map((entrada) => [entrada.tabla, entrada]),
  );
  assert.equal(
    porTabla.get("new_horizons.ficha_inicial").estado,
    "RETIRADA_EN_LA_SECUENCIA",
  );
  assert.ok(
    porTabla
      .get("new_horizons.ficha_inicial")
      .eventos.some(
        ({ accion, destino }) =>
          accion === "RENOMBRADA_A" &&
          destino === "new_horizons.ficha_atencion",
      ),
  );
  assert.equal(
    porTabla.get("new_horizons.estado_albergue").estado,
    "RETIRADA_EN_LA_SECUENCIA",
  );
  assert.equal(
    porTabla.get("new_horizons.derivacion_area").eventos.length >= 3,
    true,
  );
});

test("auditoria.json es una proyección reproducible de las migraciones", () => {
  const guardada = JSON.parse(
    fs.readFileSync(
      path.join(root, "database/migrations/auditoria.json"),
      "utf8",
    ),
  );
  assert.deepEqual(guardada, construirAuditoria(root));
});
