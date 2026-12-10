import { readFile } from "node:fs/promises";
import path from "node:path";
import newman from "newman";

export class ErrorLaboratorio extends Error {}
export class AutenticacionLimitada extends ErrorLaboratorio {}

export const METODOS = new Set([
  "get",
  "post",
  "patch",
  "put",
  "delete",
  "head",
  "options",
  "trace",
]);

function idValido(valor) {
  return (
    typeof valor === "string" &&
    /^[1-9]\d{0,18}$/.test(valor) &&
    BigInt(valor) <= 9223372036854775807n
  );
}

export function prepararLaboratorio(env) {
  const puerto = Number(env.NH_MCP_PORT ?? env.PORT ?? "3000");
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535)
    throw new ErrorLaboratorio("Configura un puerto válido para la API local.");
  for (const clave of ["NO_PROXY", "no_proxy"])
    process.env[clave] = [process.env[clave], "127.0.0.1"]
      .filter(Boolean)
      .join(",");

  return {
    origen: "http://127.0.0.1:" + puerto,
    base: env.DATABASE_NAME,
    host: env.DATABASE_HOST,
    modo: env.NODE_ENV,
    credenciales: env.NH_MCP_CREDENCIALES,
    beneficiariaId: env.NH_MCP_BENEFICIARIA_ID ?? "1",
    documentoId: env.NH_MCP_DOCUMENTO_ID ?? "1",
  };
}

