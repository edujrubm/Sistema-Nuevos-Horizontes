const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { Client } = require("pg");
const { DataSource } = require("typeorm");
const {
  planInstalacionLimpia,
} = require("../scripts/verificar-migraciones.cjs");

// El contenedor, puerto y credenciales pertenecen únicamente a este ensayo.
test(
  "Admisión: repositorios contra el esquema consolidado completo",
  { timeout: 90000 },
  async (t) => {
    const docker = (...args) =>
      execFileSync("docker", args, { encoding: "utf8" }).trim();
    const id = docker(
      "run",
      "--rm",
      "-d",
      "-e",
      "POSTGRES_HOST_AUTH_METHOD=trust",
      "-p",
      "127.0.0.1::5432",
      "postgres:16-alpine",
    );
    assert.match(id, /^[a-f0-9]{64}$/);
    let client, data;
    try {
      const port = Number(docker("port", id, "5432/tcp").split(":").at(-1));
      const conexion = {
        host: "127.0.0.1",
        port,
        user: "postgres",
        database: "postgres",
      };
      for (let intento = 0; intento < 60; intento++) {
        client = new Client(conexion);
        try {
          await client.connect();
          break;
        } catch (error) {
          await client.end();
          if (intento === 59) throw error;
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
      for (const archivo of [
        "test/fixtures/01_new_horizons_postgresql.sql",
        "test/fixtures/seed-local.sql",
        "test/fixtures/02_ampliacion_formularios.sql",
        ...planInstalacionLimpia(process.cwd()).map(
          (nombre) => `database/migrations/${nombre}`,
        ),
      ]) {
        try {
          await client.query(fs.readFileSync(archivo, "utf8"));
        } catch (error) {
          throw new Error(`Falló ${archivo}: ${error.code} ${error.message}`);
        }
      }
      const cargarSemilla = (archivo, ...variables) =>
        execFileSync(
          "docker",
          [
            "exec",
            "-i",
            id,
            "psql",
            "-U",
            "postgres",
            "-v",
            "ON_ERROR_STOP=1",
            "-v",
            "base_objetivo=postgres",
            ...variables.flatMap((variable) => ["-v", variable]),
          ],
          {
            input: fs.readFileSync(`database/seeds/${archivo}`),
            encoding: "utf8",
          },
        );
      cargarSemilla(
        "001_persona1_datos_sinteticos.sql",
        "actor_usuario=laboratorio-local",
      );
      data = new DataSource({
        type: "postgres",
        ...conexion,
        username: "postgres",
        schema: "new_horizons",
        entities: [path.resolve("dist/**/entities/*.entity.js")],
        synchronize: false,
        migrationsRun: false,
      });
      await data.initialize();
      const {
        BeneficiariaEntity,
      } = require("../dist/modules/beneficiarias/entities/beneficiaria.entity");
      const {
        FichaInicialEntity,
      } = require("../dist/modules/ficha-inicial/entities/ficha-inicial.entity");
      const {
        BeneficiariasRepository,
      } = require("../dist/modules/beneficiarias/repositories/beneficiarias.repository");
      const {
        FichaInicialRepository,
      } = require("../dist/modules/ficha-inicial/repositories/ficha-inicial.repository");
      const { obtenerFichaInicial } = require("../dist/modules/ficha-inicial/repositories/lectura-ficha.repository");
      const { rows: [actor] } = await client.query(
        "SELECT id_usuario::text AS id FROM new_horizons.usuario WHERE nombre_usuario=$1",
        ["laboratorio-local"],
      );
      assert.ok(actor?.id);
      const beneficiarias = new BeneficiariasRepository(data.getRepository(BeneficiariaEntity), data);
      const repoFichas = new FichaInicialRepository(data.getRepository(FichaInicialEntity), data);
      const fichas = {
        obtener: (id) => repoFichas.obtener(id, actor.id),
        guardarPagina: (...args) => repoFichas.guardarPagina(...args, actor.id),
        guardarSeccion: (...args) => repoFichas.guardarSeccion(...args, actor.id),
        descartar: (...args) => repoFichas.descartar(...args, actor.id),
      };
      const lista = await beneficiarias.listar({ limite: 2 });
      assert.equal(lista.length, 3);
      assert.equal(lista[0].cui.length, 13);
      // Se prepara un estado histórico sintético; no pretende probar la transición de confirmación.
      const fichaHistorica = await beneficiarias.buscarDetallePorId(
        lista[1].id,
      );
      const nombreHistorico = lista[1].nombre;
      await client.query("BEGIN");
      await client.query("SET LOCAL session_replication_role = replica");
      await client.query(
        "UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=$1",
        [fichaHistorica.fichaInicial.id],
      );
      await client.query(
        "UPDATE new_horizons.beneficiaria SET nombre='Perfil vigente modificado' WHERE id_beneficiaria=$1",
        [lista[1].id],
      );
      await client.query("COMMIT");
      assert.equal(await fichas.obtener(fichaHistorica.fichaInicial.id), null);
      const historica = await obtenerFichaInicial(data, fichaHistorica.fichaInicial.id);
      assert.equal(
        historica.secciones.find((s) => s.seccion === "identificacion")
          .contenido.nombreCompleto,
        nombreHistorico,
      );
      const detalle = await beneficiarias.buscarDetallePorId(lista[0].id);
      assert.ok(detalle.residencia.municipioResidenciaId);
      assert.ok(detalle.residencia.departamentoResidenciaId);
      const ficha = await fichas.obtener(detalle.fichaInicial.id);
      assert.equal(ficha.ficha.tipo, "INICIAL");
      const borradores = await repoFichas.listar({ estado: "BORRADOR", limite: 25 }, actor.id);
      assert.equal(borradores.find((borrador) => borrador.id === ficha.ficha.id)?.nombreBeneficiaria, lista[0].nombre);
      assert.equal(
        ficha.secciones.find((s) => s.seccion === "identificacion").contenido
          .cui,
        lista[0].cui,
      );
      const conflicto = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "identificacion",
        { identificacion: { nombreCompleto: "Cambio que debe revertirse" } },
        [{ id: "999999999", version: 1 }],
        ficha.ficha.version,
        "Ensayo de rollback",
      );
      assert.equal(conflicto.estado, "HIJO_NO_ENCONTRADO");
      assert.equal(
        (await beneficiarias.buscarPorId(lista[0].id)).nombre,
        lista[0].nombre,
      );
      const guardado = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "identificacion",
        {
          identificacion: {
            nombreCompleto: "Persona sintética corregida",
            cui: lista[0].cui,
            personaAcompanante: "Acompañante sintética",
            idiomaAtencion: "Español",
            estadoMigratorio: "Migrante",
            nacionalidadDeclarada: "Guatemalteca",
            sexoDeclarado: "F",
            parentescoAcompanante: "Madre",
            cuiAcompanante: "0000000000999",
          },
        },
        [],
        ficha.ficha.version,
        "Corrección sintética de identificación",
      );
      assert.equal(guardado.estado, "ACTUALIZADA");
      const identificacionAcompanante = (
        await fichas.obtener(detalle.fichaInicial.id)
      ).secciones.find((s) => s.seccion === "identificacion").contenido;
      assert.equal(
        identificacionAcompanante.personaAcompanante,
        "Acompañante sintética",
      );
      assert.equal(identificacionAcompanante.parentescoAcompanante, "Madre");
      assert.equal(identificacionAcompanante.idiomaAtencion, "Español");
      assert.equal(identificacionAcompanante.estadoMigratorio, "Migrante");
      assert.equal(
        identificacionAcompanante.nacionalidadDeclarada,
        "Guatemalteca",
      );
      assert.equal(
        (await beneficiarias.buscarPorId(lista[0].id)).nombre,
        "Persona sintética corregida",
      );
      const fotoEditada = await client.query(
        "SELECT nombre_atencion FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1",
        [detalle.fichaInicial.id],
      );
      assert.equal(
        fotoEditada.rows[0].nombre_atencion,
        "Persona sintética corregida",
      );
      const catalogos = (
        await client.query(
          "SELECT estado_civil_id::text, nivel_estudio_id::text, ocupacion_id::text, etnia_id::text FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1",
          [detalle.fichaInicial.id],
        )
      ).rows[0];
      const datosGuardados = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "datos-salud",
        {
          "datos-generales": {
            estadoCivilId: catalogos.estado_civil_id,
            nivelEstudioId: catalogos.nivel_estudio_id,
            ocupacionId: catalogos.ocupacion_id,
            etniaId: catalogos.etnia_id,
            alfabetismo: false,
            situacionSocioeconomica: ["Con ingresos propios"],
          },
          salud: {
            enGestacion: "LACTANCIA",
            tiposDiscapacidad: ["Otra discapacidad"],
            otraDiscapacidad: "Descripción sintética",
          },
        },
        [],
        guardado.ficha.version,
        "Datos sintéticos de ensayo",
      );
      assert.equal(datosGuardados.estado, "ACTUALIZADA");
      const datosSociales = await fichas.obtener(detalle.fichaInicial.id);
      assert.deepEqual(
        datosSociales.secciones.find((s) => s.seccion === "datos-generales")
          .contenido.situacionSocioeconomica,
        ["Con ingresos propios"],
      );
      assert.deepEqual(
        datosSociales.secciones.find((s) => s.seccion === "salud").contenido
          .tiposDiscapacidad,
        ["Otra discapacidad"],
      );
      assert.equal(
        datosSociales.secciones.find((s) => s.seccion === "salud").contenido
          .otraDiscapacidad,
        "Descripción sintética",
      );
      const fotoDatos = await client.query(
        "SELECT alfabetismo FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1",
        [detalle.fichaInicial.id],
      );
      assert.equal(fotoDatos.rows[0].alfabetismo, false);
      assert.equal(
        (await fichas.obtener(detalle.fichaInicial.id)).secciones.find(
          (s) => s.seccion === "salud",
        ).contenido.enGestacion,
        "LACTANCIA",
      );
      const residenciaGuardada = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "residencia",
        {
          residencia: {
            telefonoCasa: "11111111",
            colonia: "Colonia sintética",
            barrioPopular: "Barrio sintético",
            asentamiento: "Asentamiento sintético",
            zona: "Zona sintética",
            telefonoPersonaEnlace: "22222222",
            celularPersonaEnlace: "33333333",
            relacionPersonaEnlace: "Otro",
            otraRelacionPersonaEnlace: "Amistad",
          },
        },
        [],
        datosGuardados.ficha.version,
        "Contacto sintético",
      );
      assert.equal(residenciaGuardada.estado, "ACTUALIZADA");
      const residenciaReabierta = (
        await fichas.obtener(detalle.fichaInicial.id)
      ).secciones.find((s) => s.seccion === "residencia").contenido;
      assert.equal(residenciaReabierta.telefonoCasa, "11111111");
      assert.equal(residenciaReabierta.colonia, "Colonia sintética");
      assert.equal(residenciaReabierta.barrioPopular, "Barrio sintético");
      assert.equal(residenciaReabierta.asentamiento, "Asentamiento sintético");
      assert.equal(residenciaReabierta.zona, "Zona sintética");
      assert.equal(residenciaReabierta.telefonoPersonaEnlace, "22222222");
      assert.equal(residenciaReabierta.celularPersonaEnlace, "33333333");
      assert.equal(residenciaReabierta.relacionPersonaEnlace, "Otro");
      assert.equal(residenciaReabierta.otraRelacionPersonaEnlace, "Amistad");
      let versionResidencia = residenciaGuardada.ficha.version;
      await t.test("Persona enlace guarda y reabre Madre e Hija/o del catálogo general", async () => {
        const { CatalogosRepository, CATALOGOS_PERMITIDOS } = require("../dist/modules/catalogos/repositories/catalogos.repository");
        const catalogos = new CatalogosRepository(data);
        const parentescos = await catalogos.catalogo(CATALOGOS_PERMITIDOS.parentescos);
        for (const opcion of ["Madre", "Hija/o"]) {
          assert.equal(parentescos.filter(({ nombre }) => nombre === opcion).length, 1);
          const guardado = await fichas.guardarPagina(
            detalle.fichaInicial.id,
            "residencia",
            { residencia: { relacionPersonaEnlace: opcion } },
            [],
            versionResidencia,
            "Parentesco sintético de persona enlace",
          );
          assert.equal(guardado.estado, "ACTUALIZADA");
          versionResidencia = guardado.ficha.version;
          const { contenido } = (await fichas.obtener(detalle.fichaInicial.id)).secciones.find(
            ({ seccion }) => seccion === "residencia",
          );
          assert.equal(contenido.relacionPersonaEnlace, opcion);
          assert.ok(contenido.otraRelacionPersonaEnlace == null);
        }
        assert.equal(parentescos.filter(({ nombre }) => nombre === "Otro").length, 1);
      });
      await t.test("Residencia se puede guardar sin persona enlace y retirar un contacto anterior", async () => {
        const guardado = await fichas.guardarPagina(
          detalle.fichaInicial.id,
          "residencia",
          { residencia: { tienePersonaEnlace: false } },
          [],
          versionResidencia,
          "Retiro de persona enlace en ficha sintética",
        );
        assert.equal(guardado.estado, "ACTUALIZADA");
        versionResidencia = guardado.ficha.version;
        const { contenido } = (await fichas.obtener(detalle.fichaInicial.id)).secciones.find(
          ({ seccion }) => seccion === "residencia",
        );
        for (const campo of ["personaEnlace", "relacionPersonaEnlace", "otraRelacionPersonaEnlace", "telefonoPersonaEnlace", "celularPersonaEnlace"])
          assert.ok(contenido[campo] == null);
        assert.equal(contenido.telefonoCasa, "11111111");
        assert.equal(contenido.colonia, "Colonia sintética");
      });
      const riesgo = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "riesgo",
        {
          "situaciones-riesgo": {
            agredeOtrosFamiliares: "SI",
            familiaresAgredidos: "Familiar sintético",
            formaAgresionFamiliares: "Relato sintético",
          },
        },
        [],
        versionResidencia,
        "Ensayo de relación estructurada",
      );
      assert.equal(riesgo.estado, "ACTUALIZADA");
      const cabecera = await client.query(
        "SELECT agrede_otros_familiares, familiares_agredidos FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=$1",
        [detalle.fichaInicial.id],
      );
      assert.deepEqual(cabecera.rows[0], {
        agrede_otros_familiares: true,
        familiares_agredidos: "Familiar sintético",
      });
      const apoyo = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "referencias",
        {
          "apoyo-recibido": {
            recibioApoyo: "SI",
            lugar: "Centro sintético",
            tipo: "Orientación",
            fecha: "2026-01-01",
            traeDenuncia: "NO",
          },
        },
        [],
        riesgo.ficha.version,
        "Apoyo sintético",
      );
      assert.equal(apoyo.estado, "ACTUALIZADA");
      const interna = (
        await client.query(
          "SELECT tipo FROM new_horizons.referencia_interna ORDER BY referencia_interna_id LIMIT 1",
        )
      ).rows[0].tipo;
      const externa = (
        await client.query(
          "SELECT tipo FROM new_horizons.referencia_externa ORDER BY referencia_externa_id LIMIT 1",
        )
      ).rows[0].tipo;
      const refs = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "referencias",
        {
          referencias: { origen: "PNC", referenciasInternas: [interna] },
          "apoyo-recibido": { externas: [externa] },
        },
        [],
        apoyo.ficha.version,
        "Referencias sintéticas",
      );
      assert.equal(refs.estado, "ACTUALIZADA");
      const refsLeidas = await fichas.obtener(detalle.fichaInicial.id);
      assert.deepEqual(
        refsLeidas.secciones.find((s) => s.seccion === "referencias").contenido,
        { origen: "PNC", origenes: ["PNC"], referenciasInternas: [interna] },
      );
      assert.deepEqual(
        refsLeidas.secciones.find((s) => s.seccion === "apoyo-recibido")
          .contenido.externas,
        [externa],
      );
      const familia = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "familia",
        {
          agresores: {
            nombre: "Agresor sintético",
            tipoDocumento: "DPI_CUI",
            cuiPasaporte: "0000000000888",
            edad: 35,
            ocupacion: "Ocupación sintética",
            relacionParentesco: "Esposo",
            telefono: "00000000",
            direccion: "Dirección sintética",
            horarioInicio: "08:00",
            horarioFin: "17:00",
            conocimientoViolenciaSexual: "CONOCIDA",
          },
        },
        [],
        refs.ficha.version,
        "Agresor sintético",
      );
      assert.equal(familia.estado, "ACTUALIZADA");
      const agresorLeido = (
        await fichas.obtener(detalle.fichaInicial.id)
      ).secciones.find((s) => s.seccion === "agresores").contenido;
      assert.equal(agresorLeido.nombre, "Agresor sintético");
      assert.equal(agresorLeido.relacionParentesco, "Esposo");
      assert.equal(agresorLeido.horarioInicio, "08:00:00");
      const familiaEditada = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "familia",
        { agresores: { nombre: "Nombre corregido en atención", edad: 36 } },
        [],
        familia.ficha.version,
        "Corrección sintética de fotografía",
      );
      assert.equal(familiaEditada.estado, "ACTUALIZADA");
      const identidadCompartida = (
        await client.query(
          "SELECT p.nombre FROM new_horizons.agresores_ficha_atencion r JOIN new_horizons.agresor a ON a.agresor_id=r.id_agresor JOIN new_horizons.persona_relacionada p ON p.id=a.persona_id WHERE r.ficha_atencion_id=$1",
          [detalle.fichaInicial.id],
        )
      ).rows;
      assert.deepEqual(identidadCompartida, [{ nombre: "Agresor sintético" }]);
      assert.equal(
        (await fichas.obtener(detalle.fichaInicial.id)).secciones.find(
          (s) => s.seccion === "agresores",
        ).contenido.nombre,
        "Nombre corregido en atención",
      );
      const refsRetiradas = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "referencias",
        { "apoyo-recibido": { externas: [] } },
        [],
        familiaEditada.ficha.version,
        "Retiro sintético de referencia",
      );
      assert.equal(refsRetiradas.estado, "ACTUALIZADA");
      assert.deepEqual(
        (await fichas.obtener(detalle.fichaInicial.id)).secciones.find(
          (s) => s.seccion === "apoyo-recibido",
        ).contenido.externas,
        [],
      );
      const referenciasHistoricas = (
        await client.query(
          "SELECT activo FROM new_horizons.ficha_referencia_recomendada WHERE ficha_atencion_id=$1 AND tipo='EXTERNA'",
          [detalle.fichaInicial.id],
        )
      ).rows;
      assert.deepEqual(referenciasHistoricas, [{ activo: false }]);
      const motivo = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "violencia",
        {
          "motivo-consulta": {
            seleccion: ["Orientación"],
            relato: "Consulta sintética",
          },
        },
        [],
        refsRetiradas.ficha.version,
        "Motivo sintético",
      );
      assert.equal(motivo.estado, "ACTUALIZADA");
      const motivoReabierto = (
        await fichas.obtener(detalle.fichaInicial.id)
      ).secciones.find((s) => s.seccion === "motivo-consulta").contenido;
      assert.deepEqual(motivoReabierto.seleccion, ["Orientación"]);
      assert.equal(motivoReabierto.relato, "Consulta sintética");
      const reemplazo = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "violencia",
        {
          "motivo-consulta": {
            seleccion: ["Consulta médica"],
            relato: "Consulta sintética",
          },
        },
        [],
        motivo.ficha.version,
        "Cambio de motivo sintético",
      );
      assert.equal(reemplazo.estado, "ACTUALIZADA");
      const violencia = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "violencia",
        {
          "tipos-violencia": {
            seleccion: ["Otra"],
            otra: "Descripción sintética",
          },
          "objetos-agresion": { seleccion: ["Manos"] },
        },
        [],
        reemplazo.ficha.version,
        "Relaciones sintéticas",
      );
      assert.equal(violencia.estado, "ACTUALIZADA");
      const lecturaViolencia = await fichas.obtener(detalle.fichaInicial.id);
      assert.deepEqual(
        lecturaViolencia.secciones.find((s) => s.seccion === "tipos-violencia")
          .contenido,
        { seleccion: ["Otra"], otra: "Descripción sintética" },
      );
      assert.deepEqual(
        lecturaViolencia.secciones.find((s) => s.seccion === "objetos-agresion")
          .contenido.seleccion,
        ["Manos"],
      );
      const factores = await fichas.guardarPagina(
        detalle.fichaInicial.id,
        "riesgo",
        {
          "situaciones-riesgo": {
            factores: ["Otra situación"],
            otraSituacion: "Riesgo sintético",
          },
        },
        [],
        violencia.ficha.version,
        "Factor sintético",
      );
      assert.equal(factores.estado, "ACTUALIZADA");
      assert.deepEqual(
        (await fichas.obtener(detalle.fichaInicial.id)).secciones.find(
          (s) => s.seccion === "situaciones-riesgo",
        ).contenido.factores,
        ["Otra situación"],
      );
      const relacionesMotivo = await client.query(
        "SELECT activo FROM new_horizons.ficha_atencion_motivo_consulta WHERE ficha_atencion_id=$1 ORDER BY id",
        [detalle.fichaInicial.id],
      );
      assert.deepEqual(
        relacionesMotivo.rows.map((r) => r.activo),
        [false, true],
      );
      const apoyoLeido = (
        await fichas.obtener(detalle.fichaInicial.id)
      ).secciones.find((s) => s.seccion === "apoyo-recibido").contenido;
      assert.equal(apoyoLeido.fecha, "2026-01-01");
      assert.equal(apoyoLeido.traeDenuncia, "NO");
      const apoyoBD = await client.query(
        "SELECT fecha_fin FROM new_horizons.apoyo_previo_ficha WHERE ficha_atencion_id=$1",
        [detalle.fichaInicial.id],
      );
      assert.equal(apoyoBD.rows[0].fecha_fin, null);
      const reabierta = await fichas.obtener(detalle.fichaInicial.id);
      assert.deepEqual(
        reabierta.secciones.find((s) => s.seccion === "situaciones-riesgo")
          .contenido,
        {
          agredeOtrosFamiliares: "SI",
          familiaresAgredidos: "Familiar sintético",
          formaAgresionFamiliares: "Relato sintético",
          factores: ["Otra situación"],
          otraSituacion: "Riesgo sintético",
          vinculosAgresores: ["Esposo"],
        },
      );
      assert.deepEqual(
        (
          await client.query(
            "SELECT nombre FROM new_horizons.duracion_agresion ORDER BY duracion_agresion_id",
          )
        ).rows
          .map((r) => r.nombre)
          .sort(),
        ["Varios días", "Varios meses", "Varios años", "Otro"].sort(),
      );
      const {
        FichaInicialService,
      } = require("../dist/modules/ficha-inicial/ficha-inicial.service");
      const servicioFichas = new FichaInicialService(repoFichas, {});
      await t.test("El resumen del expediente selecciona el mismo borrador propio que la bandeja", async () => {
        const bandeja = await servicioFichas.listar({ estado: "BORRADOR", limite: 100 }, actor.id);
        const resumen = await servicioFichas.consultarResumenPorBeneficiaria(detalle.beneficiaria.id, actor.id);
        assert.equal(resumen.data.id, detalle.fichaInicial.id);
        assert.ok(bandeja.data.some(({ id }) => id === resumen.data.id));
        assert.equal(resumen.data.estado, "BORRADOR");
        assert.deepEqual(
          await servicioFichas.consultarResumenPorBeneficiaria(detalle.beneficiaria.id, "9223372036854775807"),
          { data: null },
        );
      });
      const servicio = { guardarPagina: (...args) => servicioFichas.guardarPagina(...args, actor.id) };
      let actual = await fichas.obtener(detalle.fichaInicial.id);
      const guardar = async (pagina, secciones) => {
        const respuesta = await servicio.guardarPagina(
          detalle.fichaInicial.id,
          pagina,
          {
            secciones,
            versionFicha: actual.ficha.version,
            motivo: "Verificación estructurada sintética",
          },
        );
        actual = await fichas.obtener(detalle.fichaInicial.id);
        return respuesta;
      };
      const contenido = (seccion) =>
        actual.secciones.find((s) => s.seccion === seccion).contenido;
      await guardar("datos-salud", {
        "datos-generales": {
          estadoCivilDeclarado: "Soltera",
          etniaDeclarada: "Otra",
          otraEtnia: "Etnia sintética",
          ocupacionDeclarada: "Otra",
          otraOcupacion: "Ocupación sintética",
          nivelEscolaridadDeclarado: "Otros",
          otroNivelEscolaridad: "Estudio sintético",
          estudiaActualmente: "NO",
          alfabetismo: "SI",
        },
        salud: { enfermedadPermanente: "NO" },
      });
      assert.equal(contenido("datos-generales").etniaDeclarada, "Otra");
      assert.equal(contenido("datos-generales").otraEtnia, "Etnia sintética");
      assert.equal(contenido("datos-generales").ocupacionDeclarada, "Otra");
      assert.equal(
        contenido("datos-generales").otraOcupacion,
        "Ocupación sintética",
      );
      assert.equal(
        contenido("datos-generales").otroNivelEscolaridad,
        "Estudio sintético",
      );
      assert.equal(contenido("datos-generales").estudiaActualmente, false);
      assert.equal(contenido("datos-generales").alfabetismo, true);
      assert.equal(contenido("salud").enfermedadPermanente, false);
      await guardar("datos-salud", {
        "datos-generales": {
          estadoCivilId: contenido("datos-generales").estadoCivilId,
          etniaDeclarada: "Maya",
          ocupacionDeclarada: "Comerciante",
          nivelEscolaridadDeclarado: "Primaria completa",
        },
      });
      assert.equal(contenido("datos-generales").etniaDeclarada, "Maya");
      assert.equal(contenido("datos-generales").otraEtnia, "");
      assert.equal(contenido("datos-generales").otraOcupacion, "");
      assert.equal(contenido("datos-generales").otroNivelEscolaridad, "");
      await guardar("riesgo", {
        "situaciones-riesgo": {
          tiempoAgresion: "Otro",
          otroPeriodo: "Período declarado sintético",
          vinculosAgresores: ["Otra relación"],
          otroVinculoAgresor: "Vínculo sintético",
        },
      });
      assert.equal(
        contenido("situaciones-riesgo").otroPeriodo,
        "Período declarado sintético",
      );
      assert.deepEqual(contenido("situaciones-riesgo").vinculosAgresores, [
        "Otra relación",
      ]);
      assert.equal(
        contenido("situaciones-riesgo").otroVinculoAgresor,
        "Vínculo sintético",
      );
      assert.equal(contenido("agresores").relacionParentesco, "Otra relación");
      await guardar("riesgo", {
        "situaciones-riesgo": {
          tiempoAgresion: "Varios meses",
          vinculosAgresores: ["Esposo"],
        },
      });
      assert.equal(
        contenido("situaciones-riesgo").tiempoAgresion,
        "Varios meses",
      );
      assert.ok(!("otroPeriodo" in contenido("situaciones-riesgo")));
      assert.ok(!("otroVinculoAgresor" in contenido("situaciones-riesgo")));
      await guardar("entrevista-cierre", {
        "episodio-reciente": { relato: "Historia sintética del episodio" },
        "plan-seguridad": { plan: "Plan inmediato sintético" },
        evaluacion: { detalle: "Evaluación sintética del estado actual" },
        seguimiento: { detalle: "Seguimiento sintético de ficha inicial" },
        observaciones: { detalle: "Observación sintética" },
      });
      assert.equal(
        contenido("analisis-riesgo").analisis,
        "Historia sintética del episodio",
      );
      assert.equal(
        contenido("plan-seguridad").plan,
        "Plan inmediato sintético",
      );
      assert.equal(
        contenido("entrevista-inicial").detalle,
        "Evaluación sintética del estado actual",
      );
      assert.equal(
        contenido("seguimiento").detalle,
        "Seguimiento sintético de ficha inicial",
      );
      assert.equal(contenido("observaciones").detalle, "Observación sintética");
      const entrevistadora = await client.query(
        "SELECT nombre_entrevistadora FROM new_horizons.ficha_inicial_entrevistadora WHERE ficha_atencion_id=$1",
        [detalle.fichaInicial.id],
      );
      assert.equal(
        contenido("observaciones").entrevistador,
        entrevistadora.rows[0].nombre_entrevistadora,
      );
      const narrativasBD = (
        await client.query(
          "SELECT seccion,contenido FROM new_horizons.ficha_atencion_seccion WHERE ficha_atencion_id=$1 AND seccion IN ('episodio-reciente','evaluacion','seguimiento') ORDER BY seccion",
          [detalle.fichaInicial.id],
        )
      ).rows;
      assert.deepEqual(
        narrativasBD.map((r) => r.contenido),
        [{}, {}, { detalle: "Seguimiento sintético de ficha inicial" }],
      );
      // Conflictos y campos desconocidos deben revertir incluso las escrituras previas de la página.
      const versionAnterior = actual.ficha.version;
      await assert.rejects(
        () =>
          guardar("entrevista-cierre", {
            "episodio-reciente": { relato: "Uno" },
            "analisis-riesgo": { analisis: "Otro" },
          }),
        (e) => e.codigo === "DATOS_INVALIDOS",
      );
      await assert.rejects(
        () =>
          fichas.guardarPagina(
            detalle.fichaInicial.id,
            "identificacion",
            {
              identificacion: {
                nombreCompleto: "No debe guardarse",
                campoDesconocido: "Texto",
              },
            },
            [],
            versionAnterior,
            "Ensayo negativo",
          ),
        (e) => e.codigo === "DATOS_INVALIDOS",
      );
      actual = await fichas.obtener(detalle.fichaInicial.id);
      assert.equal(actual.ficha.version, versionAnterior);
      assert.equal(
        contenido("identificacion").nombreCompleto,
        "Persona sintética corregida",
      );
      await assert.rejects(
        () =>
          guardar("datos-salud", {
            "datos-generales": {
              estadoCivilDeclarado: "Soltera",
              estadoCivilId: "999999",
              etniaDeclarada: "Maya",
              ocupacionDeclarada: "Comerciante",
              nivelEscolaridadDeclarado: "Primaria completa",
            },
          }),
        (e) => e.codigo === "DATOS_INVALIDOS",
      );
      await assert.rejects(
        () =>
          guardar("riesgo", {
            "situaciones-riesgo": { tiempoAgresion: "No existe" },
          }),
        (e) => e.codigo === "DATOS_INVALIDOS",
      );
      const concurrencia = await Promise.all(
        ["Primera", "Segunda"].map((detalleTexto) =>
          fichas.guardarPagina(
            detalle.fichaInicial.id,
            "entrevista-cierre",
            { seguimiento: { detalle: detalleTexto } },
            [],
            versionAnterior,
            "Ensayo concurrente",
          ),
        ),
      );
      assert.deepEqual(concurrencia.map((r) => r.estado).sort(), [
        "ACTUALIZADA",
        "CONFLICTO_VERSION",
      ]);
      actual = await fichas.obtener(detalle.fichaInicial.id);
      const edicionSeccion = await fichas.guardarSeccion(
        detalle.fichaInicial.id,
        "datos-generales",
        { etniaDeclarada: "Xinca" },
        actual.ficha.version,
        "Mismo adaptador por sección",
      );
      assert.equal(edicionSeccion.estado, "ACTUALIZADA");
      actual = await fichas.obtener(detalle.fichaInicial.id);
      assert.equal(contenido("datos-generales").etniaDeclarada, "Xinca");
      assert.equal(actual.ficha.estado, "BORRADOR");
      await guardar("datos-salud", {
        "datos-generales": {
          lugarTrabajoOEstudio: "Lugar sintético",
          telefonoTrabajoOEstudio: "55555555",
          personaContactoTrabajoOEstudio: "Contacto sintético",
          cargoPersonaContacto: "Contacto",
        },
        salud: { enfermedadPermanente: "false" },
      });
      await guardar("datos-salud", {
        "datos-generales": {
          telefonoTrabajoOEstudio: "66666666",
          alfabetismo: "false",
        },
      });
      assert.equal(
        contenido("datos-generales").lugarTrabajoOEstudio,
        "Lugar sintético",
      );
      assert.equal(
        contenido("datos-generales").personaContactoTrabajoOEstudio,
        "Contacto sintético",
      );
      assert.equal(
        contenido("datos-generales").telefonoTrabajoOEstudio,
        "66666666",
      );
      assert.equal(contenido("datos-generales").alfabetismo, false);
      await guardar("identificacion", {
        identificacion: {
          observacionesIdentificacion: "Narrativa sintética de identificación",
        },
      });
      await guardar("identificacion", {
        identificacion: { idiomaAtencion: "Español" },
      });
      assert.equal(
        contenido("identificacion").observacionesIdentificacion,
        "Narrativa sintética de identificación",
      );
      const altaHija = await servicio.guardarPagina(
        detalle.fichaInicial.id,
        "familia",
        {
          secciones: { agresores: {} },
          hijos: [
            {
              nombre: "Hija sintética",
              genero: "F",
              fechaNacimiento: "2020-01-01",
              reconocido: false,
            },
          ],
          versionFicha: actual.ficha.version,
          motivo: "Alta sintética de hija",
        },
      );
      actual = await fichas.obtener(detalle.fichaInicial.id);
      const hija = actual.hijos.find((h) => h.id === altaHija.data.hijos[0].id);
      assert.equal(hija.nombre, "Hija sintética");
      assert.equal(hija.reconocido, false);
      const edicionHija = await servicio.guardarPagina(
        detalle.fichaInicial.id,
        "familia",
        {
          secciones: { agresores: {} },
          hijos: [
            {
              id: hija.id,
              version: hija.version,
              nombre: "Hija sintética corregida",
              reconocido: true,
            },
          ],
          versionFicha: actual.ficha.version,
          motivo: "Edición sintética de hija",
        },
      );
      actual = await fichas.obtener(detalle.fichaInicial.id);
      assert.equal(
        actual.hijos.find((h) => h.id === hija.id).nombre,
        "Hija sintética corregida",
      );
      assert.equal(actual.hijos.find((h) => h.id === hija.id).reconocido, true);
      await assert.rejects(
        () =>
          servicio.guardarPagina(detalle.fichaInicial.id, "familia", {
            secciones: { agresores: { nombre: "No debe guardarse" } },
            hijos: [
              {
                id: hija.id,
                version: hija.version,
                nombre: "No debe guardarse",
              },
            ],
            versionFicha: edicionHija.data.version,
            motivo: "Conflicto de hija sintética",
          }),
        (e) => e.codigo === "VERSION_DESACTUALIZADA",
      );
      actual = await fichas.obtener(detalle.fichaInicial.id);
      assert.equal(actual.ficha.version, edicionHija.data.version);
      assert.equal(
        contenido("agresores").nombre,
        "Nombre corregido en atención",
      );
      const revision = await client.query(
        "SELECT anterior,nuevo,actor_id,motivo FROM new_horizons.revision_registro WHERE tabla='ficha_atencion_seccion' AND nuevo->>'seccion'='seguimiento' AND anterior IS NOT NULL",
      );
      assert.ok(
        revision.rows.some(
          (r) =>
            r.anterior.contenido.detalle ===
              "Seguimiento sintético de ficha inicial" &&
            ["Primera", "Segunda"].includes(r.nuevo.contenido.detalle),
        ),
      );
      assert.ok(revision.rows.every((r) => r.actor_id && r.motivo));
      await t.test("Confirmación: identifica el municipio faltante y conserva el borrador", async () => {
        const { clasificarError } = require("../dist/common/errors/errores.filter");
        const { establecerActorAutenticado } = require("../dist/common/database/actor-autenticado");
        const [ubicacion] = (await client.query(
          `SELECT b.id_beneficiaria, b.pais_origen_id, b.departamento_origen_id,
                  b.municipio_origen_id, r.id_residencia, r.pais_residencia_id,
                  r.departamento_residencia_id, r.municipio_residencia_id,
                  p.pais_id AS guatemala, d.departamento_id AS quetzaltenango
           FROM new_horizons.beneficiaria b
           JOIN new_horizons.expediente e ON e.beneficiaria_id=b.id_beneficiaria
           JOIN new_horizons.residencia r ON r.id_residencia=b.residencia_id
           JOIN new_horizons.pais p ON p.nombre=$2
           JOIN new_horizons.departamento d ON d.pais_id=p.pais_id AND d.nombre=$3
           WHERE e.id_expediente=$1`,
          [actual.ficha.expedienteId, "Guatemala", "Quetzaltenango"],
        )).rows;
        assert.ok(ubicacion);
        const modificar = (sql, params) => data.transaction(async (manager) => {
          await establecerActorAutenticado(manager, actor.id, "Preparación geográfica sintética");
          await manager.query(sql, params);
        });
        const verificar = async (campo, mensaje) => {
          await assert.rejects(servicioFichas.confirmar(detalle.fichaInicial.id, {
            version: actual.ficha.version,
            motivo: "Confirmación de ensayo con municipio faltante",
          }, actor.id), (error) => {
            assert.deepEqual(clasificarError(error), {
              estado: 409, codigo: "ESTADO_NO_PERMITIDO",
            });
            assert.deepEqual(error.errores, [{ campo, mensaje }]);
            return true;
          });
          const [persistida] = (await client.query(
            "SELECT estado,version,firmado_en FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=$1",
            [detalle.fichaInicial.id],
          )).rows;
          assert.equal(persistida.estado, "BORRADOR");
          assert.equal(Number(persistida.version), actual.ficha.version);
          assert.equal(persistida.firmado_en, null);
        };

        const origen = `UPDATE new_horizons.beneficiaria SET pais_origen_id=$1,
          departamento_origen_id=$2,municipio_origen_id=$3 WHERE id_beneficiaria=$4`;
        await modificar(origen, [null, ubicacion.quetzaltenango, null, ubicacion.id_beneficiaria]);
        try {
          await verificar("identificacion.municipioOrigenId",
            "Falta el municipio de origen en Quetzaltenango. Revisa Identificación.");
        } finally {
          await modificar(origen, [ubicacion.pais_origen_id, ubicacion.departamento_origen_id,
            ubicacion.municipio_origen_id, ubicacion.id_beneficiaria]);
        }

        const residencia = `UPDATE new_horizons.residencia SET pais_residencia_id=$1,
          departamento_residencia_id=$2,municipio_residencia_id=$3 WHERE id_residencia=$4`;
        await modificar(residencia, [ubicacion.guatemala, null, null, ubicacion.id_residencia]);
        try {
          await verificar("residencia.municipioResidenciaId",
            "Falta el municipio de residencia en Guatemala. Revisa Residencia y contacto.");
        } finally {
          await modificar(residencia, [ubicacion.pais_residencia_id, ubicacion.departamento_residencia_id,
            ubicacion.municipio_residencia_id, ubicacion.id_residencia]);
        }
      });
      await t.test(
        "Origen acepta municipios de Guatemala y rechaza municipios de otro departamento",
        async () => {
          const { establecerActorAutenticado } = require("../dist/common/database/actor-autenticado");
          const [pasaco] = (
            await client.query(
              `SELECT p.pais_id, d.departamento_id, m.municipio_id
               FROM new_horizons.pais p
               JOIN new_horizons.departamento d ON d.pais_id=p.pais_id
               JOIN new_horizons.municipio m ON m.departamento_id=d.departamento_id
               WHERE p.nombre='Guatemala' AND d.nombre='Jutiapa' AND m.nombre='Pasaco'`,
            )
          ).rows;
          const [santaRosa] = (
            await client.query(
              `SELECT departamento_id FROM new_horizons.departamento
               WHERE nombre='Santa Rosa' AND pais_id=$1`,
              [pasaco?.pais_id],
            )
          ).rows;
          const [beneficiariaOriginal] = (
            await client.query(
              `SELECT b.id_beneficiaria, b.pais_origen_id,
                      b.departamento_origen_id, b.municipio_origen_id
               FROM new_horizons.beneficiaria b
               JOIN new_horizons.expediente e ON e.beneficiaria_id=b.id_beneficiaria
               WHERE e.id_expediente=$1`,
              [actual.ficha.expedienteId],
            )
          ).rows;
          const [fotoOriginal] = (
            await client.query(
              `SELECT pais_origen_id, departamento_origen_id, municipio_origen_id
               FROM new_horizons.ficha_atencion_foto_demografica
               WHERE ficha_atencion_id=$1`,
              [detalle.fichaInicial.id],
            )
          ).rows;
          assert.ok(pasaco);
          assert.ok(santaRosa);
          assert.ok(beneficiariaOriginal);
          assert.ok(fotoOriginal);

          const actualizarOrigen = (beneficiariaGeo, fotoGeo) =>
            data.transaction(async (manager) => {
              await establecerActorAutenticado(
                manager,
                actor.id,
                "Prueba geográfica sintética",
              );
              await manager.query(
                `UPDATE new_horizons.beneficiaria
                 SET pais_origen_id=$1, departamento_origen_id=$2, municipio_origen_id=$3
                 WHERE id_beneficiaria=$4`,
                [...beneficiariaGeo, beneficiariaOriginal.id_beneficiaria],
              );
              await manager.query(
                `UPDATE new_horizons.ficha_atencion_foto_demografica
                 SET pais_origen_id=$1, departamento_origen_id=$2, municipio_origen_id=$3
                 WHERE ficha_atencion_id=$4`,
                [...fotoGeo, detalle.fichaInicial.id],
              );
            });
          const pasacoGeo = [
            pasaco.pais_id,
            pasaco.departamento_id,
            pasaco.municipio_id,
          ];
          const actualizarDepartamentoOrigen = (sql, parametros) =>
            data.transaction(async (manager) => {
              await establecerActorAutenticado(
                manager,
                actor.id,
                "Prueba geográfica sintética",
              );
              await manager.query(sql, parametros);
            });

          try {
            await actualizarOrigen(pasacoGeo, pasacoGeo);
            const { rows: origenes } = await client.query(
              `SELECT origen.pais_id, origen.departamento_id, origen.municipio_id
               FROM new_horizons.beneficiaria b
               CROSS JOIN LATERAL new_horizons.resolver_jerarquia_geografica(
                 b.pais_origen_id, b.departamento_origen_id, b.municipio_origen_id
               ) origen
               WHERE b.id_beneficiaria=$1`,
              [beneficiariaOriginal.id_beneficiaria],
            );
            assert.equal(String(origenes[0].pais_id), String(pasaco.pais_id));
            assert.equal(
              String(origenes[0].departamento_id),
              String(pasaco.departamento_id),
            );
            assert.equal(
              String(origenes[0].municipio_id),
              String(pasaco.municipio_id),
            );

            await assert.rejects(
              actualizarDepartamentoOrigen(
                `UPDATE new_horizons.beneficiaria
                 SET departamento_origen_id=$1 WHERE id_beneficiaria=$2`,
                [santaRosa.departamento_id, beneficiariaOriginal.id_beneficiaria],
              ),
              (error) =>
                error.code === "23514" ||
                error.driverError?.code === "23514",
            );
            await assert.rejects(
              actualizarDepartamentoOrigen(
                `UPDATE new_horizons.ficha_atencion_foto_demografica
                 SET departamento_origen_id=$1 WHERE ficha_atencion_id=$2`,
                [santaRosa.departamento_id, detalle.fichaInicial.id],
              ),
              (error) =>
                error.code === "23514" ||
                error.driverError?.code === "23514",
            );

            await assert.rejects(
              actualizarOrigen(
                [
                  pasaco.pais_id,
                  santaRosa.departamento_id,
                  pasaco.municipio_id,
                ],
                [
                  pasaco.pais_id,
                  santaRosa.departamento_id,
                  pasaco.municipio_id,
                ],
              ),
              (error) =>
                error.code === "23514" ||
                error.driverError?.code === "23514",
            );
          } finally {
            await actualizarOrigen(
              [
                beneficiariaOriginal.pais_origen_id,
                beneficiariaOriginal.departamento_origen_id,
                beneficiariaOriginal.municipio_origen_id,
              ],
              [
                fotoOriginal.pais_origen_id,
                fotoOriginal.departamento_origen_id,
                fotoOriginal.municipio_origen_id,
              ],
            );
          }
        },
      );
      await t.test("Sin documento y respuestas negativas de Salud se guardan y reabren", async () => {
        await guardar("familia", {
          agresores: {
            tipoDocumento: "SIN_DOCUMENTO",
            relacionParentesco: "Otra relación",
            otraRelacionParentesco: "Vínculo sintético",
          },
        });
        assert.equal(contenido("agresores").tipoDocumento, "SIN_DOCUMENTO");
        assert.equal(contenido("agresores").cuiPasaporte, undefined);
        assert.equal(contenido("agresores").otraRelacionParentesco, "Vínculo sintético");
        await guardar("datos-salud", { salud: { tiposDiscapacidad: [] } });
        await assert.rejects(
          servicioFichas.confirmar(detalle.fichaInicial.id, {
            version: actual.ficha.version,
            motivo: "Intento de confirmar sin responder discapacidad",
          }, actor.id),
          (error) => error.codigo === "SOLICITUD_INCOMPLETA" &&
            error.erroresPublicos.some(({ campo }) => campo === "salud.tiposDiscapacidad"),
        );
        await guardar("datos-salud", {
          salud: { enGestacion: "NINGUNA", enfermedadPermanente: false, tiposDiscapacidad: ["Ninguna"] },
        });
        assert.equal(contenido("salud").enGestacion, "NINGUNA");
        assert.equal(contenido("salud").enfermedadPermanente, false);
        assert.deepEqual(contenido("salud").tiposDiscapacidad, ["Ninguna"]);
      });
      await t.test("Violencia y Referencias guardan selecciones múltiples, Otros y origen heredado", async () => {
        await guardar("violencia", {
          "motivo-consulta": { seleccion: ["Otro"], otroMotivo: "Motivo alternativo sintético" },
          "tipos-violencia": { seleccion: ["Física", "Psicológica", "Otra"], otra: "Violencia sintética" },
          "objetos-agresion": { seleccion: ["Manos", "Brazos", "Otra"], otra: "Medio sintético" },
        });
        assert.equal(contenido("motivo-consulta").otroMotivo, "Motivo alternativo sintético");
        assert.deepEqual(contenido("tipos-violencia").seleccion.sort(), ["Física", "Otra", "Psicológica"]);
        assert.deepEqual(contenido("objetos-agresion").seleccion.sort(), ["Brazos", "Manos", "Otra"]);
        await assert.rejects(
          guardar("referencias", { referencias: { origen: "Seleccionar" } }),
          (error) => error.codigo === "DATOS_INVALIDOS" &&
            error.erroresPublicos.some(({ campo }) => campo === "referencias.origen"),
        );
        await guardar("referencias", {
          referencias: {
            origenes: ["Otros juzgados", "Otro"], otroOrigen: "Institución sintética",
            referenciasInternas: ["Área Psicológica", "Área Social"],
          },
          "apoyo-recibido": { externas: ["CAIMUS", "ASCAN", "Otra"], otraExterna: "Entidad sintética" },
        });
        assert.deepEqual(contenido("referencias").origenes, ["Otros Juzgados", "Otro"]);
        assert.equal(contenido("referencias").otroOrigen, "Institución sintética");
        assert.deepEqual(contenido("referencias").referenciasInternas.sort(), ["Área Psicológica", "Área Social"]);
        assert.deepEqual(contenido("apoyo-recibido").externas.sort(), ["ASCAN", "CAIMUS", "Otra"]);
        assert.equal(contenido("apoyo-recibido").otraExterna, "Entidad sintética");
      });
      await t.test("Se guarda sin acompañante y se puede retirar uno ya registrado", async () => {
        await guardar("identificacion", { identificacion: { tieneAcompanante: false } });
        await guardar("identificacion", { identificacion: { parentescoAcompanante: "" } });
        assert.equal(contenido("identificacion").parentescoAcompanante, undefined);
        await guardar("identificacion", { identificacion: {
          personaAcompanante: "Persona acompañante ficticia", parentescoAcompanante: "Madre",
        } });
        assert.equal(contenido("identificacion").parentescoAcompanante, "Madre");
        await guardar("identificacion", { identificacion: { tieneAcompanante: false, parentescoAcompanante: "" } });
        assert.equal(contenido("identificacion").personaAcompanante, undefined);
        assert.equal(contenido("identificacion").parentescoAcompanante, undefined);
        assert.equal((await client.query(
          "SELECT 1 FROM new_horizons.v_aviso_dpi_acompanante WHERE ficha_atencion_id=$1",
          [detalle.fichaInicial.id],
        )).rowCount, 0);
      });
      const confirmacion = await servicioFichas.confirmar(
        detalle.fichaInicial.id,
        {
          version: actual.ficha.version,
          motivo: "Confirmación sintética de Admisión",
        },
        actor.id,
      );
      assert.equal(confirmacion.data.estado, "CONFIRMADA");
      const firma = (
        await client.query(
          "SELECT firmado_por_usuario_id::text AS actor, firmado_en FROM new_horizons.ficha_atencion WHERE id_ficha_atencion=$1",
          [detalle.fichaInicial.id],
        )
      ).rows[0];
      assert.equal(firma.actor, actor.id);
      assert.ok(firma.firmado_en);
      await t.test("La cuenta consulta sus propias fichas firmadas", async () => {
        const filtro = { estado: "CONFIRMADA", limite: 1 };
        const listadas = await servicioFichas.listar(filtro, actor.id);
        assert.deepEqual(listadas.data.map(({ id }) => id), [detalle.fichaInicial.id]);
        assert.equal(listadas.page.hasMore, false);
        const propia = await servicioFichas.consultar(detalle.fichaInicial.id, actor.id);
        assert.equal(propia.data.estado, "CONFIRMADA");
        assert.equal(propia.data.firmadoPorUsuarioId, actor.id);
        const identificacionFirmada = propia.data.secciones.find(({ seccion }) => seccion === "identificacion").contenido;
        assert.equal(listadas.data[0].nombreBeneficiaria, "Persona sintética corregida");
        assert.equal(identificacionFirmada.tipoDocumento, "DPI_CUI");
        assert.deepEqual(listadas.data[0].documentoIdentificacion, {
          tipo: "DPI_CUI", numero: identificacionFirmada.cui,
        });

        const otraCuentaId = "9223372036854775807";
        assert.deepEqual((await servicioFichas.listar(filtro, otraCuentaId)).data, []);
        await assert.rejects(servicioFichas.consultar(detalle.fichaInicial.id, otraCuentaId), { status: 404 });
        await assert.rejects(servicioFichas.consultar(fichaHistorica.fichaInicial.id, actor.id), { status: 404 });
        await assert.rejects(servicioFichas.listar({ ...filtro, estado: "DESCARTADA" }, actor.id), { status: 403 });
      });
      await t.test(
        "A.1: el estado del expediente conserva ficha, auditoría e historial y avanza versión",
        async () => {
          const expedienteAntes = (
            await client.query(
              `SELECT id_expediente::text AS id, activo, version
               FROM new_horizons.expediente WHERE beneficiaria_id=$1`,
              [lista[0].id],
            )
          ).rows[0];
          const fichasAntes = (
            await client.query(
              `SELECT id_ficha_atencion::text AS id, estado
               FROM new_horizons.ficha_atencion
               WHERE expediente_id=$1 ORDER BY id_ficha_atencion`,
              [expedienteAntes.id],
            )
          ).rows;
          const historialAntes = await beneficiarias.historial(lista[0].id);
          assert.ok(historialAntes.length > 0);
          const motivoInactivacion = "Inactivación sintética de A.1";
          const inactivacion = await beneficiarias.cambiarEstado(
            lista[0].id,
            false,
            { version: expedienteAntes.version, motivo: motivoInactivacion },
            actor.id,
          );
          assert.equal(inactivacion.estado, "ACTUALIZADA");
          assert.equal(inactivacion.expediente.activo, false);
          assert.equal(
            inactivacion.expediente.version,
            expedienteAntes.version + 1,
          );
          assert.equal(
            inactivacion.expediente.motivoInactivacion,
            motivoInactivacion,
          );

          const versionDesactualizada = await beneficiarias.cambiarEstado(
            lista[0].id,
            true,
            { version: expedienteAntes.version, motivo: "Versión obsoleta" },
            actor.id,
          );
          assert.equal(versionDesactualizada.estado, "CONFLICTO_VERSION");

          const reactivacion = await beneficiarias.cambiarEstado(
            lista[0].id,
            true,
            {
              version: inactivacion.expediente.version,
              motivo: "Reactivación sintética de A.1",
            },
            actor.id,
          );
          assert.equal(reactivacion.estado, "ACTUALIZADA");
          assert.equal(reactivacion.expediente.activo, true);
          assert.equal(
            reactivacion.expediente.version,
            expedienteAntes.version + 2,
          );
          assert.equal(reactivacion.expediente.motivoInactivacion, null);

          const fichasDespues = (
            await client.query(
              `SELECT id_ficha_atencion::text AS id, estado
               FROM new_horizons.ficha_atencion
               WHERE expediente_id=$1 ORDER BY id_ficha_atencion`,
              [expedienteAntes.id],
            )
          ).rows;
          const historialDespues = await beneficiarias.historial(lista[0].id);
          assert.deepEqual(fichasDespues, fichasAntes);
          assert.ok(
            historialAntes.every((registro) =>
              historialDespues.some((actual) => actual.id === registro.id),
            ),
          );
          assert.ok(
            historialDespues.some(
              (registro) =>
                registro.recurso === "expediente" &&
                registro.motivo === motivoInactivacion,
            ),
          );
          assert.ok(
            historialDespues.some(
              (registro) =>
                registro.recurso === "expediente" &&
                registro.motivo === "Reactivación sintética de A.1",
            ),
          );
        },
      );
      const coincidencias = await beneficiarias.buscarCoincidencias({
        cui: lista[0].cui,
      });
      assert.equal(coincidencias.length, 1);
      const { rows: [pais] } = await client.query(
        "SELECT pais_id::text AS id FROM new_horizons.pais WHERE nombre=$1",
        ["Guatemala"],
      );
      assert.ok(pais?.id);
      const alta = await beneficiarias.crear({
        nombre: "Persona de ensayo de alta",
        nacionalidadPaisId: pais.id,
        fichaInicial: {
          seccionesIniciales: {
            identificacion: {
              tipoDocumento: "PASAPORTE",
              documentoAlternativo: "SINTETICO-A1",
            },
          },
        },
      }, actor.id);
      assert.equal(alta.conflictoCui, false);
      assert.ok(alta.fichaInicial.id);
      const pasaporte = await fichas.obtener(alta.fichaInicial.id);
      assert.equal(
        pasaporte.secciones.find((s) => s.seccion === "identificacion")
          .contenido.nacionalidadPaisId,
        pais.id,
      );
      assert.equal(
        pasaporte.secciones.find((s) => s.seccion === "identificacion")
          .contenido.tipoDocumento,
        "PASAPORTE",
      );
      assert.equal(
        pasaporte.secciones.find((s) => s.seccion === "identificacion")
          .contenido.documentoAlternativo,
        "SINTETICO-A1",
      );
      const fotoAlta = await client.query(
        "SELECT nombre_atencion,tipo_documento_atencion,documento_identificacion_atencion FROM new_horizons.ficha_atencion_foto_demografica WHERE ficha_atencion_id=$1",
        [alta.fichaInicial.id],
      );
      assert.deepEqual(fotoAlta.rows[0], {
        nombre_atencion: "Persona de ensayo de alta",
        tipo_documento_atencion: "PASAPORTE",
        documento_identificacion_atencion: "SINTETICO-A1",
      });
      const borrador = await fichas.obtener(alta.fichaInicial.id);
      const descarte = await fichas.descartar(
        alta.fichaInicial.id,
        borrador.ficha.version,
        "Descarte sintético de ensayo",
      );
      assert.equal(descarte.estado, "DESCARTADA");
      assert.equal(await beneficiarias.buscarPorId(alta.beneficiaria.id), null);

      await t.test(
        "B.1: capacidad por operación en las fichas de área",
        async () => {
          cargarSemilla("002_roles_capacitacion.sql");
          cargarSemilla("003_matriz_permisos_aprobada.sql");
          // Prepara una ficha inicial histórica confirmada para aislar las autorizaciones de área.
          await data.transaction(async (manager) => {
            await manager.query("SET LOCAL session_replication_role = replica");
            await manager.query(
              "UPDATE new_horizons.ficha_atencion SET estado='CONFIRMADA' WHERE id_ficha_atencion=$1",
              [detalle.fichaInicial.id],
            );
            await manager.query(
              `UPDATE new_horizons.residencia SET direccion_actual='Dirección sintética de Guardería'
             WHERE id_residencia=(SELECT residencia_id FROM new_horizons.beneficiaria WHERE id_beneficiaria=$1)`,
              [lista[0].id],
            );
          });
          await verificarPermisosFichasArea(
            data,
            actor.id,
            lista[0].id,
            hija.id,
          );
        },
      );
      await t.test("los ejemplos de alta en Swagger crean borradores sintéticos", async () => {
        const { Test } = require("@nestjs/testing");
        const { FichaInicialController } = require("../dist/modules/ficha-inicial/ficha-inicial.controller");
        const { IniciarFichaInicialDto } = require("../dist/modules/ficha-inicial/dto/iniciar-ficha-inicial.dto");
        const { BeneficiariasService } = require("../dist/modules/beneficiarias/beneficiarias.service");
        const { validacionApi } = require("../dist/common/errors/validacion");
        const { crearDocumentoApi } = require("../dist/documentacion-api");
        const servicioAlta = new FichaInicialService(repoFichas, new BeneficiariasService(beneficiarias));
        const modulo = await Test.createTestingModule({
          controllers: [FichaInicialController],
          providers: [{ provide: FichaInicialService, useValue: servicioAlta }],
        }).compile();
        const aplicacion = modulo.createNestApplication();
        try {
          aplicacion.setGlobalPrefix("api");
          const operaciones = crearDocumentoApi(aplicacion).paths["/api/v1/fichas-iniciales"];
          const ejemplos = operaciones.post.requestBody.content["application/json"].examples;
          assert.deepEqual(Object.keys(ejemplos).sort(), ["dpiFicticio", "sinDocumento"]);
          for (const { value } of Object.values(ejemplos)) {
            const entrada = await validacionApi().transform(value, { type: "body", metatype: IniciarFichaInicialDto });
            const altaEjemplo = await servicioAlta.iniciar(entrada, actor.id);
            assert.equal(altaEjemplo.data.fichaInicial.estado, "BORRADOR");
          }
          const [paisExtranjero] = (await client.query(
            "SELECT pais_id::text AS id FROM new_horizons.pais WHERE lower(btrim(nombre)) <> 'guatemala' LIMIT 1",
          )).rows;
          assert.ok(paisExtranjero);
          const { departamentoOrigenId, municipioOrigenId, ...altaBase } = ejemplos.sinDocumento.value;
          const pasaporte = await servicioAlta.iniciar(await validacionApi().transform({
            ...altaBase, tipoDocumento: "PASAPORTE", documentoAlternativo: "QA-ORIGEN-EXTRANJERO",
            paisCuiId: paisExtranjero.id, paisOrigenId: paisExtranjero.id,
          }, { type: "body", metatype: IniciarFichaInicialDto }), actor.id);
          const { secciones } = await fichas.obtener(pasaporte.data.fichaInicial.id);
          const identificacion = secciones.find(({ seccion }) => seccion === "identificacion").contenido;
          assert.equal(identificacion.paisOrigenId, paisExtranjero.id);
          assert.ok(identificacion.departamentoOrigenId == null);
          assert.ok(identificacion.municipioOrigenId == null);
          assert.equal(identificacion.paisEmisionId, paisExtranjero.id);
        } finally {
          await aplicacion.close();
        }
      });
    } finally {
      if (data?.isInitialized) await data.destroy();
      if (client) await client.end();
      docker("stop", id);
    }
  },
);

