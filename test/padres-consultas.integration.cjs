require("reflect-metadata");
require("ts-node").register({ transpileOnly: true });
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { DataSource } = require("typeorm");
const {
  PadreNinoEntity,
  PersonaRelacionadaEntity,
} = require("../src/modules/formularios/guarderia/entities/padre-nino.entity");
const {
  GuarderiaPadresRepository,
} = require("../src/modules/formularios/guarderia/repositories/guarderia-padres.repository");
const {
  ExpedienteEntity,
} = require("../src/modules/beneficiarias/entities/expediente.entity");
const { NinoEntity } = require("../src/modules/ninos/entities/nino.entity");
const {
  auditedTransaction,
} = require("../src/common/database/audited-transaction");

let data;
let repository;
let creado;
let ninosAntes;
let formulariosAntes;

const padre = (cambios = {}) => ({
  tipoVinculo: "BIOLOGICO",
  nombre: "Carlos Méndez ficticio",
  cui: "0000000000067",
  telefono: "55550067",
  direccion: "Dirección ficticia",
  ...cambios,
});

before(async () => {
  assert.equal(process.env.PADRES_TEST_HOST, "127.0.0.1");
  assert.match(process.env.PADRES_TEST_DATABASE, /^padres_orm_test_/);
  data = new DataSource({
    type: "postgres",
    host: process.env.PADRES_TEST_HOST,
    port: Number(process.env.PADRES_TEST_PORT),
    database: process.env.PADRES_TEST_DATABASE,
    username: process.env.PADRES_TEST_USER,
    password: process.env.PADRES_TEST_PASSWORD,
    entities: [
      ExpedienteEntity,
      NinoEntity,
      PadreNinoEntity,
      PersonaRelacionadaEntity,
    ],
    synchronize: false,
    migrationsRun: false,
  });
  await data.initialize();
  repository = new GuarderiaPadresRepository(data);
  ninosAntes = await data.query(
    "SELECT * FROM new_horizons.nino ORDER BY nino_id",
  );
  formulariosAntes = await data.query(
    "SELECT * FROM new_horizons.formulario_area ORDER BY id",
  );
});

after(async () => {
  if (data?.isInitialized) await data.destroy();
});

test("Paternidad: crea identidad compartida y vínculo normalizado", async () => {
  await auditedTransaction(data, "Documento distinto de ensayo", (manager) =>
    manager.getRepository(PersonaRelacionadaEntity).save({
      nombre: "Persona con pasaporte ficticio",
      cui: "0000000000067",
      tipoDocumento: "PASAPORTE",
    }),
  );
  creado = await repository.crear("100", "100", padre());
  assert.equal(creado.cui, "0000000000067");
  assert.equal(creado.version, 1);
  const [vinculo] = await data.query(
    `SELECT p.persona_id::text persona_id,r.nombre,r.cui,r.tipo_documento,r.telefono,r.direccion
       FROM new_horizons.padre_nino p
       JOIN new_horizons.persona_relacionada r ON r.id=p.persona_id
      WHERE p.id=$1`,
    [creado.id],
  );
  assert.equal(vinculo.nombre, creado.nombre);
  assert.equal(vinculo.cui, creado.cui);
  assert.equal(vinculo.tipo_documento, "DPI_CUI");
  assert.match(vinculo.persona_id, /^[1-9]\d*$/);
});

test("Paternidad: reutiliza un CUI exacto para otro vínculo e hijo", async () => {
  const legal = await repository.crear(
    "100",
    "100",
    padre({ tipoVinculo: "LEGAL" }),
  );
  const otroHijo = await repository.crear("200", "200", padre());
  const personas = await data.query(
    "SELECT count(*)::int total FROM new_horizons.persona_relacionada WHERE cui=$1 AND tipo_documento='DPI_CUI'",
    [creado.cui],
  );
  assert.equal(personas[0].total, 1);
  const ids = await data.query(
    "SELECT DISTINCT persona_id::text id FROM new_horizons.padre_nino WHERE id=ANY($1::bigint[])",
    [[creado.id, legal.id, otroHijo.id]],
  );
  assert.equal(ids.length, 1);
});

