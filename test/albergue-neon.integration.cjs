const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const { DataSource } = require("typeorm");

const {
  AlbergueRepository,
} = require("../dist/modules/albergue/repositories/albergue.repository");
const {
  AlbergueConsultasRepository,
} = require("../dist/modules/albergue/repositories/albergue-consultas.repository");
const {
  ActivoAlbergue,
} = require("../dist/modules/albergue/entities/activo-albergue.entity");
const {
  MovimientoAlbergue,
} = require("../dist/modules/albergue/entities/movimiento-albergue.entity");
const {
  EstanciaNino,
} = require("../dist/modules/albergue/entities/estancia-nino.entity");
const {
  MovimientoNino,
} = require("../dist/modules/albergue/entities/movimiento-nino.entity");
const {
  EventoAlbergue,
} = require("../dist/modules/albergue/entities/evento-albergue.entity");
const {
  BeneficiariaEntity,
  ExpedienteEntity,
} = require("../dist/modules/beneficiarias");
const { NinoEntity } = require("../dist/modules/ninos");

const archivoDocker = process.env.NH_ALBERGUE_DOCKER_TEST_URL_FILE;
const archivoNeon = process.env.NH_ALBERGUE_TEST_URL_FILE;
const archivoConexion = archivoDocker || archivoNeon;

