#!/usr/bin/env node
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const argon2 = require("argon2");
const { ErrorDemo, huella } = require("./usuarios-demo/plan.cjs");
const {
  abrirCredenciales,
  guardarConfirmacion,
  destinoPrivado,
} = require("./usuarios-demo/credenciales.cjs");
const {
  conexion,
  RepositorioDemo,
} = require("./usuarios-demo/repositorio.cjs");
const {
  Usuario,
} = require("../dist/modules/seguridad/entities/usuario.entity");
const {
  Empleado,
} = require("../dist/modules/seguridad/entities/empleado.entity");
const {
  escenariosPorServicio,
  entidadesEscenarios,
} = require("./usuarios-demo/escenarios-laboratorio.cjs");

const ROLES = [
  "administrador_general",
  "directora",
  "secretaria",
  "digitalizador_ficha_inicial",
  "medico",
  "psicologo",
  "abogado",
  "trabajador_social",
  "trabajador_albergue",
  "trabajador_guarderia",
  "coordinador_medicina",
  "coordinador_psicologia",
  "coordinador_legal",
  "coordinador_trabajo_social",
  "coordinador_albergue",
  "coordinador_guarderia",
  "digitalizador_medicina",
  "digitalizador_psicologia",
  "digitalizador_legal",
  "digitalizador_trabajo_social",
  "digitalizador_guarderia",
  "digitalizador_albergue",
];
const ADMIN = "qa.administrador_general";

function prepararPlan(catalogo) {
  return ROLES.map((tipo) => {
    const coincidencias = catalogo.filter((rol) => rol.tipo === tipo);
    if (coincidencias.length !== 1 || !coincidencias[0].permisos.length)
      throw new ErrorDemo(
        `El catálogo debe contener un único rol autorizado para ${tipo}.`,
      );
    const rol = coincidencias[0];
    return {
      usuario: `qa.${tipo}`,
      nombre: `Laboratorio - ${tipo}`,
      tipoRol: tipo,
      rolId: rol.id,
      areaId: rol.areaId,
      permisos: rol.permisos,
    };
  });
}

