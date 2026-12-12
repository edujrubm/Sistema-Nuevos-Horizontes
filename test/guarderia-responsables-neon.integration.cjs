const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { DataSource } = require("typeorm");

const { ExpedienteEntity } = require("../dist/modules/beneficiarias");
const {
  AreaFormularioEntity,
} = require("../dist/modules/formularios/shared/entities/formulario-catalogos.entity");
const {
  FormularioAreaEntity,
} = require("../dist/modules/formularios/shared/entities/formulario-area.entity");
const {
  TipoFormularioEntity,
} = require("../dist/modules/formularios/shared/entities/tipo-formulario.entity");
const {
  GuarderiaResponsable,
} = require("../dist/modules/formularios/guarderia/entities/guarderia-responsable.entity");
const {
  GuarderiaResponsablesRepository,
} = require("../dist/modules/formularios/guarderia/repositories/guarderia-responsables.repository");

const archivoDocker = process.env.NH_GUARDERIA_DOCKER_TEST_URL_FILE;
const archivoConexion = archivoDocker || process.env.NH_GUARDERIA_TEST_URL_FILE;

test("Guardería: responsables auditados y versionados en PostgreSQL aislado", {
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
  } else {
    assert.ok(url.hostname.endsWith(".neon.tech"));
  }

  const db = new DataSource({
    type: "postgres",
    host: url.hostname,
    port: Number(url.port || 5432),
    database: url.pathname.slice(1),
    username: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    ssl: archivoDocker ? false : { rejectUnauthorized: true },
    synchronize: false,
    migrationsRun: false,
    entities: [
      ExpedienteEntity,
      FormularioAreaEntity,
      TipoFormularioEntity,
      AreaFormularioEntity,
      GuarderiaResponsable,
    ],
  });
  await db.initialize();
  context.after(() => db.destroy());

  const runner = db.createQueryRunner();
  await runner.connect();
  try {
    const [base] = await runner.query("SELECT current_database() AS nombre");
    assert.equal(base.nombre, baseEsperada);
    await runner.startTransaction();
    const manager = runner.manager;

    Object.assign(process.env, {
      NODE_ENV: "test",
      AUDIT_ACTOR_USERNAME: "qa.coordinador_guarderia",
      FORM_DRAFT_STATE_CODE: "BORRADOR",
    });

    const [actor] = await manager.query(
      `SELECT u.id_usuario::text AS usuario, e.id_empleado::text AS empleado,
              r.id_area::text AS area
       FROM new_horizons.usuario u
       JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
       JOIN new_horizons.rol r ON r.id_rol=e.rol_id
       WHERE u.nombre_usuario=$1`,
      [process.env.AUDIT_ACTOR_USERNAME],
    );
    const [caso] = await manager.query(
      `SELECT f.expediente_id::text AS expediente,
              e.beneficiaria_id::text AS beneficiaria, n.nino_id::text AS nino
       FROM new_horizons.ficha_atencion f
       JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
       JOIN new_horizons.nino n ON n.expediente_id=e.id_expediente
       WHERE f.correlativo=$1 AND f.estado='CONFIRMADA'
       ORDER BY n.nino_id LIMIT 1`,
      [archivoDocker ? "SYN-FI-001" : "SYN-FI-004"],
    );
    assert.ok(actor && caso, "El laboratorio debe tener la cuenta y la ficha sintéticas");
    await manager.query(
      "SELECT set_config('new_horizons.actor_id',$1,true), set_config('new_horizons.motivo',$2,true)",
      [actor.usuario, "Preparación sintética de responsables"],
    );
    const [ficha] = await manager.query(
      `INSERT INTO new_horizons.formulario_area
         (expediente_id,nino_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
       VALUES ($1,$2,'GUARDERIA','BORRADOR',clock_timestamp(),$3,$4)
       RETURNING id::text`,
      [caso.expediente, caso.nino, actor.empleado, actor.usuario],
    );
    await manager.query(
      "INSERT INTO new_horizons.ficha_guarderia(formulario_id) VALUES($1)",
      [ficha.id],
    );

    // El repositorio usa savepoints para que la prueba pueda revertir también la auditoría.
    const repo = new GuarderiaResponsablesRepository({
      transaction: (_isolation, callback) => callback(manager),
      createQueryRunner: () => ({
        manager,
        connect: async () => {},
        startTransaction: () => runner.startTransaction(),
        commitTransaction: () => runner.commitTransaction(),
        rollbackTransaction: () => runner.rollbackTransaction(),
        release: async () => {},
        get isTransactionActive() {
          return runner.isTransactionActive;
        },
      }),
    });
    const pagina = { pagina: 1, limite: 10 };
    const usuario = { id_usuario: actor.usuario };
    await manager.query(
      `INSERT INTO new_horizons.asignacion_expediente
         (expediente_id, empleado_id, area_id, asignado_por)
       VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
      [caso.expediente, actor.empleado, actor.area, actor.usuario],
    );
    const inicial = await repo.listar(caso.beneficiaria, ficha.id, pagina, usuario);
    assert.equal(inicial.total, 0);

    const alta = {
      nombre: "Responsable sintético",
      cui: "9999999999999",
      relacion: "Responsable de prueba",
      telefono: "55550000",
      motivo: "Alta sintética",
      version: inicial.version,
    };
    const guardado = await repo.guardar(caso.beneficiaria, ficha.id, alta, usuario);
    assert.ok(guardado.version > inicial.version);

    const edicion = {
      ...alta,
      telefono: "55550001",
      motivo: "Edición sintética",
      version: guardado.version,
    };
    const responsableId = guardado.responsable.id;
    const editado = await repo.guardar(caso.beneficiaria, ficha.id, edicion, usuario, responsableId);
    assert.ok(editado.version > guardado.version);
    await assert.rejects(
      repo.guardar(caso.beneficiaria, ficha.id, { ...edicion, telefono: "55550002" }, usuario, responsableId),
      { codigo: "VERSION_DESACTUALIZADA" },
    );

    const lista = await repo.listar(caso.beneficiaria, ficha.id, pagina, usuario);
    assert.equal(lista.total, 1);
    assert.equal(lista.version, editado.version);
    assert.equal(lista.datos[0].id, responsableId);
    assert.equal(lista.datos[0].telefono, edicion.telefono);
    const revisiones = await manager.query(
      `SELECT operacion, motivo FROM new_horizons.revision_registro
       WHERE tabla='guarderia_responsable' AND registro_id=$1 ORDER BY id`,
      [responsableId],
    );
    assert.deepEqual(revisiones, [
      { operacion: "INSERT", motivo: alta.motivo },
      { operacion: "UPDATE", motivo: edicion.motivo },
    ]);

    const [otroCaso] = await manager.query(
      `SELECT e.beneficiaria_id::text AS beneficiaria
       FROM new_horizons.ficha_atencion f
       JOIN new_horizons.expediente e ON e.id_expediente=f.expediente_id
       WHERE f.correlativo='SYN-FI-003'`,
    );
    assert.ok(otroCaso && otroCaso.beneficiaria !== caso.beneficiaria);
    await assert.rejects(repo.listar(otroCaso.beneficiaria, ficha.id, pagina, usuario), {
      codigo: "REGISTRO_NO_ENCONTRADO",
    });
    await assert.rejects(repo.listar(caso.beneficiaria, ficha.id, pagina, {}), {
      codigo: "AREA_NO_AUTORIZADA",
    });

    await runner.rollbackTransaction();
    const [residuos] = await runner.query(
      `SELECT EXISTS(SELECT 1 FROM new_horizons.formulario_area WHERE id=$1::bigint) AS ficha,
              EXISTS(SELECT 1 FROM new_horizons.guarderia_responsable WHERE id=$2::bigint) AS responsable,
              EXISTS(SELECT 1 FROM new_horizons.revision_registro
                     WHERE tabla='guarderia_responsable' AND registro_id=$2::text) AS auditoria`,
      [ficha.id, responsableId],
    );
    assert.deepEqual(residuos, { ficha: false, responsable: false, auditoria: false });
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.release();
  }
});