/** Swagger expone el catálogo. Las expectativas de prueba viven en los escenarios. */
export async function leerInventario(origen) {
  let res;
  try {
    res = await fetch(origen + "/api/docs-json", {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new ErrorLaboratorio(
      "Swagger no respondió. Comprueba que la API de laboratorio esté iniciada.",
    );
  }
  if (!res.ok)
    throw new ErrorLaboratorio(
      "No fue posible leer el contrato OpenAPI local.",
    );
  const contrato = await res.json();
  return Object.entries(contrato.paths ?? {}).flatMap(([ruta, metodos]) =>
    Object.entries(metodos)
      .filter(([metodo]) => METODOS.has(metodo))
      .map(([metodo, operacion]) => ({
        operacionId: operacion.operationId,
        metodo: metodo.toUpperCase(),
        ruta,
        grupo: operacion.tags?.[0] ?? "Sin grupo",
        acceso: operacion.description?.split("**Acceso.** ").at(-1) ?? null,
      })),
  );
}

function peticion(origen, metodo, ruta, { token, cuerpo } = {}) {
  const url = new URL(ruta, origen);
  if (url.origin !== origen || !url.pathname.startsWith("/api/"))
    throw new ErrorLaboratorio(
      "La operación debe pertenecer al servidor local.",
    );
  const header = [
    ...(token ? [{ key: "Authorization", value: "Bearer " + token }] : []),
    ...(cuerpo ? [{ key: "Content-Type", value: "application/json" }] : []),
  ];

  return new Promise((resolve, reject) => {
    let respuesta;
    const solicitud = {
      method: metodo,
      url: url.href,
      header,
      ...(cuerpo ? { body: { mode: "raw", raw: JSON.stringify(cuerpo) } } : {}),
    };
    newman
      .run(
        {
          collection: {
            info: {
              name: "Pruebas de laboratorio",
              schema:
                "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
            },
            item: [{ name: "Operación local", request: solicitud }],
          },
          reporters: [],
          timeoutRequest: 5000,
          ignoreRedirects: true,
        },
        (error) => {
          if (error || !respuesta)
            reject(
              new ErrorLaboratorio(
                "La operación no obtuvo respuesta válida de la API local.",
              ),
            );
          else resolve(respuesta);
        },
      )
      .on("request", (error, evento) => {
        if (error || !evento.response) return;
        const respuestaHttp = evento.response;
        const bytes = respuestaHttp.stream ?? Buffer.alloc(0);
        const tipo = respuestaHttp.headers.get("Content-Type") ?? "";
        let datos;
        if (tipo.includes("application/json")) {
          try {
            datos = JSON.parse(bytes.toString("utf8"));
          } catch {}
        }
        respuesta = { estado: respuestaHttp.code, datos, tipo, bytes };
      });
  });
}

export async function abrirCliente(laboratorio) {
  const {
    origen,
    modo,
    host,
    base,
    credenciales,
    beneficiariaId,
    documentoId,
  } = laboratorio;
  if (
    !["test", "development"].includes(modo) ||
    !["127.0.0.1", "localhost", "::1"].includes(host) ||
    !base
  )
    throw new ErrorLaboratorio(
      "El escenario requiere un .env de desarrollo o prueba apuntando a PostgreSQL local.",
    );
  if (!idValido(beneficiariaId) || !idValido(documentoId))
    throw new ErrorLaboratorio(
      "Los IDs del expediente sintético y del PDF deben ser cadenas válidas.",
    );
  if (!credenciales || !path.isAbsolute(credenciales))
    throw new ErrorLaboratorio(
      "Configura NH_MCP_CREDENCIALES con la ruta absoluta del lote privado.",
    );
  let lote;
  try {
    lote = JSON.parse(await readFile(credenciales, "utf8"));
  } catch {
    throw new ErrorLaboratorio(
      "No fue posible abrir el lote privado de cuentas de laboratorio.",
    );
  }
  if (
    lote.estado !== "CONFIRMADO" ||
    lote.destino?.database !== base ||
    !Array.isArray(lote.cuentas)
  )
    throw new ErrorLaboratorio(
      "El lote privado no corresponde a la base local configurada.",
    );

  const sesiones = new Map();
  const rechazos = new Map();

  async function ingresar(rol) {
    const cuenta = lote.cuentas.find(
      (item) => item.usuario === "qa." + rol && item.rol === rol,
    );
    if (!cuenta?.contrasena)
      throw new ErrorLaboratorio(
        "Falta una cuenta de laboratorio para el rol " + rol + ".",
      );
    const respuesta = await peticion(origen, "POST", "/api/seguridad/login", {
      cuerpo: { nombre_usuario: cuenta.usuario, contrasena: cuenta.contrasena },
    });
    const token = respuesta.datos?.access_token;
    if (respuesta.estado === 200 && typeof token === "string") {
      sesiones.set(rol, { token, renovacion: respuesta.datos.refresh_token });
    }
    return respuesta;
  }

  async function autenticar(rol) {
    // El caso de cierre reutiliza el JWT revocado para comprobar que la API lo rechaza.
    if (sesiones.has(rol)) return sesiones.get(rol).token;
    if (rechazos.has(rol)) throw rechazos.get(rol);
    const respuesta = await ingresar(rol);
    const token = sesiones.get(rol)?.token;
    if (respuesta.estado !== 200 || typeof token !== "string") {
      const ErrorIngreso =
        respuesta.estado === 429 ? AutenticacionLimitada : ErrorLaboratorio;
      const rechazo = new ErrorIngreso(
        "El ingreso del rol " +
          rol +
          " respondió HTTP " +
          respuesta.estado +
          ".",
      );
      rechazos.set(rol, rechazo);
      throw rechazo;
    }
    return token;
  }

  async function cerrarSesion(rol) {
    const sesion = sesiones.get(rol);
    if (!sesion || sesion.cerrada) return;
    const respuesta = await peticion(origen, "POST", "/api/seguridad/logout", {
      token: sesion.token,
    });
    if ([200, 204].includes(respuesta.estado)) sesion.cerrada = true;
    return respuesta;
  }

  return {
    ingresar,
    cerrarSesion,
    async renovar(rol) {
      const sesion = sesiones.get(rol);
      if (!sesion?.renovacion || sesion.cerrada) return;
      const respuesta = await peticion(
        origen,
        "POST",
        "/api/seguridad/renovar-token",
        {
          cuerpo: { refresh_token: sesion.renovacion },
        },
      );
      const { access_token, refresh_token } = respuesta.datos ?? {};
      if (
        respuesta.estado === 200 &&
        typeof access_token === "string" &&
        typeof refresh_token === "string"
      ) {
        sesion.token = access_token;
        sesion.renovacion = refresh_token;
      }
      return respuesta;
    },
    async consultar(metodo, ruta, rol, cuerpo) {
      const token = rol ? await autenticar(rol) : undefined;
      return peticion(origen, metodo, ruta, { token, cuerpo });
    },
    async cerrar() {
      const cierres = await Promise.allSettled(
        [...sesiones.entries()]
          .filter(([, sesion]) => !sesion.cerrada)
          .map(([rol]) => cerrarSesion(rol)),
      );
      sesiones.clear();
      return cierres.every(
        (cierre) =>
          cierre.status === "fulfilled" &&
          [200, 204].includes(cierre.value.estado),
      );
    },
  };
}
