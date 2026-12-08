import { ErrorPublicoException } from "../../common/errors/error-publico.exception";

const aliases = [
  {
    origen: "episodio-reciente",
    campo: "relato",
    destino: "analisis-riesgo",
    canonico: "analisis",
  },
  {
    origen: "evaluacion",
    campo: "detalle",
    destino: "entrevista-inicial",
    canonico: "detalle",
  },
] as const;

/** Los rótulos anteriores son alias de la misma narrativa, no textos adicionales. */
export function normalizarNarrativasFicha(
  entrada: Record<string, Record<string, unknown>>,
) {
  const invalidas = Object.entries(entrada).filter(
    ([, contenido]) =>
      contenido === null ||
      typeof contenido !== "object" ||
      Array.isArray(contenido),
  );
  if (invalidas.length)
    throw new ErrorPublicoException(
      400,
      "DATOS_INVALIDOS",
      "Cada sección debe ser un objeto.",
      invalidas.map(([seccion]) => ({
        campo: seccion,
        mensaje: "Envía un objeto con los campos de la sección.",
      })),
    );
  const resultado = structuredClone(entrada);
  for (const { origen, campo, destino, canonico } of aliases) {
    if (!resultado[origen] || !(campo in resultado[origen])) continue;
    const valor = resultado[origen][campo];
    const existente = resultado[destino]?.[canonico];
    if (existente !== undefined && existente !== valor)
      throw new ErrorPublicoException(
        400,
        "DATOS_INVALIDOS",
        "La misma narrativa contiene dos textos distintos.",
        [
          {
            campo: `${origen}.${campo}`,
            mensaje: `Envía un único texto para ${destino}.${canonico}.`,
          },
        ],
      );
    resultado[destino] = { ...resultado[destino], [canonico]: valor };
    delete resultado[origen][campo];
  }
  return resultado;
}

const camposNarrativos: Record<string, readonly string[]> = {
  identificacion: ["observacionesIdentificacion"],
  "motivo-consulta": ["relato"],
  "analisis-riesgo": ["analisis"],
  "plan-seguridad": ["plan"],
  "entrevista-inicial": ["detalle"],
  seguimiento: ["detalle"],
  observaciones: ["detalle"],
};

/** La restricción PostgreSQL sigue siendo la autoridad; anticipar errores evita perder campos sin aviso. */
export function validarContenidoNarrativo(
  secciones: Record<string, Record<string, unknown>>,
) {
  const errores = Object.entries(secciones).flatMap(([seccion, contenido]) =>
    Object.entries(contenido).flatMap(([campo, valor]) => {
      if (!(camposNarrativos[seccion] ?? []).includes(campo))
        return [
          {
            campo: `${seccion}.${campo}`,
            mensaje:
              campo === "entrevistador"
                ? "La entrevistadora se obtiene de la cuenta creadora y no es editable."
                : "Este campo no pertenece al contrato vigente de la sección.",
          },
        ];
      return typeof valor === "string"
        ? []
        : [
            {
              campo: `${seccion}.${campo}`,
              mensaje: "La narrativa debe ser texto.",
            },
          ];
    }),
  );
  if (errores.length)
    throw new ErrorPublicoException(
      400,
      "DATOS_INVALIDOS",
      "Revisa los campos de la ficha inicial.",
      errores,
    );
}
