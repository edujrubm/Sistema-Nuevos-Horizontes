import assert from "node:assert/strict";
import test from "node:test";
import { AutenticacionLimitada } from "../scripts/mcp-pruebas-api/cliente.mjs";
import { ejecutarEscenario } from "../scripts/mcp-pruebas-api/escenarios.mjs";
import { RUTAS_CERRADAS } from "../scripts/mcp-pruebas-api/rutas-cerradas.mjs";

const accesoCerrado = "Denegada por el guard global con una sesión válida.";

test("el escenario de cierre conserva las 22 operaciones y prueba los dos estados", async () => {
  const inventario = RUTAS_CERRADAS.operaciones.map((op) => ({
    ...op,
    acceso: accesoCerrado,
  }));
  const observadas = [];
  const cliente = {
    consultar(metodo, ruta, rol) {
      observadas.push({ metodo, ruta, rol });
      return rol
        ? { estado: 403, datos: { codigo: "ACCESO_DENEGADO" } }
        : { estado: 401, datos: { codigo: "AUTENTICACION_REQUERIDA" } };
    },
  };

  const resultado = await ejecutarEscenario(
    "rutas_cerradas",
    cliente,
    { beneficiariaId: "1" },
    inventario,
    "todas",
  );

  assert.equal(resultado.verificaciones.length, 44);
  assert.equal(
    new Set(resultado.verificaciones.map(({ operacion }) => operacion)).size,
    22,
  );
  assert.equal(observadas.length, 44);
  assert(observadas.every(({ ruta }) => !ruta.includes("{")));
  assert(
    resultado.verificaciones.every(({ resultado }) => resultado === "aprobada"),
  );
});

test("un cambio de política en Swagger detiene la solicitud al endpoint", async () => {
  const inventario = RUTAS_CERRADAS.operaciones.map((op) => ({
    ...op,
    acceso: "Requiere sesión.",
  }));
  const cliente = {
    consultar: () =>
      assert.fail("Se invocó una operación con política cambiada."),
  };

  const { verificaciones } = await ejecutarEscenario(
    "rutas_cerradas",
    cliente,
    { beneficiariaId: "1" },
    inventario,
    "beneficiarias",
  );

  assert.equal(verificaciones.length, 4);
  assert(
    verificaciones.every(
      ({ resultado, observado, motivo }) =>
        resultado === "fallo" &&
        observado === undefined &&
        motivo.includes("Swagger"),
    ),
  );
});

test("una autenticación limitada no aprueba ni falla la política del endpoint", async () => {
  const inventario = RUTAS_CERRADAS.operaciones.map((op) => ({
    ...op,
    acceso: accesoCerrado,
  }));
  const cliente = {
    consultar(_, __, rol) {
      if (rol)
        throw new AutenticacionLimitada("El ingreso respondió HTTP 429.");
      return { estado: 401, datos: { codigo: "AUTENTICACION_REQUERIDA" } };
    },
  };
  const { verificaciones } = await ejecutarEscenario(
    "rutas_cerradas",
    cliente,
    { beneficiariaId: "1" },
    inventario,
    "formularios_area",
  );
  assert.deepEqual(
    verificaciones.map(({ resultado, observado }) => [resultado, observado]),
    [
      ["aprobada", 401],
      ["omitida", undefined],
    ],
  );
});
