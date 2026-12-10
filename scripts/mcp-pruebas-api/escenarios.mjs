import { AutenticacionLimitada, ErrorLaboratorio } from "./cliente.mjs";
import { ESCENARIOS_COORDINACION } from "./coordinacion.mjs";
import { ESCENARIOS_LECTURA } from "./lecturas.mjs";
import { RUTAS_CERRADAS } from "./rutas-cerradas.mjs";
import { SESION_Y_CAPACIDADES } from "./sesion.mjs";

const MEDICINA = "MEDICINA_MUJER";
const BENEFICIARIA = "/api/v1/beneficiarias/{id}";
const FORMULARIOS = BENEFICIARIA + "/formularios-area";
const FORMULARIO = "/api/v1/formularios-area/{id}";
const ARCHIVO = "/api/v1/documentos/{id}/archivo";
const medicaConfirmada = (ficha) =>
  ficha?.tipo === MEDICINA && ficha.estado === "CONFIRMADO";

export const ESCENARIOS = {
  ...ESCENARIOS_COORDINACION,
  ...ESCENARIOS_LECTURA,
  rutas_cerradas: RUTAS_CERRADAS,
  sesion_y_capacidades: SESION_Y_CAPACIDADES,
  admision_lectura: {
    descripcion:
      "Inicio de sesión de Secretaría, identidad, capacidades y lectura de la beneficiaria sintética.",
    pasos: [
      { ruta: "/api/seguridad/perfil", rol: "secretaria", estado: 200 },
      { ruta: "/api/seguridad/capacidades", rol: "secretaria", estado: 200 },
      {
        ruta: BENEFICIARIA,
        rol: "secretaria",
        estado: 200,
        id: ({ beneficiariaId }) => beneficiariaId,
      },
    ],
  },
  ficha_por_area: {
    descripcion:
      "Coordinación consulta una ficha médica confirmada y Psicología recibe una denegación para la misma ficha.",
    pasos: [
      {
        ruta: FORMULARIOS,
        rol: "coordinador_medicina",
        estado: 200,
        id: ({ beneficiariaId }) => beneficiariaId,
        consulta: "?tipo=" + MEDICINA,
        comprobar: ({ datos }, contexto) => {
          const ficha = datos?.data?.find(medicaConfirmada);
          if (!ficha?.id || !/^[1-9]\d{0,18}$/.test(ficha.id)) return false;
          contexto.formularioMedicoId = ficha.id;
          return true;
        },
      },
      {
        ruta: FORMULARIO,
        rol: "coordinador_medicina",
        estado: 200,
        id: ({ formularioMedicoId }) => formularioMedicoId,
        comprobar: ({ datos }) => medicaConfirmada(datos?.data),
      },
      {
        ruta: FORMULARIO,
        rol: "psicologo",
        estado: 404,
        id: ({ formularioMedicoId }) => formularioMedicoId,
        codigo: "REGISTRO_NO_ENCONTRADO",
      },
    ],
  },
  documento_por_area: {
    descripcion:
      "Dirección descarga el PDF sintético y Psicología queda sin acceso al documento médico.",
    pasos: [
      {
        ruta: ARCHIVO,
        rol: "directora",
        estado: 200,
        id: ({ documentoId }) => documentoId,
        comprobar: ({ tipo, bytes }) =>
          tipo.includes("application/pdf") &&
          Buffer.from(bytes.subarray(0, 5)).toString("ascii") === "%PDF-",
      },
      {
        ruta: ARCHIVO,
        rol: "psicologo",
        estado: 403,
        id: ({ documentoId }) => documentoId,
        codigo: "ACCESO_DENEGADO",
      },
    ],
  },
  denegacion_por_defecto: {
    descripcion:
      "La API exige sesión para listar beneficiarias y mantiene bloqueado el catálogo de formularios sin política.",
    pasos: [
      {
        ruta: "/api/v1/beneficiarias",
        estado: 401,
        codigo: "AUTENTICACION_REQUERIDA",
      },
      {
        ruta: "/api/v1/tipos-formulario",
        rol: "medico",
        estado: 403,
        codigo: "ACCESO_DENEGADO",
      },
    ],
  },
  validacion_fechas: {
    descripcion: "La API rechaza las fechas de alta en día-mes-año.",
    pasos: [
      {
        metodo: "POST",
        ruta: "/api/v1/fichas-iniciales",
        rol: "secretaria",
        estado: 400,
        codigo: "DATOS_INVALIDOS",
        cuerpo: {
          nombre: "Alta sintética para validar fechas",
          tipoDocumento: "SIN_DOCUMENTO",
          fechaNacimiento: "15-02-1990",
          fechaEntrevista: "08-10-2026",
          paisOrigenId: "1",
          departamentoOrigenId: "22",
          municipioOrigenId: "113",
        },
        comprobar: ({ datos }) =>
          ["fechaNacimiento", "fechaEntrevista"].every((campo) =>
            datos?.errores?.some((error) => error.campo === campo),
          ),
      },
    ],
  },
};

