import { BadRequestException } from "@nestjs/common";

import { ErrorApi, type ErrorCampo } from "../../../common/errors/error-api";
import {
  CAMPOS_EXAMEN_MENTAL,
  DefinicionTipoFormulario,
  esCodigoTipoFormulario,
  TipoCampoFormulario,
  TIPOS_FORMULARIO,
} from "./formulario-tipos";

/** Valida un valor según el tipo declarado en el contrato del formulario. */
function validarValor(
  campo: string,
  valor: unknown,
  tipo: TipoCampoFormulario,
) {
  if (valor === null) return;
  const nombreCampo = campo.split(".").at(-1) ?? campo;
  const numerosPositivos = new Set([
    "frecuenciaCardiacaLpm",
    "frecuenciaRespiratoriaRpm",
    "tallaCm",
    "pesoKg",
    "presionSistolicaMmhg",
    "presionDiastolicaMmhg",
  ]);
  const invalido = (() => {
    switch (tipo) {
      case "texto":
        return typeof valor !== "string";
      case "booleano":
        return typeof valor !== "boolean";
      case "entero":
        return (
          !Number.isInteger(valor) ||
          (valor as number) < 0 ||
          (nombreCampo === "ordenEntreHermanos" && valor === 0)
        );
      case "numero":
        return (
          typeof valor !== "number" ||
          !Number.isFinite(valor) ||
          (numerosPositivos.has(nombreCampo) && valor <= 0) ||
          (!numerosPositivos.has(nombreCampo) &&
            nombreCampo !== "temperaturaC" &&
            valor < 0) ||
          (nombreCampo === "horasSueno" && valor > 24)
        );
      case "id":
        return typeof valor !== "string" || !/^\d+$/.test(valor);
      case "fecha":
        return (
          typeof valor !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(valor) ||
          Number.isNaN(Date.parse(`${valor}T00:00:00Z`)) ||
          new Date(`${valor}T00:00:00Z`).toISOString().slice(0, 10) !== valor
        );
      case "instante":
        return typeof valor !== "string" || Number.isNaN(Date.parse(valor));
    }
  })();
  if (invalido)
    throw new ErrorApi("DATOS_INVALIDOS", [
      {
        campo,
        mensaje:
          tipo === "fecha"
            ? "Ingresa una fecha válida con el formato año-mes-día."
            : "Revisa el formato de este campo.",
      },
    ]);
}

/** Reúne todos los errores de un objeto antes de devolverlos al cliente. */
function validarObjeto(
  objeto: Record<string, unknown>,
  permitidos: Readonly<Record<string, TipoCampoFormulario>>,
  nombre: string,
) {
  const errores: ErrorCampo[] = [];
  for (const [campo, valor] of Object.entries(objeto)) {
    const tipo = permitidos[campo];
    if (!tipo) {
      errores.push({
        campo: `${nombre}.${campo}`,
        mensaje: "Este campo no está permitido en este formulario.",
      });
      continue;
    }
    try {
      validarValor(`${nombre}.${campo}`, valor, tipo);
    } catch (error) {
      if (!(error instanceof ErrorApi)) throw error;
      errores.push(...error.errores);
    }
  }
  if (errores.length) throw new ErrorApi("DATOS_INVALIDOS", errores);
}

/** Obtiene la definición aprobada o rechaza un tipo ajeno al contrato. */
export function definicionFormulario(tipo: string): DefinicionTipoFormulario {
  if (!esCodigoTipoFormulario(tipo))
    throw new BadRequestException({
      code: "INVALID_FORM_TYPE",
      message: "El tipo de formulario no es válido.",
      allowed: Object.keys(TIPOS_FORMULARIO),
    });
  return TIPOS_FORMULARIO[tipo];
}

/** Valida detalle y examen mental conforme a la definición del tipo. */
export function validarContenidoFormulario(
  tipo: string,
  detalle: Record<string, unknown> | undefined,
  examenMental: Record<string, unknown> | undefined,
) {
  const definicion = definicionFormulario(tipo);
  if (detalle) validarObjeto(detalle, definicion.campos, "detalle");
  if (examenMental) {
    if (!definicion.admiteExamenMental)
      throw new BadRequestException({
        code: "MENTAL_EXAM_NOT_ALLOWED",
        message: "El examen mental solo corresponde a Psicología.",
      });
    validarObjeto(examenMental, CAMPOS_EXAMEN_MENTAL, "examenMental");
  }
  return definicion;
}
