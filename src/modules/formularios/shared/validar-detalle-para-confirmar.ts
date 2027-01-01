import { ErrorApi } from "../../../common/errors/error-api";

/** Campos de contenido de las fichas aprobadas. La cabecera y la firma tienen su propio flujo. */
const CAMPOS_REQUERIDOS = {
  LEGAL: ["diagnosticoJuridico", "objetivoLegal", "planTratamiento"],
  SOCIAL: [
    "historiaViolencia", "diagnosticoSocial", "riesgosIdentificados", "planEliminacionRiesgos",
    "objetivoGeneral", "actividades", "evaluacion",
  ],
} as const;

export function validarDetalleParaConfirmar(
  tipo: keyof typeof CAMPOS_REQUERIDOS,
  detalle: Readonly<Record<string, unknown>>,
) {
  const errores = CAMPOS_REQUERIDOS[tipo].flatMap((campo) => {
    const valor = detalle[campo];
    if (typeof valor === "string" && valor.trim()) return [];
    return [{ campo: `detalle.${campo}`, mensaje: "Completa este campo antes de confirmar." }];
  });
  if (tipo === "LEGAL" && ![detalle.diligenciamiento, detalle.acuerdosProximosPasos]
    .some((valor) => typeof valor === "string" && Boolean(valor.trim()))) {
    errores.push({
      campo: "detalle.diligenciamiento",
      mensaje: "Indica el resultado de diligenciamiento o los acuerdos y próximos pasos.",
    });
  }
  if (errores.length) throw new ErrorApi("DATOS_INVALIDOS", errores);
}

const CAMPOS_MEDICINA_COMUNES = [
  "motivoConsulta", "historiaEnfermedadActual",
  "frecuenciaCardiacaLpm", "frecuenciaRespiratoriaRpm", "temperaturaC", "pesoKg",
  "cabeza", "torax", "abdomen", "extremidades", "impresionClinica", "tratamiento",
  "laboratoriosExamenes", "referencia",
] as const;

const CAMPOS_MEDICINA_MENORES = [
  "nombreResponsableDeclarado", "esquemaVacunacion", "condicionesNacer", "antecedentesPatologicos",
  "examenFisicoGeneral", "tallaCm", "genitales",
] as const;

const CAMPOS_MEDICINA = {
  MEDICINA_NINEZ: CAMPOS_MEDICINA_MENORES,
  MEDICINA_ADOLESCENTE: [...CAMPOS_MEDICINA_MENORES, "antecedentesGinecologicos"],
  MEDICINA_MUJER: [
    "antecedentesImportancia", "antecedentesGinecologicos", "ginecologico",
    "presionSistolicaMmhg", "presionDiastolicaMmhg",
  ],
} as const;

export function validarDetalleMedicina(
  tipo: keyof typeof CAMPOS_MEDICINA,
  detalle: Readonly<Record<string, unknown>>,
  nacimiento: string | null,
) {
  const presente = (valor: unknown) =>
    typeof valor === "number" ? Number.isFinite(valor) : typeof valor === "string" && Boolean(valor.trim());
  const errores = [...CAMPOS_MEDICINA_COMUNES, ...CAMPOS_MEDICINA[tipo]]
    .filter(campo => !presente(detalle[campo]))
    .map(campo => ({ campo: `detalle.${campo}`, mensaje: "Completa este campo antes de confirmar." }));
  if (!presente(detalle.proximaCita) && !presente(detalle.proximaCitaIndicaciones)) {
    errores.push({ campo: "detalle.proximaCitaIndicaciones", mensaje: "Indica la próxima cita." });
  }
  if (!nacimiento) {
    errores.push({ campo: "fechaNacimientoAtencion", mensaje: "Completa la fecha de nacimiento para calcular la edad." });
  }
  if (errores.length) throw new ErrorApi("DATOS_INVALIDOS", errores);
}