async function verificarPermisosFichasArea(
  data,
  actorLaboratorio,
  beneficiariaId,
  ninoId,
) {
  const { ForbiddenException } = require("@nestjs/common");
  const { ConfigService } = require("@nestjs/config");
  const {
    establecerActorAutenticado,
  } = require("../dist/common/database/actor-autenticado");
  const {
    FormularioSharedRepository,
  } = require("../dist/modules/formularios/shared/formulario-shared.repository");
  const {
    FormularioAdapterRegistry,
  } = require("../dist/modules/formularios/shared/formulario-adapter.registry");
  const {
    FormularioSharedService,
  } = require("../dist/modules/formularios/shared/formulario-shared.service");
  const {
    GuarderiaResponsablesRepository,
  } = require("../dist/modules/formularios/guarderia/repositories/guarderia-responsables.repository");
  const {
    GuarderiaRepository,
  } = require("../dist/modules/formularios/guarderia/repositories/guarderia.repository");
  const {
    LegalRepository,
  } = require("../dist/modules/formularios/legal/repositories/legal.repository");
  const config = new ConfigService();
  const formularios = new FormularioSharedRepository(
    data,
    config,
    new FormularioAdapterRegistry(),
  );
  const servicio = new FormularioSharedService(formularios);
  const crearCuenta = (rol, vigente = true, asignar = true) =>
    data.transaction(async (manager) => {
      await establecerActorAutenticado(
        manager,
        actorLaboratorio,
        "Preparación sintética de B.1",
      );
      const [cuenta] = await manager.query(
        `WITH empleado AS (
         INSERT INTO new_horizons.empleado (nombre,rol_id)
         SELECT $1,id_rol FROM new_horizons.rol WHERE tipo_rol=$2
         RETURNING id_empleado,rol_id
       ), usuario AS (
         INSERT INTO new_horizons.usuario(nombre_usuario,contrasena_hash,id_empleado,debe_cambiar_contrasena)
         SELECT $1,'CUENTA_SIN_LOGIN_SOLO_PRUEBAS',id_empleado,false FROM empleado
         RETURNING id_usuario,id_empleado
       )
       SELECT u.id_usuario::text AS actor,u.id_empleado::text AS empleado,r.id_area::text AS area
       FROM usuario u JOIN empleado e USING(id_empleado) JOIN new_horizons.rol r ON r.id_rol=e.rol_id`,
        [`b1_${rol}${!asignar ? "_sin_caso" : vigente ? "" : "_vencida"}`, rol],
      );
      assert.ok(cuenta);
      if (!asignar) return cuenta;
      await manager.query(
        `INSERT INTO new_horizons.asignacion_expediente
        (expediente_id,empleado_id,area_id,asignado_por,fecha_inicio,fecha_fin)
       SELECT id_expediente,$2,$3,$4,CURRENT_TIMESTAMP - INTERVAL '2 days',
              CASE WHEN $5::boolean THEN NULL ELSE CURRENT_TIMESTAMP - INTERVAL '1 day' END
       FROM new_horizons.expediente WHERE beneficiaria_id=$1 AND activo`,
        [
          beneficiariaId,
          cuenta.empleado,
          cuenta.area,
          actorLaboratorio,
          vigente,
        ],
      );
      return cuenta;
    });

  const coordinacion = await crearCuenta("coordinador_guarderia");
  const coordSinCaso = await crearCuenta("coordinador_guarderia", true, false);
  const trabajadora = await crearCuenta("trabajador_guarderia");
  const trabajadoraVencida = await crearCuenta("trabajador_guarderia", false);
  const legal = await crearCuenta("abogado");
  const administracion = await crearCuenta("administrador_general", true, false);
  const secretaria = await crearCuenta("secretaria", true, false);
  const vencida = await crearCuenta("coordinador_guarderia", false);
  const entrada = {
    tipo: "GUARDERIA",
    ninoId,
    fechaAtencion: "2026-12-08T15:00:00Z",
    detalle: {},
  };
  const crear = (cuenta) =>
    formularios.crear(
      beneficiariaId,
      { ...entrada, profesionalId: cuenta.empleado },
      cuenta.actor,
    );
  for (const cuenta of [trabajadora, legal, vencida]) {
    await assert.rejects(crear(cuenta), ForbiddenException);
  }
  const creada = await crear(coordinacion);
  assert.equal(creada.estado, "CREADO");
  assert.equal(creada.formulario.capturadoPor, coordinacion.actor);
  const { id, version } = creada.formulario;
  await assert.rejects(
    formularios.confirmar(
      id,
      version,
      "Confirmación de prueba",
      coordinacion.actor,
    ),
    (error) =>
      error instanceof ForbiddenException &&
      error.message.includes("referido y asignado"),
  );
  assert.equal(
    await formularios.obtenerAutorizado(id, coordinacion.actor),
    null,
  );

  const creadaLegal = await formularios.crear(
    beneficiariaId,
    {
      tipo: "LEGAL",
      fechaAtencion: entrada.fechaAtencion,
      detalle: {},
      profesionalId: legal.empleado,
    },
    legal.actor,
  );
  assert.equal(creadaLegal.estado, "CREADO");

  await new LegalRepository(data).registrarDerivacionInterna(
    beneficiariaId,
    {
      areaDestinoId: coordinacion.area,
      motivo: "Referencia sintética a Guardería",
    },
    legal.actor,
  );
  assert.equal((await servicio.consultar(id, coordinacion.actor)).data.id, id);
  for (const cuenta of [trabajadora, vencida, legal]) {
    assert.equal(await formularios.obtenerAutorizado(id, cuenta.actor), null);
  }
  const [etnia] = await data.query(
    "SELECT etnia_id::text AS id FROM new_horizons.etnia ORDER BY etnia_id LIMIT 1",
  );
  const cambio = {
    version,
    motivo: "Guardar borrador",
    detalle: {
      numeroFicha: "B1-GUARDERIA",
      fechaIngreso: "2026-12-08",
      etniaId: etnia.id,
      observaciones: "Observación sintética",
      situacionSocioeconomica: "Dato sintético",
      condicionVivienda: "Dato sintético",
      padeceEnfermedad: false,
      excepcionDatosMadre: "No disponible",
      excepcionDatosPadre: "No disponible",
      excepcionEscolaridad: "No aplica",
    },
  };
  const guardada = await servicio.actualizar(id, cambio, coordinacion.actor);
  assert.equal(
    guardada.data.detalle.observaciones,
    cambio.detalle.observaciones,
  );
  await data.transaction(async (manager) => {
    await establecerActorAutenticado(
      manager,
      coordinacion.actor,
      "Responsable sintético de B.1",
    );
    await manager.query(
      `INSERT INTO new_horizons.guarderia_responsable(formulario_id,nombre,cui,relacion,telefono)
       VALUES ($1,'Responsable sintético','0000000000777','Familiar','00000000')`,
      [id],
    );
  });
  const porConfirmar = await servicio.consultar(id, coordinacion.actor);
  const confirmada = await formularios.confirmar(
    id,
    porConfirmar.data.version,
    "Confirmación de prueba",
    coordinacion.actor,
  );
  assert.equal(confirmada.estado, "CONFIRMADO");
  assert.equal(confirmada.formulario.firmadoPorUsuarioId, coordinacion.actor);
  assert.ok(confirmada.formulario.firmadoEn);

  await data.transaction(async (manager) => {
    await manager.query("SET LOCAL session_replication_role = replica");
    await manager.query(
      "UPDATE new_horizons.nino SET nombre='Nombre sintético actualizado' WHERE nino_id=$1",
      [ninoId],
    );
  });
  const guarderia = new GuarderiaRepository(data);
  const hijos = await guarderia.listarHijos(
    beneficiariaId,
    { pagina: 1, limite: 10 },
    "CONFIRMADO",
    coordSinCaso.actor,
  );
  assert.deepEqual(
    hijos.datos.map((hijo) => [hijo.ninoId, hijo.puedeInscribir]),
    [[ninoId, false]],
  );
  assert.equal(hijos.datos[0].nombre, "Hija sintética corregida");
  assert.equal(
    (await servicio.listarHistorialGuarderia(ninoId, 2, 1, coordSinCaso.actor))
      .total,
    1,
  );
  assert.equal((await servicio.consultar(id, coordSinCaso.actor)).data.id, id);
  await assert.rejects(servicio.consultar(id, trabajadora.actor), {
    status: 404,
  });
  await assert.rejects(servicio.consultar(id, legal.actor), { status: 404 });
  await assert.rejects(crear(coordSinCaso), ForbiddenException);

  const responsables = new GuarderiaResponsablesRepository(data);
  const consultarResponsables = (cuenta) =>
    responsables.listar(
      beneficiariaId,
      id,
      { pagina: 1, limite: 10 },
      { id_usuario: cuenta.actor },
    );
  const consultaAcotada = await consultarResponsables(trabajadora);
  assert.equal(consultaAcotada.total, 1);
  assert.deepEqual(consultaAcotada.datos, [
    {
      nombre: "Responsable sintético",
      cui: "0000000000777",
      relacion: "Familiar",
    },
  ]);
  assert.equal(
    (await consultarResponsables(coordinacion)).datos[0].telefono,
    "00000000",
  );
  await assert.rejects(
    consultarResponsables(trabajadoraVencida),
    (error) => error.codigo === "AREA_NO_AUTORIZADA",
  );
  await assert.rejects(
    consultarResponsables(legal),
    (error) => error.codigo === "AREA_NO_AUTORIZADA",
  );

  const borrador = await crear(coordinacion);
  assert.equal(
    await formularios.obtenerAutorizado(
      borrador.formulario.id,
      coordSinCaso.actor,
    ),
    null,
  );
  const descartada = await formularios.descartar(
    borrador.formulario.id,
    borrador.formulario.version,
    "Descarte de prueba",
    coordinacion.actor,
  );
  assert.equal(descartada.estado, "DESCARTADO");
  assert.equal(descartada.formulario.firmadoPorUsuarioId, null);

  // Los registros históricos permiten probar el aislamiento por área sin simular las reglas clínicas de confirmación.
  const historial = await data.transaction(async (manager) => {
    await manager.query("SET LOCAL session_replication_role = replica");
    return manager.query(
      `INSERT INTO new_horizons.formulario_area(expediente_id,nino_id,tipo,estado_codigo,fecha_atencion,profesional_id,capturado_por)
       SELECT $1,CASE WHEN tipo IN ('MEDICINA_NINEZ','PSICOLOGIA_NINEZ') THEN $2::bigint END,
              tipo,'CONFIRMADO',CURRENT_TIMESTAMP,$3,$4
       FROM unnest($5::text[]) tipo RETURNING id::text,tipo`,
      [
        confirmada.formulario.expedienteId,
        ninoId,
        coordinacion.empleado,
        coordinacion.actor,
        [
          "MEDICINA_NINEZ",
          "MEDICINA_MUJER",
          "MEDICINA_ADOLESCENTE",
          "PSICOLOGIA_NINEZ",
          "PSICOLOGIA_MUJER",
          "SOCIAL",
          "LEGAL",
          "REFERENCIA_LEGAL",
        ],
      ],
    );
  });
  for (const [rol, tipos] of [
    [
      "coordinador_medicina",
      ["MEDICINA_NINEZ", "MEDICINA_MUJER", "MEDICINA_ADOLESCENTE"],
    ],
    ["coordinador_psicologia", ["PSICOLOGIA_NINEZ", "PSICOLOGIA_MUJER"]],
    ["coordinador_trabajo_social", ["SOCIAL"]],
    ["coordinador_legal", ["LEGAL", "REFERENCIA_LEGAL"]],
    ["coordinador_albergue", []],
  ]) {
    const cuenta = await crearCuenta(rol, true, false);
    const esperadas = historial.filter((ficha) => tipos.includes(ficha.tipo));
    const primera = await servicio.listar(
      beneficiariaId,
      { limite: 1 },
      cuenta.actor,
    );
    const todas = await servicio.listar(
      beneficiariaId,
      { limite: 25 },
      cuenta.actor,
    );
    assert.deepEqual(
      todas.data.map((ficha) => ficha.id),
      esperadas.map((ficha) => ficha.id),
    );
    assert.equal(primera.page.hasMore, esperadas.length > 1);
    for (const ficha of historial) {
      const resultado = await formularios.obtenerAutorizado(
        ficha.id,
        cuenta.actor,
      );
      assert.equal(
        resultado?.id ?? null,
        tipos.includes(ficha.tipo) ? ficha.id : null,
      );
    }
  }

  await verificarHttpHistorialGuarderia(
    data,
    servicio,
    guarderia,
    coordSinCaso,
    legal,
    ninoId,
    id,
    administracion,
    secretaria,
  );
}

