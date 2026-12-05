const { test, before, after } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
const { NestFactory } = require("@nestjs/core"),
  { DataSource } = require("typeorm"),
  { AppModule } = require("../dist/app.module"),
  { configurarTransporteApi } = require("../dist/common/errors/transporte");
let app, db, url, fid, doc, segundo;
before(async () => {
  process.env.AREA_TEST_NOMBRE = "Legal";
  app = await NestFactory.create(AppModule, { logger: false });
  configurarTransporteApi(app);
  app.setGlobalPrefix("api");
  await app.listen(0, "127.0.0.1");
  url = (await app.getUrl()) + "/api/v1";
  db = app.get(DataSource);
  [{ id: fid }] = await db.query(
    "SELECT id FROM new_horizons.formulario_area WHERE tipo='LEGAL' LIMIT 1",
  );
});
after(async () => {
  if (app) await app.close();
});
async function call(method, p, b, status = 200) {
  const r = await fetch(url + p, {
    method,
    headers: b ? { "Content-Type": "application/json" } : {},
    body: b ? JSON.stringify(b) : undefined,
  });
  const d = await r.json();
  assert.equal(r.status, status, JSON.stringify(d));
  return d;
}
async function cargar(extra = {}) {
  const body = new FormData();
  for (const [k, v] of Object.entries({
    categoria: "Contrato unificado",
    ...extra,
  }))
    body.set(k, v);
  body.set(
    "archivo",
    new Blob([fs.readFileSync("test/fixtures/documento.pdf")], {
      type: "application/pdf",
    }),
    "documento.pdf",
  );
  const r = await fetch(url + "/beneficiarias/100/documentos/cargas", {
    method: "POST",
    body,
  });
  const d = await r.json();
  assert.equal(r.status, 201, JSON.stringify(d));
  return d;
}
test("Integración: no existen rutas duplicadas y main conserva prefijo simple", async () => {
  const router = app.getHttpAdapter().getInstance().router;
  const keys = [];
  for (const s of router.stack)
    if (s.route)
      for (const method of Object.keys(s.route.methods))
        keys.push(method + " " + s.route.path);
  assert.equal(keys.length, new Set(keys).size);
  assert.equal(
    keys.filter((x) => x === "post /api/v1/beneficiarias/:id/documentos/cargas")
      .length,
    1,
  );
  assert.ok(keys.includes("get /api/v1/beneficiarias"));
  assert.ok(keys.includes("post /api/v1/beneficiarias/:id/formularios-area"));
  assert.ok(!keys.some((x) => x.includes("/v1/v1/")));
});
test("Documentos unificados: una carga real, listado y descarga de bytes idénticos", async () => {
  doc = await cargar();
  const lista = await call("GET", "/beneficiarias/100/documentos");
  assert.ok(lista.datos.some((x) => x.id === doc.id));
  assert.ok(lista.datos.every((x) => !Object.hasOwn(x, "objetoPrivado")));
  const r = await fetch(url + "/documentos/" + doc.id + "/archivo");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(
    Buffer.from(await r.arrayBuffer()),
    fs.readFileSync("test/fixtures/documento.pdf"),
  );
});
test("Documentos unificados: cadena completa desde la primera y última versión", async () => {
  segundo = await cargar({
    documentoAnteriorId: doc.id,
    motivoCambio: "Actualizar versión sintética",
  });
  for (const id of [doc.id, segundo.id]) {
    const r = await call("GET", "/documentos/" + id + "/versiones");
    assert.deepEqual(
      r.datos.map((x) => x.id),
      [segundo.id, doc.id],
    );
  }
});
test("Documentos unificados: área ajena, versión antigua y anulación lógica", async () => {
  process.env.AREA_TEST_NOMBRE = "Guardería";
  await call("GET", "/documentos/" + doc.id, undefined, 403);
  process.env.AREA_TEST_NOMBRE = "Legal";
  await call(
    "POST",
    "/documentos/" + segundo.id + "/anular",
    { version: 999, motivo: "No coincide" },
    409,
  );
  const r = await call(
    "POST",
    "/documentos/" + segundo.id + "/anular",
    { version: 1, motivo: "Documento sustituido por error de prueba" },
    201,
  );
  assert.ok(r.anuladoEn);
  await call("GET", "/documentos/" + segundo.id + "/archivo", undefined, 409);
  assert.equal((await call("GET", "/documentos/" + segundo.id)).id, segundo.id);
  const [d] = await db.query(
    "SELECT objeto_privado FROM new_horizons.documento_area WHERE id=$1",
    [segundo.id],
  );
  assert.ok(
    fs.existsSync(
      require("node:path").resolve(
        process.env.DOCUMENTOS_DIR,
        d.objeto_privado,
      ),
    ),
  );
});
test("Integración: motor compartido conserva campos complementarios y permite reanudar y confirmar Social", async () => {
  process.env.AREA_TEST_NOMBRE = "Trabajo Social";
  let r = await call(
    "POST",
    "/beneficiarias/100/formularios-area",
    {
      tipo: "SOCIAL",
      fechaAtencion: "2026-11-04T10:00:00-06:00",
      profesionalId: "1",
      detalle: {
        tipoVivienda: "Alquilada",
        dependenciaEconomica: false,
        fechaRevision: "2026-11-06",
      },
    },
    201,
  );
  assert.equal(r.data.detalle.tipoVivienda, "Alquilada");
  r = await call("PATCH", "/formularios-area/" + r.data.id, {
    version: r.data.version,
    motivo: "Guardar plan sintético",
    detalle: { responsablePlan: "Profesional de prueba" },
  });
  const id = r.data.id;
  await call(
    "PATCH",
    "/formularios-area/" + id,
    {
      version: 1,
      motivo: "Versión obsoleta",
      detalle: { actividades: "No persistir" },
    },
    409,
  );
  r = await call("GET", "/formularios-area/" + id);
  assert.equal(r.data.detalle.responsablePlan, "Profesional de prueba");
  await call(
    "POST",
    "/formularios-area/" + id + "/confirmar",
    { version: r.data.version, motivo: "Revisión completa" },
    201,
  );
  process.env.AREA_TEST_NOMBRE = "Legal";
});
test("Integración: el laboratorio retirado no expone rutas ni instala tablas", async () => {
  await call("GET", "/laboratorio/catalogos", undefined, 404);
  const [r] = await db.query(
    "SELECT to_regclass('new_horizons.asignacion_caso_area') AS tabla",
  );
  assert.equal(r.tabla, null);
});

