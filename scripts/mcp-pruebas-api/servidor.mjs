import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod/v4";
import {
  abrirCliente,
  ErrorLaboratorio,
  leerInventario,
  prepararLaboratorio,
} from "./cliente.mjs";
import {
  claveOperacion,
  ESCENARIOS,
  ejecutarEscenario,
} from "./escenarios.mjs";

function respuesta(resultado) {
  return {
    content: [{ type: "text", text: JSON.stringify(resultado) }],
    structuredContent: resultado,
  };
}

const laboratorio = prepararLaboratorio(process.env);
const servidor = new McpServer({
  name: "nuevos-horizontes-pruebas",
  version: "1.0.0",
});
const resultados = new Map();
const escenarios = Object.keys(ESCENARIOS);
const operacionesConEscenario = new Set(
  Object.values(ESCENARIOS).flatMap(({ pasos, operaciones }) =>
    (operaciones ?? pasos).map(claveOperacion),
  ),
);

function herramienta(funcion) {
  return async (entrada) => {
    try {
      return respuesta(await funcion(entrada));
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text:
              error instanceof ErrorLaboratorio
                ? error.message
                : "No se pudo completar la operación de laboratorio.",
          },
        ],
        isError: true,
      };
    }
  };
}

servidor.registerTool(
  "listar_operaciones",
  {
    description:
      "Lee Swagger local, filtra por grupo y muestra las operaciones con y sin escenario.",
    inputSchema: {
      grupo: z.string().optional(),
      soloPendientes: z.boolean().optional(),
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  herramienta(async ({ grupo, soloPendientes }) => {
    const inventario = await leerInventario(laboratorio.origen);
    const operaciones = inventario
      .map((operacion) => ({
        ...operacion,
        conEscenario: operacionesConEscenario.has(claveOperacion(operacion)),
      }))
      .filter(
        (op) =>
          (!grupo || op.grupo.toLowerCase().includes(grupo.toLowerCase())) &&
          (!soloPendientes || !op.conEscenario),
      );
    return { total: operaciones.length, operaciones };
  }),
);

servidor.registerTool(
  "ejecutar_escenario",
  {
    description:
      "Ejecuta un escenario de laboratorio con cuentas sintéticas y solicitudes definidas en el repositorio.",
    inputSchema: {
      escenario: z.enum(escenarios),
      variante: z.string().optional(),
    },
    annotations: { openWorldHint: false },
  },
  herramienta(async ({ escenario, variante }) => {
    const variantes = ESCENARIOS[escenario].variantes;
    if (variantes ? !variantes.includes(variante) : variante !== undefined) {
      throw new ErrorLaboratorio(
        variantes
          ? "Elige una variante de este escenario: " +
              variantes.join(", ") +
              "."
          : "Este escenario no admite variantes.",
      );
    }
    const inventario = await leerInventario(laboratorio.origen);
    const cliente = await abrirCliente(laboratorio);
    let resultado;
    let sesionesCerradas;
    try {
      resultado = await ejecutarEscenario(
        escenario,
        cliente,
        laboratorio,
        inventario,
        variante,
      );
    } finally {
      sesionesCerradas = await cliente.cerrar();
    }
    resultado = { ...resultado, sesionesCerradas };
    resultados.set(JSON.stringify([escenario, variante]), resultado);
    return resultado;
  }),
);

servidor.registerTool(
  "ver_cobertura",
  {
    description:
      "Compara Swagger con los casos definidos y los resultados de esta sesión MCP.",
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  herramienta(async () => {
    const inventario = await leerInventario(laboratorio.origen);
    const pruebas = [...resultados.values()].flatMap(
      ({ verificaciones }) => verificaciones,
    );
    const ejecutadas = new Set(
      pruebas
        .filter(({ observado }) => observado !== undefined)
        .map(({ operacion }) => operacion),
    );
    const conEscenario = inventario.filter((op) =>
      operacionesConEscenario.has(claveOperacion(op)),
    ).length;
    return {
      inventario: inventario.length,
      conEscenario,
      sinEscenario: inventario.length - conEscenario,
      ejecutadasEnEstaSesion: ejecutadas.size,
      comprobacionesEnEstaSesion: {
        aprobadas: pruebas.filter(({ resultado }) => resultado === "aprobada")
          .length,
        fallidas: pruebas.filter(({ resultado }) => resultado === "fallo")
          .length,
        omitidas: pruebas.filter(({ resultado }) => resultado === "omitida")
          .length,
      },
      escenarios: escenarios.map((nombre) => ({
        nombre,
        descripcion: ESCENARIOS[nombre].descripcion,
        variantes: ESCENARIOS[nombre].variantes,
        resultados: [...resultados.values()]
          .filter(({ escenario }) => escenario === nombre)
          .flatMap(({ variante, verificaciones }) =>
            verificaciones.map(({ caso, operacion, rol, resultado }) => ({
              variante,
              caso,
              operacion,
              rol,
              resultado,
            })),
          ),
      })),
    };
  }),
);

await servidor.connect(new StdioServerTransport());
