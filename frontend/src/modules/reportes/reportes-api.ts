import { apiRequest } from "@/shared/api/http-client";

export interface ReportRow {
  codigo?: string;
  nombre: string;
  cantidad: number;
  grupo?: string;
  categoria?: string;
  requiereRevision?: boolean;
}

export interface AdministrationReport {
  mujeresAtendidas: { total: number };
  mujeresPrimeraAtencion: { total: number };
  edades: { filas: ReportRow[]; total: number; sinDato: number };
  hijasHijosGestacion: {
    mujeres: number;
    hombres: number;
    sinClasificar: number;
    gestacion: number;
  };
  estadoCivil: { filas: ReportRow[]; total: number; sinDato: number };
  escolaridad: {
    sabeLeerEscribir: number;
    filas: ReportRow[];
    total: number;
    sinDato: number;
  };
  ocupaciones: { filas: ReportRow[]; total: number; sinDato: number };
  etnias: { filas: ReportRow[]; total: number; sinDato: number };
  nacionalidades: ReportRow[];
  procedencias: ReportRow[];
  areasResidencia: { filas: ReportRow[]; total: number };
  origenReferencia: { filas: ReportRow[]; total: number };
  personasAgresoras: { filas: ReportRow[]; total: number };
  tiposViolencia: { filas: ReportRow[]; total: number };
  motivosVisita: { filas: ReportRow[]; total: number };
  referenciasExternas: { filas: ReportRow[]; total: number };
  referenciasInternas: { filas: ReportRow[]; total: number };
  accionesPrimeraAtencion: { filas: ReportRow[]; total: number };
}

export interface AdministrationReportResponse {
  periodo: {
    anio: number;
    mes: number | null;
    inicio: string;
    finExclusivo: string;
    zonaHoraria: "America/Guatemala";
  };
  data: AdministrationReport;
}

export function getAdministrationReport(
  year: string,
  month: string,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ anio: year });
  if (month) query.set("mes", month);
  return apiRequest<AdministrationReportResponse>(
    `/reportes/administracion?${query.toString()}`,
    { signal },
  );
}

export interface InstitutionalListRow { id: string; nombre: string; fecha: string; area?: string; accion?: string; edad?: number; departamento?: string; municipio?: string; }
export interface InstitutionalListResponse { data: InstitutionalListRow[]; page: { nextCursor: string | null; hasMore: boolean }; }
export function getInstitutionalList(tipo: "SEGUIMIENTO" | "MINGOB", year: string, month: string, cursor?: string, signal?: AbortSignal) {
  const query = new URLSearchParams({ tipo, anio: year }); if (month) query.set("mes", month); if (cursor) query.set("cursor", cursor);
  return apiRequest<InstitutionalListResponse>(`/reportes/administracion/listados?${query}`, { signal });
}

