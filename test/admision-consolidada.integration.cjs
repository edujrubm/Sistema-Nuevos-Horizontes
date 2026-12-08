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
  async () => {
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
          "-v",
          "actor_usuario=laboratorio-local",
        ],
        {
          input: fs.readFileSync(
            "database/seeds/001_persona1_datos_sinteticos.sql",
          ),
          encoding: "utf8",
        },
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
            telefonoCasa: "1111-1111",
            colonia: "Colonia sintética",
            barrioPopular: "Barrio sintético",
            asentamiento: "Asentamiento sintético",
            zona: "Zona sintética",
            telefonoPersonaEnlace: "2222-2222",
            celularPersonaEnlace: "3333-3333",
            relacionPersonaEnlace: "Amistad",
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
      assert.equal(residenciaReabierta.telefonoCasa, "1111-1111");
      assert.equal(residenciaReabierta.colonia, "Colonia sintética");
      assert.equal(residenciaReabierta.barrioPopular, "Barrio sintético");
      assert.equal(residenciaReabierta.asentamiento, "Asentamiento sintético");
      assert.equal(residenciaReabierta.zona, "Zona sintética");
      assert.equal(residenciaReabierta.telefonoPersonaEnlace, "2222-2222");
      assert.equal(residenciaReabierta.celularPersonaEnlace, "3333-3333");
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
        residenciaGuardada.ficha.version,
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
        { origen: "PNC", referenciasInternas: [interna] },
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
            telefono: "0000-0000",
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
          telefonoTrabajoOEstudio: "5555-5555",
          personaContactoTrabajoOEstudio: "Contacto sintético",
          cargoPersonaContacto: "Contacto",
        },
        salud: { enfermedadPermanente: "false" },
      });
      await guardar("datos-salud", {
        "datos-generales": {
          telefonoTrabajoOEstudio: "6666-6666",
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
        "6666-6666",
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
    } finally {
      if (data?.isInitialized) await data.destroy();
      if (client) await client.end();
      docker("stop", id);
    }
  },
);