function cargarSql(destino, archivo, actor) {
  const argumentos = [
    "-X",
    "-h",
    destino.host,
    "-p",
    destino.port,
    "-U",
    process.env.DATABASE_USER,
    "-d",
    destino.database,
    "-v",
    "ON_ERROR_STOP=1",
    "-v",
    `base_objetivo=${destino.database}`,
    ...(actor ? ["-v", `actor_usuario=${actor}`] : []),
    "-f",
    path.join(__dirname, "../database/seeds", archivo),
  ];
  try {
    execFileSync("psql", argumentos, {
      env: {
        ...process.env,
        PGPASSWORD: process.env.DATABASE_PASSWORD,
        PGSSLMODE: "disable",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    console.error(
      error.stderr
        ?.toString()
        .split("\n")
        .find((linea) => linea.includes("ERROR:")) ??
        `No se pudo ejecutar ${archivo}.`,
    );
    throw new ErrorDemo(`Carga detenida en ${archivo}.`);
  }
}

/** En un laboratorio vacío el primer usuario ficticio se registra como actor de su alta. */
async function crearCuentas(manager, plan, hashes) {
  const usuarios = manager.getRepository(Usuario);
  const empleados = manager.getRepository(Empleado);
  const [secuencia] = await manager.query(
    "SELECT nextval(pg_get_serial_sequence('new_horizons.usuario','id_usuario'))::text AS id",
  );
  await manager.query(
    "SELECT set_config('new_horizons.actor_id',$1,true),set_config('new_horizons.motivo',$2,true)",
    [secuencia.id, "Alta de cuentas sintéticas en laboratorio desechable"],
  );
  for (const cuenta of plan) {
    const empleado = await empleados.save({
      nombre: cuenta.nombre,
      rol_id: cuenta.rolId,
    });
    const datos = {
      nombre_usuario: cuenta.usuario,
      contrasena_hash: hashes[cuenta.usuario],
      id_empleado: empleado.id_empleado,
      activo: true,
    };
    if (cuenta.usuario === ADMIN) {
      await manager.query(
        `INSERT INTO new_horizons.usuario(id_usuario,nombre_usuario,contrasena_hash,id_empleado,activo)
         VALUES($1,$2,$3,$4,true)`,
        [
          secuencia.id,
          datos.nombre_usuario,
          datos.contrasena_hash,
          datos.id_empleado,
        ],
      );
    } else await usuarios.insert(datos);
  }
}

async function verificarCuentas(manager, plan, carpeta) {
  const filas = await manager.query(
    `SELECT u.id_usuario::text AS id,u.nombre_usuario AS usuario,u.contrasena_hash AS hash,
            u.activo,e.rol_id::text AS "rolId",e.nombre,u.debe_cambiar_contrasena AS "cambioObligatorio"
     FROM new_horizons.usuario u JOIN new_horizons.empleado e USING(id_empleado)
     WHERE u.nombre_usuario=ANY($1)`,
    [plan.map((c) => c.usuario)],
  );
  if (filas.length !== plan.length)
    throw new ErrorDemo("El lote de cuentas está incompleto.");
  return Promise.all(
    plan.map(async (cuenta) => {
      const fila = filas.find((item) => item.usuario === cuenta.usuario);
      const { contrasena } = carpeta.data.cuentas.find(
        (item) => item.usuario === cuenta.usuario,
      );
      if (
        !fila?.activo ||
        fila.rolId !== cuenta.rolId ||
        fila.nombre !== cuenta.nombre ||
        !(await argon2.verify(fila.hash, contrasena))
      )
        throw new ErrorDemo(
          "Una cuenta de laboratorio no coincide con su lote privado.",
        );
      return {
        usuario: cuenta.usuario,
        usuarioId: fila.id,
        rol: cuenta.tipoRol,
        contrasena,
        cambioObligatorio: fila.cambioObligatorio,
      };
    }),
  );
}

async function main() {
  const [base, salida, modo, ...resto] = process.argv.slice(2);
  const env = process.env;
  if (!base || !salida || (modo && modo !== "--solo-d24") || resto.length)
    throw new ErrorDemo(
      "Uso: node --env-file=.env scripts/semilla-laboratorio.cjs NOMBRE_BASE CARPETA_PRIVADA [--solo-d24]",
    );
  if (
    !["localhost", "127.0.0.1", "::1"].includes(env.DATABASE_HOST) ||
    env.DATABASE_SSL === "true" ||
    base !== env.DATABASE_NAME ||
    ["postgres", "template0", "template1"].includes(base)
  )
    throw new ErrorDemo(
      "Confirma el nombre exacto de una base local desechable del .env.",
    );
  destinoPrivado(salida);
  const destino = {
    host: env.DATABASE_HOST,
    port: String(env.DATABASE_PORT || 5432),
    database: base,
  };
  if (modo === "--solo-d24") {
    cargarSql(destino, "006_coordinacion_d24_laboratorio.sql", ADMIN);
    console.log(
      JSON.stringify({ base, semilla: "006_coordinacion_d24_laboratorio.sql" }),
    );
    return;
  }
  const data = conexion(env, false);
  data.setOptions({
    entities: [...data.options.entities, ...entidadesEscenarios],
  });
  await data.initialize();
  try {
    const [esquema] = await data.query(
      "SELECT to_regclass('new_horizons.usuario') AS usuarios,to_regclass('new_horizons.usuario_rol_asignacion') AS asignaciones",
    );
    if (!esquema.usuarios || !esquema.asignaciones)
      throw new ErrorDemo(
        "Primero instala el manifiesto de migraciones en la base desechable.",
      );
    const [estado] = await data.query(
      "SELECT count(*)::int AS total FROM new_horizons.usuario",
    );
    if (
      estado.total &&
      !fs.existsSync(path.join(salida, "credenciales-demo.json"))
    )
      throw new ErrorDemo(
        "La base tiene usuarios. Para repetir la carga se requiere la carpeta privada original.",
      );

    for (const nombre of [
      "002_roles_capacitacion.sql",
      "003_matriz_permisos_aprobada.sql",
      "004_capacidad_descarga_documental.sql",
    ])
      cargarSql(destino, nombre);

    const repo = new RepositorioDemo(data);
    const plan = prepararPlan(await repo.catalogo());
    if (!plan[0].permisos.includes("crear:usuarios"))
      throw new ErrorDemo(
        "Administración debe tener el permiso confirmado para crear usuarios.",
      );
    const carpeta = abrirCredenciales(salida, huella(plan, destino), plan, {
      puedeCrear: !estado.total,
    });
    const cuentas = await data.transaction("SERIALIZABLE", async (manager) => {
      await manager.query("SET LOCAL lock_timeout = '5s'");
      await manager.query(
        "LOCK TABLE new_horizons.usuario,new_horizons.empleado IN SHARE ROW EXCLUSIVE MODE",
      );
      const [actual] = await manager.query(
        "SELECT count(*)::int AS total FROM new_horizons.usuario",
      );
      if (!actual.total) {
        const hashes = {};
        for (const { usuario, contrasena } of carpeta.data.cuentas)
          hashes[usuario] = await argon2.hash(contrasena, {
            type: argon2.argon2id,
          });
        await crearCuentas(manager, plan, hashes);
      }
      return verificarCuentas(manager, plan, carpeta);
    });
    guardarConfirmacion(carpeta, cuentas, destino);
    cargarSql(destino, "001_persona1_datos_sinteticos.sql", "qa.secretaria");
    cargarSql(destino, "005_escenarios_b1_laboratorio.sql", ADMIN);
    await escenariosPorServicio(data);
    cargarSql(destino, "006_coordinacion_d24_laboratorio.sql", ADMIN);
    console.log(
      JSON.stringify({
        base,
        cuentas: cuentas.length,
        credenciales: carpeta.archivo,
      }),
    );
  } finally {
    await data.destroy();
  }
}

main().catch((error) => {
  const codigo = /^[A-Z0-9_]{5,60}$/.test(error.code ?? error.codigo)
    ? ` Código ${error.code ?? error.codigo}.`
    : "";
  console.error(
    error instanceof ErrorDemo
      ? error.message
      : `La carga no terminó.${codigo} Conserva la carpeta privada para verificar o repetir el lote.`,
  );
  process.exitCode = 1;
});