export function claveOperacion({ metodo = "GET", ruta }) {
  return metodo + " " + ruta;
}

export async function ejecutarEscenario(
  nombre,
  cliente,
  laboratorio,
  inventario,
  variante,
) {
  const escenario = ESCENARIOS[nombre];
  const pasos = escenario.preparar
    ? await escenario.preparar(laboratorio, variante)
    : escenario.pasos;
  const contexto = { ...laboratorio };
  const existentes = new Map(inventario.map((op) => [claveOperacion(op), op]));
  const verificaciones = [];

  for (const paso of pasos) {
    const operacion = claveOperacion(paso);
    const registro = {
      caso: paso.caso ?? `${operacion} (${paso.rol ?? "sin sesión"})`,
      operacion,
      rol: paso.rol ?? "sin sesión",
      esperado: paso.estado,
      codigoEsperado: paso.codigo,
    };
    if (!existentes.has(operacion)) {
      verificaciones.push({
        ...registro,
        resultado: "fallo",
        motivo: "La operación ya no aparece en Swagger.",
      });
      continue;
    }
    if (
      paso.requiereCierreSwagger &&
      !existentes
        .get(operacion)
        .acceso?.startsWith("Denegada por el guard global")
    ) {
      verificaciones.push({
        ...registro,
        resultado: "fallo",
        motivo:
          "Swagger ya no declara la operación cerrada por defecto. Revisar su política antes de ejecutarla.",
      });
      continue;
    }
    if (paso.omitir) {
      verificaciones.push({
        ...registro,
        resultado: "omitida",
        motivo: paso.omitir,
      });
      continue;
    }
    const parametros =
      paso.parametros ?? (paso.id ? { id: paso.id(contexto) } : {});
    if (Object.values(parametros).some((valor) => !valor)) {
      verificaciones.push({
        ...registro,
        resultado: "omitida",
        motivo: "Faltó un ID de un paso anterior.",
      });
      continue;
    }
    try {
      const ruta =
        paso.ruta.replace(/\{(\w+)\}/g, (_, parametro) => {
          if (!Object.hasOwn(parametros, parametro))
            throw new ErrorLaboratorio("Falta un parámetro del escenario.");
          return encodeURIComponent(parametros[parametro]);
        }) + (paso.consulta ?? "");
      const obs = paso.solicitar
        ? await paso.solicitar(cliente, contexto)
        : await cliente.consultar(
            paso.metodo ?? "GET",
            ruta,
            paso.rol,
            paso.cuerpo,
          );
      if (!obs) {
        verificaciones.push({
          ...registro,
          resultado: "omitida",
          motivo: "Faltó completar el paso previo de sesión.",
        });
        continue;
      }
      const codigo = /^[A-Z0-9_]{1,60}$/.test(obs.datos?.codigo ?? "")
        ? obs.datos.codigo
        : undefined;
      const idSolicitud = /^SOL-[a-f0-9-]{10,40}$/i.test(
        obs.datos?.idSolicitud ?? "",
      )
        ? obs.datos.idSolicitud
        : undefined;
      const observado = {
        ...registro,
        observado: obs.estado,
        codigo,
        idSolicitud,
      };
      if (
        obs.estado === 429 &&
        paso.ruta === "/api/seguridad/login" &&
        paso.estado === 200
      ) {
        verificaciones.push({
          ...observado,
          resultado: "omitida",
          motivo:
            "El límite vigente de inicios de sesión impidió verificar el ingreso.",
        });
        continue;
      }
      const coincide =
        obs.estado === paso.estado && (!paso.codigo || paso.codigo === codigo);
      const aprobado =
        coincide && (!paso.comprobar || paso.comprobar(obs, contexto));
      verificaciones.push({
        ...observado,
        resultado: aprobado ? "aprobada" : "fallo",
        ...(!aprobado && coincide
          ? { motivo: "El cuerpo no cumple la expectativa del caso." }
          : {}),
      });
    } catch (error) {
      verificaciones.push({
        ...registro,
        resultado: error instanceof AutenticacionLimitada ? "omitida" : "fallo",
        motivo:
          error instanceof ErrorLaboratorio
            ? error.message
            : "Falló la ejecución del paso.",
      });
    }
  }
  return { escenario: nombre, variante, verificaciones };
}
