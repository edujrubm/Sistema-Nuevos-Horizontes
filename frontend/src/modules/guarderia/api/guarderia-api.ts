import { ApiError } from "@/shared/api/api-error";
import { apiRequest, areaRequestOptions } from "@/shared/api/http-client";
import { api as records } from "@/shared/api/area-records";

import type { Ficha, Pagina } from "@/shared/types/api";

export type CoincidenciaGuarderia = {
  tipo: "beneficiaria" | "hijo" | "responsable";
  id: string;
  beneficiariaId: string;
  nombre: string | null;
  ninoId: string | null;
  nombreNino: string | null;
  nombreBeneficiaria: string | null;
};
export type DatosHijoGuarderia = { nombre: string; cui?: string | null; fechaNacimiento: string };
export type ResponsableDelNino = {
  id: string;
  nombre: string;
  tipoDocumento: "DPI_CUI" | "PASAPORTE" | "OTRO";
  numeroDocumento: string;
  relacion: string;
  telefono: string;
  version: number;
};
export interface GuarderiaChild {
  ninoId: string;
  nombre: string | null;
  inscrito: boolean;
  tieneBorrador?: boolean;
  puedeInscribir?: boolean;
  puedeDesvincular?: boolean;
  cui?: string | null;
  desvinculacionPendiente?: boolean;
  edicionPendiente?: (DatosHijoGuarderia & { motivo: string }) | null;
  fechaNac: string | null;
  expedienteId: string;
}
export interface CatalogOption {
  id: string;
  nombre: string | null;
}
const noEncontrado = () =>
  new ApiError({
    estado: 404,
    codigo: "REGISTRO_NO_ENCONTRADO",
    mensaje: "No se encontró la ficha o el niño en este expediente.",
    errores: [],
    idSolicitud: "no-disponible",
  });

const rutaHijo = (beneficiaria: string, nino: string) =>
  `/guarderia/beneficiarias/${beneficiaria}/hijos/${nino}`;