test("Motor compartido no permite confirmar una referencia vacía por una ruta alternativa", async () => {
  let r = await call(
    "POST",
    "/beneficiarias/100/formularios-area",
    {
      tipo: "REFERENCIA_LEGAL",
      fechaAtencion: "2026-11-04T16:00:00Z",
      profesionalId: "1",
      detalle: {},
    },
    201,
  );
  const error = await call(
    "POST",
    "/formularios-area/" + r.data.id + "/confirmar",
    { version: r.data.version, motivo: "Validar mínimos" },
    400,
  );
  assert.equal(error.codigo, "DATOS_INVALIDOS");
  r = await call("GET", "/formularios-area/" + r.data.id);
  assert.equal(r.data.estado, "BORRADOR");
});

test("Documentos unificados: Psicología y Medicina usan la misma carga privada", async () => {
  for (const tipo of ["PSICOLOGIA_MUJER", "MEDICINA_MUJER"]) {
    const [f] = await db.query(
      "SELECT a.id_area,a.nombre_area FROM new_horizons.formulario_area f JOIN new_horizons.area a ON a.id_area=f.area_id WHERE f.tipo=$1 LIMIT 1",
      [tipo],
    );
    process.env.AREA_TEST_NOMBRE = f.nombre_area;
    const d = await cargar();
    assert.equal(d.areaId, f.id_area);
    assert.ok(d.expedienteId);
    const r = await fetch(url + "/documentos/" + d.id + "/archivo");
    assert.equal(r.status, 200);
    assert.deepEqual(
      Buffer.from(await r.arrayBuffer()),
      fs.readFileSync("test/fixtures/documento.pdf"),
    );
  }
  process.env.AREA_TEST_NOMBRE = "Legal";
});
test("Integración: Beneficiarias responde y conserva el contrato de error español", async () => {
  const lista = await call("GET", "/beneficiarias?limite=10");
  assert.ok(lista.data);
  const e = await call("GET", "/beneficiarias/no-es-id", undefined, 400);
  assert.deepEqual(
    Object.keys(e).sort(),
    ["estado", "codigo", "mensaje", "errores", "idSolicitud"].sort(),
  );
  assert.ok(typeof e.mensaje === "string");
  assert.ok(e.idSolicitud.startsWith("SOL-"));
});

test("Documentos UI: contexto, filtros de servidor y resumen solo del área", async () => {
  process.env.AREA_TEST_NOMBRE = "Legal";
  const c = await call("GET", "/beneficiarias/100/documentos/contexto");
  assert.equal(c.area, "Legal");
  assert.ok(c.formularios.some((f) => f.id === fid));
  assert.ok(
    c.formularios.every((f) => ["LEGAL", "REFERENCIA_LEGAL"].includes(f.tipo)),
  );
  assert.ok(c.resumen.versionesConservadas >= 2);
  assert.ok(!JSON.stringify(c).includes("objeto_privado"));
  const uno = await cargar({
    categoria: "Búsqueda específica",
    nombreDocumento: "Constancia sintética",
  });
  const dos = await cargar({
    categoria: "Búsqueda específica",
    documentoAnteriorId: uno.id,
    motivoCambio: "Versión para UI",
  });
  const l = await call(
    "GET",
    "/beneficiarias/100/documentos?ultimas=true&buscar=específica&limite=1",
  );
  assert.equal(l.total, 1);
  assert.equal(l.datos[0].id, dos.id);
  const antiguo = await call(
    "GET",
    "/beneficiarias/100/documentos?ultimas=false&categoria=" +
      encodeURIComponent("Búsqueda específica"),
  );
  assert.equal(antiguo.total, 2);
  const vacio = await call(
    "GET",
    "/beneficiarias/100/documentos?buscar=nohaytalarchivo",
  );
  assert.equal(vacio.total, 0);
  await call(
    "GET",
    "/beneficiarias/100/documentos?estado=INVALIDO",
    undefined,
    400,
  );
  process.env.AREA_TEST_NOMBRE = "Medicina";
  const ajeno = await call("GET", "/beneficiarias/100/documentos/contexto");
  assert.ok(ajeno.formularios.every((f) => f.tipo.startsWith("MEDICINA")));
  process.env.AREA_TEST_NOMBRE = "Legal";
});

