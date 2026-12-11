import { ApiError, parseApiError } from "./api-error";
import {
  AUTH_UNAUTHORIZED_EVENT,
  clearAuthSession,
  currentAccessToken,
} from "@/modules/auth/auth-storage";

export interface ApiRequestOptions {
  responseType?: "pdf" | "excel";
  timeoutMs?: number;
  baseUrl?: string;
}
/** Conserva el límite ya utilizado por los registros de área. */
export const areaRequestOptions: ApiRequestOptions = { timeoutMs: 20_000 };

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: ApiRequestOptions = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  const expectedType = options.responseType === "pdf" ? "application/pdf" :
    options.responseType === "excel" ? "application/xml" : "application/json";
  headers.set("Accept", expectedType);
  if (
    init.body &&
    !(init.body instanceof FormData) &&
    !headers.has("Content-Type")
  ) {
    headers.set("Content-Type", "application/json");
  }
  const token = currentAccessToken();
  if (token && !headers.has("Authorization"))
    headers.set("Authorization", `Bearer ${token}`);
  const controller = new AbortController();
  const abort = () => controller.abort();
  init.signal?.addEventListener("abort", abort, { once: true });
  if (init.signal?.aborted) controller.abort();
  // Los consumidores existentes del equipo conservan su comportamiento sin un límite nuevo.
  const timeout =
    options.timeoutMs === undefined
      ? undefined
      : setTimeout(abort, options.timeoutMs);
  try {
    // Configuración única para módulos actuales y consumidores de compatibilidad.
    const base =
      options.baseUrl ||
      import.meta.env.VITE_API_BASE_URL ||
      import.meta.env.VITE_API_BASE ||
      "/api/v1";
    const response = await fetch(`${base}${path}`, {
      ...init,
      method: init.method || "GET",
      headers,
      signal: controller.signal,
      credentials: "same-origin",
    });
    if (response.ok && options.responseType) {
      if (response.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== expectedType) {
        throw new ApiError({
          estado: response.status,
          codigo: "PDF_INVALIDO",
          mensaje: options.responseType === "pdf" ? "No se recibió un archivo PDF válido." : "No se recibió un archivo de Excel válido.",
          errores: [],
          idSolicitud: "no-disponible",
        });
      }
      return await response.blob() as T;
    }
    const payload: unknown = await response.json().catch(() => undefined);
    if (!response.ok) {
      if (response.status === 401 && token && currentAccessToken() === token) {
        clearAuthSession();
        window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
      }
      throw parseApiError(payload, response.status);
    }
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError || init.signal?.aborted) throw error;
    const writing = !["GET", "HEAD"].includes(
      (init.method || "GET").toUpperCase(),
    );
    throw new ApiError({
      estado: 0,
      codigo: writing ? "RESPUESTA_NO_RECIBIDA" : "CONEXION_NO_DISPONIBLE",
      mensaje: writing
        ? "No recibimos confirmación. Consulta el registro antes de volver a guardar para evitar duplicados."
        : "No se pudo conectar. Conservamos los datos; intenta de nuevo.",
      errores: [],
      idSolicitud: "no-disponible",
    });
  } finally {
    if (timeout !== undefined) clearTimeout(timeout);
    init.signal?.removeEventListener("abort", abort);
  }
}