test(
  "Albergue: ingreso, nacimiento, movimientos y egreso auditado en PostgreSQL aislado",
  {
    skip: !archivoConexion,
    timeout: 45000,
  },
  async () => {
    const url = new URL(fs.readFileSync(archivoConexion, "utf8"));
    const baseEsperada = archivoDocker ? "nh_frente_c_demo" : "nh_validacion_aislada";
    assert.equal(url.pathname, `/${baseEsperada}`);
    if (archivoDocker) {
      assert.equal(url.hostname, "127.0.0.1");
      assert.equal(url.port, "5434");
    } else {
      assert(url.hostname.endsWith(".neon.tech"));
    }
    const dataSource = new DataSource({
      type: "postgres",
      host: url.hostname,
      port: Number(url.port || 5432),
      database: url.pathname.slice(1),
      username: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      ssl: archivoDocker ? false : { rejectUnauthorized: true },
      synchronize: false,
      entities: [
        ActivoAlbergue,
        MovimientoAlbergue,
        EstanciaNino,
        MovimientoNino,
        EventoAlbergue,
        BeneficiariaEntity,
        ExpedienteEntity,
        NinoEntity,
      ],
    });
    await dataSource.initialize();
    try {
      const runner = dataSource.createQueryRunner();
      await runner.connect();
      try {
        const [base] = await runner.query(
          "SELECT current_database() AS nombre",
        );
        assert.equal(base.nombre, baseEsperada);
        await runner.startTransaction();

        // Las operaciones de repositorio usan savepoints dentro de la prueba reversible.
        const manager = runner.manager;
        const transaccionPrueba = {
          transaction: (isolationOrCallback, callback) =>
            manager.transaction(
              typeof isolationOrCallback === "function"
                ? isolationOrCallback
                : callback,
            ),
          query: (...args) => manager.query(...args),
          getRepository: (entity) => manager.getRepository(entity),
        };
        const config = {
          get: (key, fallback) =>
            ({
              NODE_ENV: "test",
              AUDIT_ACTOR_USERNAME: "qa.coordinador_albergue",
            })[key] ?? fallback,
        };
        const repo = new AlbergueRepository(transaccionPrueba, config);
        const consultas = new AlbergueConsultasRepository(transaccionPrueba);
        const [actor] = await runner.query(
          `SELECT u.id_usuario::text AS id, e.id_empleado::text AS empleado,
                  r.id_area::text AS area
           FROM new_horizons.usuario u
           JOIN new_horizons.empleado e ON e.id_empleado=u.id_empleado
           JOIN new_horizons.rol r ON r.id_rol=e.rol_id
           WHERE u.nombre_usuario=$1`,
          ["qa.coordinador_albergue"],
        );
        const [borrador] = await runner.query(
          `SELECT f.id_ficha_atencion::text AS id,e.beneficiaria_id::text AS beneficiaria,
                e.id_expediente::text AS expediente
         FROM new_horizons.ficha_atencion f JOIN new_horizons.expediente e
           ON e.id_expediente=f.expediente_id
         WHERE f.correlativo='SYN-FI-003' AND f.estado='BORRADOR'`,
        );
        assert(actor && borrador);
        await assert.rejects(
          repo.crearEstancia({ beneficiariaId: borrador.beneficiaria }),
          {
            status: 409,
          },
        );

        await runner.query(
          "SELECT set_config('new_horizons.actor_id',$1,true),set_config('new_horizons.motivo','Prueba sintética de Albergue',true)",
          [actor.id],
        );
        let ficha = borrador;
        if (archivoDocker) {
          // La semilla de Docker ya confirmó este caso con el flujo vigente.
          [ficha] = await runner.query(
            `SELECT e.beneficiaria_id::text AS beneficiaria,e.id_expediente::text AS expediente
             FROM new_horizons.ficha_atencion f JOIN new_horizons.expediente e
               ON e.id_expediente=f.expediente_id
             WHERE f.correlativo='SYN-FI-002' AND f.tipo='INICIAL' AND f.estado='CONFIRMADA'`,
          );
          assert(ficha);
        } else {
          const [foto] = await runner.query(
            `INSERT INTO new_horizons.ficha_atencion_foto_demografica(
             ficha_atencion_id,nombre_atencion,nacionalidad_declarada,fecha_nacimiento,
             estado_civil_id,nivel_estudio_id,alfabetismo,ocupacion_id,etnia_id,
             nacionalidad_pais_id,pais_origen_id,pais_residencia_id
           )
           SELECT $1,'Beneficiaria sintética','Sintética','1990-01-01',
             (SELECT estado_civil_id FROM new_horizons.estado_civil LIMIT 1),
             (SELECT nivel_estudio_id FROM new_horizons.nivel_estudio WHERE NOT es_otro LIMIT 1),true,
             (SELECT ocupacion_id FROM new_horizons.ocupacion WHERE NOT es_otro LIMIT 1),
             (SELECT etnia_id FROM new_horizons.etnia WHERE NOT es_otro LIMIT 1),p.pais_id,p.pais_id,p.pais_id
           FROM new_horizons.pais p WHERE lower(p.nombre)<>'guatemala'
           ORDER BY p.pais_id LIMIT 1 RETURNING id`,
            [ficha.id],
          );
          assert(foto);
          await runner.query(
            "UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA',confirmada_en=clock_timestamp() WHERE id_ficha_atencion=$1",
            [ficha.id],
          );
          await runner.query("SET CONSTRAINTS ALL IMMEDIATE");

        }

        await assert.rejects(
          repo.crearEstancia({
            beneficiariaId: ficha.beneficiaria,
            ninoIds: ["9223372036854775807"],
          }),
          { status: 400 },
        );
        const [altaFallida] = await runner.query(
          "SELECT count(*)::int AS total FROM new_horizons.activos_albergue WHERE beneficiaria_id=$1",
          [ficha.beneficiaria],
        );
        assert.equal(altaFallida.total, 0);

        const estancia = await repo.crearEstancia({
          beneficiariaId: ficha.beneficiaria,
        });
        assert.equal(estancia.fechaEgreso, null);
        await assert.rejects(
          repo.registrarEgreso(estancia.id, "Sin asignación", actor.id),
          { status: 403 },
        );
        await runner.query(
          `INSERT INTO new_horizons.asignacion_expediente
             (expediente_id, empleado_id, area_id, asignado_por)
           VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
          [ficha.expediente, actor.empleado, actor.area, actor.id],
        );
        await assert.rejects(
          repo.crearEstancia({ beneficiariaId: ficha.beneficiaria }),
          {
            codigo: "ESTANCIA_ACTIVA_EXISTENTE",
          },
        );
        const datosNacimiento = {
          nombre: "Recién nacido sintético",
          fechaNacimiento: "2026-12-06",
        };
        await assert.rejects(
          repo.registrarNacimiento(estancia.id, {
            ...datosNacimiento,
            fechaNacimiento: "2100-01-01",
          }),
          { status: 400 },
        );
        const nacido = await repo.registrarNacimiento(
          estancia.id,
          datosNacimiento,
        );
        assert.equal(nacido.expedienteId, ficha.expediente);
        await assert.rejects(
          repo.registrarNacimiento(estancia.id, datosNacimiento),
          { status: 409 },
        );
        const detalle = await consultas.obtenerEstancia(estancia.id);
        assert(
          detalle.menoresAsociados.some(
            (menor) => menor.ninoId === nacido.id && menor.fechaEgreso === null,
          ),
        );

        const listado = await consultas.listarEstancias(1, 20, {
          estado: "ACTIVAS",
          presencia: "SITIO",
        });
        assert(listado.datos.some((fila) => fila.id === estancia.id));
        await assert.rejects(
          repo.registrarSalidaTemporal(estancia.id, { destino: "Prueba" }, actor.id),
          {
            status: 400,
          },
        );
        await assert.rejects(
          repo.registrarSalidaTemporal(estancia.id, {
            destino: "Prueba",
            usuarioAsignadoId: actor.id,
            personaExternaNombre: "Persona externa sintética",
          }, actor.id),
          { status: 400 },
        );
        const salida = await repo.registrarSalidaTemporal(estancia.id, {
          destino: "Destino sintético",
          personaExternaNombre: "Persona externa sintética",
          ninoIds: [nacido.id],
        }, actor.id);
        assert.equal(salida.trabajadorAsignado, "Persona externa sintética");
        assert(
          (await consultas.listarSalidasPendientes()).some(
            (fila) =>
              fila.estanciaId === estancia.id &&
              fila.trabajadorAsignado === salida.trabajadorAsignado,
          ),
        );
        await assert.rejects(
          repo.registrarEgreso(estancia.id, "Egreso de prueba", actor.id),
          {
            codigo: "SALIDA_TEMPORAL_EXISTENTE",
          },
        );
        assert((await repo.registrarRetorno(estancia.id, actor.id)).entrada);
        await repo.registrarSalidaTemporal(estancia.id, {
          destino: "Destino sintético",
          usuarioAsignadoId: actor.id,
        }, actor.id);
        assert((await repo.registrarRetorno(estancia.id, actor.id)).entrada);
        assert(
          (await repo.registrarEgreso(estancia.id, "Egreso sintético", actor.id))
            .fechaEgreso,
        );
        await assert.rejects(repo.registrarRetorno(estancia.id, actor.id), {
          codigo: "ESTANCIA_FINALIZADA",
        });

        const [acompanante] = await runner.query(
          `SELECT fecha_egreso FROM new_horizons.estancia_nino
           WHERE activo_albergue_id=$1 AND nino_id=$2`,
          [estancia.id, nacido.id],
        );
        assert(acompanante.fecha_egreso);
        await assert.rejects(
          repo.registrarNacimiento(estancia.id, {
            ...datosNacimiento,
            nombre: "Otro recién nacido sintético",
          }),
          { codigo: "ESTANCIA_FINALIZADA" },
        );
        const eventos = await consultas.historial({ pagina: 1, limite: 20 });
        assert(
          eventos.datos.some(
            (evento) =>
              evento.estanciaId === estancia.id && evento.tipo === "NACIMIENTO",
          ),
        );

        const movimientos = await consultas.listarMovimientos();
        assert.equal(
          movimientos.datos.filter((fila) => fila.estanciaId === estancia.id)
            .length,
          2,
        );
        const [auditoria] = await runner.query(
          `SELECT count(*)::int AS total FROM new_horizons.revision_registro
         WHERE tabla='activos_albergue' AND registro_id=$1 AND actor_id=$2`,
          [estancia.id, actor.id],
        );
        assert.equal(auditoria.total, 2);

        await runner.rollbackTransaction();
        const [residuo] = await runner.query(
          "SELECT count(*)::int AS total FROM new_horizons.activos_albergue WHERE activo_albergue_id=$1",
          [estancia.id],
        );
        assert.equal(residuo.total, 0);
      } finally {
        if (runner.isTransactionActive) await runner.rollbackTransaction();
        await runner.release();
      }
    } finally {
      await dataSource.destroy();
    }
  },
);
