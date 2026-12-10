// Inventario de Swagger cotejado para verificar el guard. Un cambio de política detiene el caso.
const RUTAS = {
  evolucion: [
    "GET /api/v1/beneficiarias/{id}/hoja-evolutiva",
    "POST /api/v1/beneficiarias/{id}/hoja-evolutiva",
    "PATCH /api/v1/entradas-evolutivas/{id}",
    "GET /api/v1/entradas-evolutivas/{id}/revisiones",
  ],
  albergue: [
    "GET /api/v1/albergue/estancias",
    "POST /api/v1/albergue/estancias",
    "POST /api/v1/albergue/estancias/buscar",
    "GET /api/v1/albergue/estancias/{id}",
    "POST /api/v1/albergue/estancias/{id}/salidas-temporales",
    "POST /api/v1/albergue/estancias/{id}/retornos",
    "POST /api/v1/albergue/estancias/{id}/nacimientos",
    "GET /api/v1/albergue/resumen",
    "GET /api/v1/albergue/salidas-temporales/pendientes",
    "GET /api/v1/albergue/movimientos",
    "GET /api/v1/albergue/estados",
    "GET /api/v1/albergue/historial",
  ],
  beneficiarias: [
    "PATCH /api/v1/beneficiarias/{id}",
    "GET /api/v1/beneficiarias/{id}/historial",
  ],
  formularios_area: ["GET /api/v1/tipos-formulario"],
  legal: [
    "POST /api/v1/legal/beneficiarias/{id}/referencias",
    "PATCH /api/v1/legal/referencias/{id}",
    "POST /api/v1/legal/referencias/{id}/confirmar",
  ],
  medicina: [
    "GET /api/v1/medicina/beneficiarias/{id}/fichas",
    "GET /api/v1/medicina/hijos/{id}/fichas",
  ],
  trabajo_social: ["GET /api/v1/trabajo-social/beneficiarias/{id}/resumen"],
  infancia: [
    "POST /api/v1/beneficiarias/{id}/hijos",
    "PATCH /api/v1/hijos/{id}",
    "POST /api/v1/hijos/{id}/inactivar",
    "POST /api/v1/hijos/{id}/reactivar",
  ],
};

function operacion(valor) {
  const [metodo, ruta] = valor.split(" ");
  return { metodo, ruta };
}

export const RUTAS_CERRADAS = {
  descripcion:
    "Verifica 401 y 403 del guard en rutas cerradas. Las mutaciones usan un cuerpo vacío para verificar la barrera sin ejecutar un flujo de negocio.",
  variantes: ["todas", ...Object.keys(RUTAS)],
  operaciones: Object.values(RUTAS).flat().map(operacion),
  preparar(laboratorio, variante) {
    const rutas =
      variante === "todas" ? Object.values(RUTAS).flat() : RUTAS[variante];
    return rutas.flatMap((valor) => {
      const { metodo, ruta } = operacion(valor);
      const paso = {
        metodo,
        ruta,
        id: ruta.includes("{id}")
          ? () => laboratorio.beneficiariaId
          : undefined,
        cuerpo: metodo === "GET" ? undefined : {},
        requiereCierreSwagger: true,
      };
      return [
        {
          ...paso,
          caso: "Guard sin sesión",
          estado: 401,
          codigo: "AUTENTICACION_REQUERIDA",
        },
        {
          ...paso,
          caso: "Guard con sesión válida",
          rol: "medico",
          estado: 403,
          codigo: "ACCESO_DENEGADO",
        },
      ];
    });
  },
};
