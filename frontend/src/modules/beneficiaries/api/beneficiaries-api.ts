import { apiRequest } from "@/shared/api/http-client";

export interface BeneficiarySummary {
  id: string;
  nombre: string;
  fechaNacimiento?: string | null;
  cuiEnmascarado?: string | null;
}

export interface BeneficiaryMatchSearch {
  nombre?: string;
  cui?: string;
}

export interface BeneficiariesResponse {
  data: BeneficiarySummary[];
  page: { nextCursor: string | null; hasMore: boolean };
}

export interface BeneficiaryDetail extends BeneficiarySummary {
  alfabetismo?: boolean | null;
  enfermedadPermanente?: boolean | null;
  nombreEnfermedad?: string | null;
  tipoTratamiento?: string | null;
  otrosPadecimientos?: string | null;
  version: number;
  expediente: {
    id: string;
    activo: boolean;
    version: number;
    motivoInactivacion?: string | null;
  } | null;
  fichaInicial: {
    id: string;
    correlativo?: string | null;
    lugar?: string | null;
    fecha?: string | null;
    estado: "BORRADOR" | "CONFIRMADA";
    version: number;
    actualizadoEn?: string;
  } | null;
}

export interface BeneficiaryChild {
  id: string;
  nombre: string;
  cuiEnmascarado?: string | null;
  fechaNacimiento?: string | null;
  reconocido?: boolean | null;
  genero?: string | null;
  activo: boolean;
  version: number;
}

export interface CreateBeneficiaryChildInput {
  nombre: string;
  cui?: string;
  fechaNacimiento?: string;
  reconocido?: boolean;
  genero?: "F" | "M" | "O";
}

export interface ChangeBeneficiaryStatusInput {
  version: number;
  motivo: string;
}

export function listBeneficiaries(
  search: string,
  cursor?: string,
  signal?: AbortSignal,
) {
  const query = new URLSearchParams({ limite: "20" });
  if (search.trim()) query.set("nombre", search.trim());
  if (cursor) query.set("cursor", cursor);
  return apiRequest<BeneficiariesResponse>(`/beneficiarias?${query}`, {
    signal,
  });
}

export function deactivateBeneficiary(
  id: string,
  input: ChangeBeneficiaryStatusInput,
) {
  return apiRequest<{ data: BeneficiaryDetail["expediente"] }>(
    `/beneficiarias/${id}/inactivar`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function reactivateBeneficiary(
  id: string,
  input: ChangeBeneficiaryStatusInput,
) {
  return apiRequest<{ data: BeneficiaryDetail["expediente"] }>(
    `/beneficiarias/${id}/reactivar`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function getBeneficiary(id: string, signal?: AbortSignal) {
  return apiRequest<BeneficiaryDetail>(`/beneficiarias/${id}`, { signal });
}

export function listBeneficiaryChildren(id: string, signal?: AbortSignal) {
  return apiRequest<{ data: BeneficiaryChild[] }>(
    `/beneficiarias/${id}/hijos`,
    { signal },
  );
}

export function createBeneficiaryChild(
  beneficiaryId: string,
  input: CreateBeneficiaryChildInput,
) {
  return apiRequest<{ data: BeneficiaryChild }>(
    `/beneficiarias/${beneficiaryId}/hijos`,
    { method: "POST", body: JSON.stringify(input) },
  );
}

export function searchBeneficiaryMatches(
  filters: BeneficiaryMatchSearch,
  signal?: AbortSignal,
) {
  return apiRequest<{ data: BeneficiarySummary[] }>(
    "/beneficiarias/buscar-coincidencias",
    {
      method: "POST",
      body: JSON.stringify(filters),
      signal,
    },
  );
}

export const narrativeTitles = {
  "motivo-consulta": "Motivo de consulta",
  "entrevista-inicial": "Entrevista inicial",
  "analisis-riesgo": "Análisis de riesgo",
  "plan-seguridad": "Plan de seguridad",
  observaciones: "Observaciones",
} as const;

export function getRestrictedNarratives(id: string, signal: AbortSignal) {
  return apiRequest<{ data: Array<{
    seccion: keyof typeof narrativeTitles;
    contenido: Record<string, string>;
  }> }>(`/beneficiarias/${id}/ficha-inicial/narrativas`, { signal });
}