export const guarderiaApi = {
  editarHijo: (beneficiaria: string, nino: string, datos: DatosHijoGuarderia & { motivo: string }) =>
    apiRequest<{ estado: string }>(rutaHijo(beneficiaria, nino) + "/edicion",
      { method: "POST", body: JSON.stringify(datos) }, areaRequestOptions),
  resolverEdicion: (beneficiaria: string, nino: string, accion: "aprobar" | "rechazar", motivo: string) =>
    apiRequest<{ estado: string }>(rutaHijo(beneficiaria, nino) + "/edicion/resolver",
      { method: "POST", body: JSON.stringify({ accion, motivo }) }, areaRequestOptions),
  responsablesDelNino: (beneficiaria: string, nino: string, signal?: AbortSignal) =>
    apiRequest<{ datos: ResponsableDelNino[] }>(rutaHijo(beneficiaria, nino) + "/responsables",
      { signal }, areaRequestOptions),
  guardarResponsableDelNino: (beneficiaria: string, nino: string, datos: Omit<ResponsableDelNino, "id">, id?: string) =>
    apiRequest<{ guardado: boolean }>(rutaHijo(beneficiaria, nino) + "/responsables" + (id ? "/" + id : ""),
      {
        method: id ? "PATCH" : "POST",
        body: JSON.stringify({
          ...datos, motivo: id ? "Actualización de persona autorizada" : "Alta de persona autorizada",
          cui: datos.tipoDocumento === "DPI_CUI" ? datos.numeroDocumento : undefined,
          numeroDocumento: datos.tipoDocumento === "DPI_CUI" ? undefined : datos.numeroDocumento,
        }),
      }, areaRequestOptions),
  eliminarResponsableDelNino: (beneficiaria: string, nino: string, id: string, version: number) =>
    apiRequest<{ eliminado: boolean }>(rutaHijo(beneficiaria, nino) + "/responsables/" + id + "/eliminar",
      { method: "POST", body: JSON.stringify({ version, motivo: "Retiro de autorización de Guardería" }) },
      areaRequestOptions),
  buscar: (termino: string, pagina: number, signal?: AbortSignal) =>
    apiRequest<Pagina<CoincidenciaGuarderia>>("/guarderia/buscar",
      { signal, method: "POST", body: JSON.stringify({ termino, pagina }) }, areaRequestOptions),
  children: (id: string, page: number, signal?: AbortSignal, ninoId?: string) =>
    apiRequest<Pagina<GuarderiaChild> & { puedeRegistrarHijo?: boolean; puedeAprobarDesvinculacion?: boolean; admisionConfirmada?: boolean }>(
      `/guarderia/beneficiarias/${id}/hijos?pagina=${page}${ninoId ? "&ninoId=" + encodeURIComponent(ninoId) : ""}`,
      { signal },
      areaRequestOptions,
    ),
  registrarHijo: (id: string, datos: { nombre: string; cui?: string; fechaNacimiento?: string }) =>
    apiRequest<{ data: { id: string } }>(
      `/guarderia/beneficiarias/${id}/hijos`,
      { method: "POST", body: JSON.stringify(datos) },
      areaRequestOptions,
    ),
  quitarHijo: (id: string, ninoId: string, motivo: string, accion = "solicitar") =>
    apiRequest<{ estado: string }>(
      `/guarderia/beneficiarias/${id}/hijos/${ninoId}/desvinculacion`,
      { method: "POST", body: JSON.stringify({ motivo, accion }) },
      areaRequestOptions,
    ),
  list: async (
    beneficiaryId: string,
    childId: string,
    page: number,
    childrenPage: number,
    signal?: AbortSignal,
  ) => {
    const children = await guarderiaApi.children(
      beneficiaryId,
      childrenPage,
      signal,
    );
    const child = children.datos.find((n) => n.ninoId === childId);
    if (!child) throw noEncontrado();
    const primeraFicha = !child.inscrito && !child.tieneBorrador &&
      children.admisionConfirmada === true && child.puedeInscribir === true;
    if (!child.inscrito && !child.tieneBorrador && !children.puedeRegistrarHijo && !primeraFicha)
      throw noEncontrado();
    const fichas = await records.infantiles(childId, page, signal).catch((error: unknown) => {
      if (primeraFicha && error instanceof ApiError &&
          error.estado === 404 && error.codigo === "REGISTRO_NO_ENCONTRADO")
        return { datos: [], total: 0, pagina: page, limite: children.limite };
      throw error;
    });
    if (
      fichas.datos.some(
        (ficha) =>
          ficha.tipo !== "GUARDERIA" ||
          ficha.ninoId !== child.ninoId ||
          !("expedienteId" in ficha) ||
          ficha.expedienteId !== child.expedienteId,
      )
    )
      throw noEncontrado();
    return { ...fichas, child };
  },
  get: async (id: string, beneficiaryId: string, signal?: AbortSignal) => {
    const [result, person] = await Promise.all([
      apiRequest<{ data: Ficha & { expedienteId: string } }>(
        `/formularios-area/${id}`,
        { signal },
        areaRequestOptions,
      ),
      apiRequest<{ expediente: { id: string } | null }>(
        `/beneficiarias/${beneficiaryId}`,
        { signal },
        areaRequestOptions,
      ),
    ]);
    if (
      result.data.tipo !== "GUARDERIA" ||
      !result.data.ninoId ||
      result.data.expedienteId !== person.expediente?.id
    )
      throw noEncontrado();
    return result.data;
  },
  catalogs: async (signal?: AbortSignal) => {
    const [etnias, escolaridades] = await Promise.all([
      apiRequest<{ data: CatalogOption[] }>(
        "/catalogos/etnias",
        { signal },
        areaRequestOptions,
      ),
      apiRequest<{ data: CatalogOption[] }>(
        "/catalogos/niveles-estudio",
        {
          signal,
        },
        areaRequestOptions,
      ),
    ]);
    return { etnias: etnias.data, escolaridades: escolaridades.data };
  },
  maternalCatalog: async (
    tipo: "estados-civiles" | "ocupaciones",
    signal?: AbortSignal,
  ) =>
    (
      await apiRequest<{ data: CatalogOption[] }>(
        `/catalogos/${tipo}`,
        {
          signal,
        },
        areaRequestOptions,
      )
    ).data,
  create: (
    id: string,
    input: {
      ninoId: string;
      fechaAtencion: string;
      profesionalId: string;
      detalle: Record<string, unknown>;
    },
  ) => records.crearFicha(id, { ...input, tipo: "GUARDERIA" }),
  save: (
    id: string,
    version: number,
    detalle: Record<string, unknown>,
    fechaAtencion: string,
    profesionalId: string,
  ) =>
    records.guardarFicha(id, {
      version,
      motivo: "Guardado de borrador",
      detalle,
      fechaAtencion,
      profesionalId,
    }),
  confirm: (id: string, version: number) =>
    records.confirmarFicha(id, {
      version,
      motivo: "Confirmación inicial de ficha",
    }),
  discard: (id: string, version: number, motivo: string) =>
    apiRequest<{ data: Ficha }>(
      `/formularios-area/${id}/descartar`,
      {
        method: "POST",
        body: JSON.stringify({ version, motivo }),
      },
      areaRequestOptions,
    ),
};

export function childrenPage(value: string | null) {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 1;
}