async function verificarHttpHistorialGuarderia(
  data,
  fichas,
  guarderia,
  coordinacion,
  legal,
  ninoId,
  fichaId,
  administracion,
  secretaria,
) {
  const { randomUUID } = require("node:crypto");
  const { ValidationPipe } = require("@nestjs/common");
  const { APP_GUARD } = require("@nestjs/core");
  const { JwtService } = require("@nestjs/jwt");
  const { Test } = require("@nestjs/testing");
  const { getRepositoryToken } = require("@nestjs/typeorm");
  const {
    Usuario,
  } = require("../dist/modules/seguridad/entities/usuario.entity");
  const {
    Empleado,
  } = require("../dist/modules/seguridad/entities/empleado.entity");
  const { Rol } = require("../dist/modules/seguridad/entities/rol.entity");
  const {
    JwtAuthGuard,
  } = require("../dist/modules/seguridad/guards/jwt-auth.guard");
  const {
    PermisosGuard,
  } = require("../dist/modules/seguridad/guards/permisos.guard");
  const {
    GuarderiaController,
  } = require("../dist/modules/formularios/guarderia/guarderia.controller");
  const {
    GuarderiaService,
  } = require("../dist/modules/formularios/guarderia/guarderia.service");
  const {
    FormularioSharedController,
  } = require("../dist/modules/formularios/shared/formulario-shared.controller");
  const {
    FormularioSharedService,
  } = require("../dist/modules/formularios/shared/formulario-shared.service");
  const { BeneficiariasController } = require("../dist/modules/beneficiarias/beneficiarias.controller");
  const { BeneficiariasService } = require("../dist/modules/beneficiarias/beneficiarias.service");
  const { BeneficiariasRepository } = require("../dist/modules/beneficiarias/repositories/beneficiarias.repository");
  const { BeneficiariaEntity } = require("../dist/modules/beneficiarias/entities/beneficiaria.entity");
  const { FichaInicialController } = require("../dist/modules/ficha-inicial/ficha-inicial.controller");
  const { FichaInicialService } = require("../dist/modules/ficha-inicial/ficha-inicial.service");
  const { FichaInicialRepository } = require("../dist/modules/ficha-inicial/repositories/ficha-inicial.repository");
  const { FichaInicialEntity } = require("../dist/modules/ficha-inicial/entities/ficha-inicial.entity");
  const { ErroresApiModule } = require("../dist/common/errors/errores.module");
  const beneficiarias = new BeneficiariasService(
    new BeneficiariasRepository(data.getRepository(BeneficiariaEntity), data),
  );
  const fichaInicial = new FichaInicialService(
    new FichaInicialRepository(data.getRepository(FichaInicialEntity), data),
    beneficiarias,
  );
  const jwt = new JwtService({ secret: randomUUID() });
  const token = async (cuenta) => {
    const sid = randomUUID();
    await data.query(
      `INSERT INTO new_horizons.sesion_usuario (id_sesion,id_usuario,expira_en)
       VALUES ($1,$2,CURRENT_TIMESTAMP + INTERVAL '5 minutes')`,
      [sid, cuenta.actor],
    );
    return jwt.sign(
      { sub: cuenta.actor, empleado_id: cuenta.empleado, sid },
      { expiresIn: "5m" },
    );
  };
  const modulo = await Test.createTestingModule({
    imports: [ErroresApiModule],
    controllers: [GuarderiaController, FormularioSharedController, BeneficiariasController, FichaInicialController],
    providers: [
      { provide: JwtService, useValue: jwt },
      { provide: DataSource, useValue: data },
      { provide: FormularioSharedService, useValue: fichas },
      { provide: BeneficiariasService, useValue: beneficiarias },
      { provide: FichaInicialService, useValue: fichaInicial },
      {
        provide: GuarderiaService,
        useValue: new GuarderiaService(guarderia, fichas),
      },
      ...[Usuario, Empleado, Rol].map((entidad) => ({
        provide: getRepositoryToken(entidad),
        useValue: data.getRepository(entidad),
      })),
      { provide: APP_GUARD, useClass: JwtAuthGuard },
      { provide: APP_GUARD, useClass: PermisosGuard },
    ],
  }).compile();
  const app = modulo.createNestApplication({ logger: false });
  try {
    app.setGlobalPrefix("api");
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.listen(0, "127.0.0.1");
    const base = await app.getUrl();
    const permitido = await token(coordinacion);
    const ajeno = await token(legal);
    const consultar = (ruta, credencial) =>
      fetch(base + ruta, {
        headers: credencial ? { Authorization: "Bearer " + credencial } : {},
      });
    const historial = "/api/v1/guarderia/hijos/" + ninoId + "/fichas";
    const detalle = "/api/v1/formularios-area/" + fichaId;
    for (const ruta of [historial, detalle]) {
      assert.equal((await consultar(ruta)).status, 401);
      assert.equal((await consultar(ruta, ajeno)).status, 404);
    }
    const listado = await consultar(historial, permitido);
    assert.equal(listado.status, 200);
    assert.deepEqual(
      (await listado.json()).datos.map((ficha) => ficha.id),
      [fichaId],
    );
    const directa = await consultar(detalle, permitido);
    assert.equal(directa.status, 200);
    assert.equal((await directa.json()).data.id, fichaId);

    const admin = await token(administracion);
    const admision = await token(secretaria);
    for (const ruta of ["/api/v1/beneficiarias", "/api/v1/fichas-iniciales?estado=BORRADOR"]) {
      const rechazo = await consultar(ruta, admin);
      assert.equal(rechazo.status, 403);
      assert.equal((await rechazo.json()).codigo, "ACCESO_DENEGADO");
      assert.equal((await consultar(ruta, admision)).status, 200);
    }
    const altaDenegada = await fetch(base + "/api/v1/fichas-iniciales", {
      method: "POST",
      headers: { Authorization: "Bearer " + admin, "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(altaDenegada.status, 403);
    assert.equal((await altaDenegada.json()).codigo, "ACCESO_DENEGADO");
  } finally {
    await app.close();
  }
}
