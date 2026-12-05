require("reflect-metadata");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { DataSource } = require("typeorm");
const {
  EvolucionRepository,
} = require("../src/modules/evolucion/evolucion.repository");
const {
  EvolucionService,
} = require("../src/modules/evolucion/evolucion.service");
const {
  AmbitoLocalService,
} = require("../src/common/registros-area/ambito-local.service");
const {
  EntradaEvolutivaEntity,
} = require("../src/modules/evolucion/entities/entrada-evolutiva.entity");
const {
  TipoAccionEvolutivaEntity,
} = require("../src/modules/evolucion/entities/tipo-accion-evolutiva.entity");
const {
  ExpedienteEntity,
} = require("../src/modules/beneficiarias/entities/expediente.entity");
const { NinoEntity } = require("../src/modules/ninos/entities/nino.entity");
const {
  AreaFormularioEntity,
  ProfesionalFormularioEntity,
} = require("../src/modules/formularios/shared/entities/formulario-catalogos.entity");

test("Evolución usa expediente, área y tipo de acción sin formulario", async () => {
  assert.equal(process.env.EVOLUCION_TEST_HOST, "127.0.0.1");
  assert.match(
    process.env.EVOLUCION_TEST_DATABASE || "",
    /^codex_bitacora_[a-z0-9]+$/,
  );
  const data = new DataSource({
    type: "postgres",
    host: process.env.EVOLUCION_TEST_HOST,
    port: Number(process.env.EVOLUCION_TEST_PORT),
    database: process.env.EVOLUCION_TEST_DATABASE,
    username: process.env.EVOLUCION_TEST_USER,
    password: process.env.EVOLUCION_TEST_PASSWORD,
    entities: [
      EntradaEvolutivaEntity,
      TipoAccionEvolutivaEntity,
      ExpedienteEntity,
      NinoEntity,
      AreaFormularioEntity,
      ProfesionalFormularioEntity,
    ],
    synchronize: false,
    migrationsRun: false,
  });
  await data.initialize();
  try {
    const [contexto] = await data.transaction(async (manager) => {
      await manager.query(
        "SELECT set_config('new_horizons.actor_id','1',true),set_config('new_horizons.motivo','Preparar evolución',true)",
      );
      const [beneficiaria] = await manager.query(
        "INSERT INTO new_horizons.beneficiaria(nombre) VALUES('Evolución sintética') RETURNING id_beneficiaria::text id",
      );
      const [expediente] = await manager.query(
        "INSERT INTO new_horizons.expediente(beneficiaria_id) VALUES($1) RETURNING id_expediente::text id",
        [beneficiaria.id],
      );
      const [nino] = await manager.query(
        "INSERT INTO new_horizons.nino(expediente_id,nombre) VALUES($1,'Hija sintética') RETURNING nino_id::text id",
        [expediente.id],
      );
      return [
        {
          beneficiariaId: beneficiaria.id,
          expedienteId: expediente.id,
          ninoId: nino.id,
        },
      ];
    });
    const service = new EvolucionService(
      new EvolucionRepository(data),
      new AmbitoLocalService(),
    );
    const creada = await service.crearEntrada(contexto.beneficiariaId, {
      tipoAccionCodigo: "AREA_LEGAL",
      hijoId: contexto.ninoId,
      accion: "Orientación jurídica",
      contenido: "Contenido sintético",
      fechaAtencion: "2026-12-03T10:00:00-06:00",
      profesionalId: "1",
    });
    assert.equal(creada.expedienteId, contexto.expedienteId);
    assert.equal(creada.areaId, "1");
    assert.equal(creada.ninoId, contexto.ninoId);
    assert.equal(creada.tipoAccionCodigo, "AREA_LEGAL");
    assert.equal(Object.hasOwn(creada, "formularioId"), false);

    const listado = await service.evolucion(contexto.beneficiariaId, {
      pagina: 1,
      limite: 10,
      hijoId: contexto.ninoId,
    });
    assert.equal(listado.total, 1);
    assert.equal(listado.datos[0].id, creada.id);

    const corregida = await service.corregirEntrada(creada.id, {
      version: creada.version,
      motivo: "Corrección sintética",
      contenido: "Contenido corregido",
    });
    assert.equal(corregida.contenido, "Contenido corregido");
    assert.ok(corregida.version > creada.version);

    const revisiones = await service.revisiones(creada.id, {
      pagina: 1,
      limite: 10,
    });
    assert.ok(revisiones.total >= 2);
    assert.ok(
      revisiones.datos.some(
        (revision) => revision.motivo === "Corrección sintética",
      ),
    );
  } finally {
    await data.destroy();
  }
});