test("Documentos: dos versiones simultáneas no crean bifurcaciones ni archivos huérfanos", async () => {
  process.env.AREA_TEST_NOMBRE = "Legal";
  const inicial = await cargar({ categoria: "Versionado concurrente" });
  const enviar = async () => {
    const form = new FormData();
    for (const [k, v] of Object.entries({
      categoria: "Versionado concurrente",
      documentoAnteriorId: inicial.id,
      motivoCambio: "Corrección ficticia concurrente",
    }))
      form.set(k, v);
    form.set(
      "archivo",
      new Blob([fs.readFileSync("test/fixtures/documento.pdf")], {
        type: "application/pdf",
      }),
      "documento.pdf",
    );
    return fetch(url + "/beneficiarias/100/documentos/cargas", {
      method: "POST",
      body: form,
    });
  };
  const responses = await Promise.all([enviar(), enviar()]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  const versiones = await call(
    "GET",
    "/documentos/" + inicial.id + "/versiones",
  );
  assert.equal(versiones.total, 2);
  const [r] = await db.query(
    "SELECT count(*)::int AS total FROM new_horizons.documento_area WHERE documento_anterior_id=$1",
    [inicial.id],
  );
  assert.equal(r.total, 1);
  const keys = new Set(
    (
      await db.query("SELECT objeto_privado FROM new_horizons.documento_area")
    ).map((d) => d.objeto_privado),
  );
  assert.ok(
    fs.readdirSync(process.env.DOCUMENTOS_DIR).every((f) => keys.has(f)),
    "La carga rechazada dejó un archivo sin registro",
  );
});

test("Documentos: el PDF queda vigente desde la carga, sin revisión o aprobación", async () => {
  process.env.AREA_TEST_NOMBRE = "Legal";
  const pdf = await cargar({ categoria: "Disponible sin aprobación" });
  assert.equal(pdf.estado, "VIGENTE");
  assert.equal(Object.hasOwn(pdf, "estadoRevisionCodigo"), false);
  const detalle = await call("GET", "/documentos/" + pdf.id);
  assert.equal(detalle.estado, "VIGENTE");
  assert.ok(!Object.hasOwn(detalle, "estadoRevisionCodigo"));
  assert.ok(!Object.hasOwn(detalle, "revisadoPor"));
  const retiradas = await db.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema='new_horizons' AND table_name='documento_area' AND column_name IN ('estado_revision_codigo','revisado_por','revisado_en')",
  );
  assert.equal(retiradas.length, 0);
  const vigentes = await call(
    "GET",
    "/beneficiarias/100/documentos?estado=VIGENTE&buscar=" +
      encodeURIComponent("Disponible sin aprobación"),
  );
  assert.equal(vigentes.total, 1);
  assert.equal(vigentes.datos[0].id, pdf.id);
  assert.equal(vigentes.datos[0].estado, "VIGENTE");
  const c = await call("GET", "/beneficiarias/100/documentos/contexto");
  assert.equal(Object.hasOwn(c.resumen, "pendientesRevision"), false);
  assert.ok(Number.isInteger(c.resumen.documentosAnulados));
  const archivo = await fetch(url + "/documentos/" + pdf.id + "/archivo");
  assert.equal(archivo.status, 200);
  assert.deepEqual(
    Buffer.from(await archivo.arrayBuffer()),
    fs.readFileSync("test/fixtures/documento.pdf"),
  );
  await call(
    "GET",
    "/beneficiarias/100/documentos?estado=BORRADOR",
    undefined,
    400,
  );
  const anulado = await call(
    "POST",
    "/documentos/" + pdf.id + "/anular",
    {
      version: pdf.versionRegistro,
      motivo: "Anulación sintética sin revisión",
    },
    201,
  );
  assert.equal(anulado.estado, "ANULADO");
  const anulados = await call(
    "GET",
    "/beneficiarias/100/documentos?estado=ANULADO&buscar=" +
      encodeURIComponent("Disponible sin aprobación"),
  );
  assert.equal(anulados.total, 1);
  assert.equal(anulados.datos[0].estado, "ANULADO");
  assert.equal(
    (
      await call(
        "GET",
        "/beneficiarias/100/documentos?estado=VIGENTE&buscar=" +
          encodeURIComponent("Disponible sin aprobación"),
      )
    ).total,
    0,
  );
});