test("Paternidad: rechaza discrepancias y vínculos duplicados", async () => {
  await assert.rejects(
    repository.crear("100", "100", padre({ nombre: "Nombre contradictorio" })),
    { codigo: "REGISTRO_DUPLICADO" },
  );
  await assert.rejects(repository.crear("100", "100", padre()), {
    codigo: "REGISTRO_DUPLICADO",
  });
});

test("Paternidad: permite homónimos sin documento como personas diferentes", async () => {
  const primero = await repository.crear(
    "100",
    "100",
    padre({ tipoVinculo: "LEGAL", cui: null, telefono: null }),
  );
  const segundo = await repository.crear(
    "200",
    "200",
    padre({ cui: null, telefono: null }),
  );
  const ids = await data.query(
    "SELECT DISTINCT persona_id::text id FROM new_horizons.padre_nino WHERE id=ANY($1::bigint[])",
    [[primero.id, segundo.id]],
  );
  assert.equal(ids.length, 2);
});

test("Paternidad: corrige identidad y conserva auditoría y versión", async () => {
  const editado = await repository.editar("100", "100", creado.id, {
    ...padre({ telefono: "55550068" }),
    version: creado.version,
    motivo: "Corrección ficticia de contacto",
  });
  assert.equal(editado.telefono, "55550068");
  assert.equal(editado.version, 2);
  const auditorias = await data.query(
    `SELECT tabla,operacion,actor_id,motivo
       FROM new_horizons.revision_registro
      WHERE (tabla='padre_nino' AND registro_id=$1)
         OR (tabla='persona_relacionada' AND registro_id=(
              SELECT persona_id::text FROM new_horizons.padre_nino WHERE id=$1))
      ORDER BY id`,
    [creado.id],
  );
  assert.ok(auditorias.some((fila) => fila.tabla === "persona_relacionada"));
  assert.ok(auditorias.some((fila) => fila.tabla === "padre_nino"));
  assert.ok(
    auditorias.every(
      (fila) =>
        fila.actor_id === "1" &&
        typeof fila.motivo === "string" &&
        fila.motivo.length > 0,
    ),
  );
  creado = editado;
});

test("Paternidad: bloquea versión anterior y solicitudes sin cambios", async () => {
  await assert.rejects(
    repository.editar("100", "100", creado.id, {
      ...padre({ telefono: creado.telefono }),
      version: 1,
      motivo: "Versión anterior",
    }),
    { codigo: "VERSION_DESACTUALIZADA" },
  );
  await assert.rejects(
    repository.editar("100", "100", creado.id, {
      ...padre({ telefono: creado.telefono }),
      version: creado.version,
      motivo: "Sin cambios",
    }),
    { codigo: "SOLICITUD_SIN_CAMBIOS" },
  );
});

test("Paternidad: rollback no afecta otros módulos", async () => {
  const antes = await data.query(
    "SELECT count(*)::int total FROM new_horizons.persona_relacionada",
  );
  await assert.rejects(
    auditedTransaction(
      data,
      "Ensayo ficticio de reversión",
      async (manager) => {
        const persona = await manager
          .getRepository(PersonaRelacionadaEntity)
          .save({
            nombre: "No debe persistir",
          });
        await manager.getRepository(PadreNinoEntity).save({
          ninoId: "100",
          personaId: persona.id,
          tipoVinculo: "LEGAL",
        });
        throw new Error("Fallo ficticio");
      },
    ),
  );
  const despues = await data.query(
    "SELECT count(*)::int total FROM new_horizons.persona_relacionada",
  );
  assert.deepEqual(despues, antes);
  assert.deepEqual(
    await data.query("SELECT * FROM new_horizons.nino ORDER BY nino_id"),
    ninosAntes,
  );
  assert.deepEqual(
    await data.query("SELECT * FROM new_horizons.formulario_area ORDER BY id"),
    formulariosAntes,
  );
});
