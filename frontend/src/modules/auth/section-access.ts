type Can = (action: string, resource: string) => boolean;

const sections = {
  beneficiarias: (can: Can) => can("consultar", "perfil_compartido"),
  fichas: (can: Can) => can("crear", "ficha_inicial"),
  reportes: (can: Can) => can("consultar", "reportes_institucionales"),
  albergue: (can: Can) => can("gestionar", "estancias_albergue"),
  ingreso: (can: Can) => can("registrar", "ingresos_albergue"),
  movimientos: (can: Can) =>
    can("gestionar", "estancias_albergue") &&
    can("gestionar", "movimientos_albergue"),
  egreso: (can: Can) =>
    can("gestionar", "estancias_albergue") &&
    can("confirmar_egreso", "estancias_albergue"),
  nacimiento: (can: Can) =>
    can("gestionar", "estancias_albergue") &&
    can("registrar", "nacimientos_albergue"),
  documentos: (can: Can) =>
    can("consultar", "expediente_completo") ||
    [
      "documentos_area",
      "documentos_medicos",
      "documentos_psicologicos",
      "documentos_legales",
      "documentos_sociales",
    ].some((resource) => can("consultar", resource)),
  evolucion: (can: Can) =>
    [
      "evolucion_area",
      "evolucion_medica",
      "evolucion_psicologica",
      "evolucion_legal",
      "evolucion_social",
      "evolucion_albergue",
    ].some(
      (resource) =>
        can("consultar", resource) ||
        can("gestionar", resource) ||
        can("registrar", resource),
    ),
  medicina: (can: Can) => canReadArea(can, "fichas_medicas"),
  psicologia: (can: Can) => canReadArea(can, "fichas_psicologicas"),
  legal: (can: Can) => canReadArea(can, "fichas_legales"),
  social: (can: Can) => canReadArea(can, "fichas_sociales"),
  referencias: (can: Can) =>
    canReadArea(can, "fichas_legales") || can("gestionar", "referencias"),
  guarderia: (can: Can) =>
    canReadArea(can, "fichas_guarderia") ||
    can("inscribir", "datos_infantiles"),
} satisfies Record<string, (can: Can) => boolean>;

function canReadArea(can: Can, resource: string) {
  // Las capacidades generales identifican un acceso posible. Solo la API
  // verifica a qué área y a qué expediente pertenece ese acceso.
  return (
    can("consultar", "expediente_completo") ||
    can("consultar", "fichas_area") ||
    can("gestionar", "fichas_area") ||
    can("consultar", resource) ||
    can("gestionar", resource)
  );
}

export type Section = keyof typeof sections;

export function canOpenSection(can: Can, section: Section) {
  return sections[section](can);
}

export const admissionNavigation = [
  { to: "/beneficiarias", label: "Beneficiarias", section: "beneficiarias" },
  { to: "/fichas/nueva", label: "Nueva ficha inicial", section: "fichas" },
  { to: "/fichas/borradores", label: "Borradores", section: "fichas" },
  { to: "/fichas/confirmadas", label: "Fichas confirmadas", section: "fichas" },
  { to: "/reportes", label: "Reportes institucionales", section: "reportes" },
] as const;

export const shelterNavigation = [
  { to: "/albergue", label: "Concurrencia", section: "albergue" },
  { to: "/albergue/ingreso", label: "Registrar ingreso", section: "ingreso" },
  {
    to: "/albergue/movimientos",
    label: "Salidas y retornos",
    section: "movimientos",
  },
  { to: "/albergue/cierres", label: "Egresos", section: "egreso" },
  { to: "/albergue/nacimientos", label: "Nacimientos", section: "nacimiento" },
  { to: "/albergue/historial", label: "Historial", section: "albergue" },
] as const;
