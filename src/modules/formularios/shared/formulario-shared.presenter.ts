import type { FormularioAreaRow } from "./contracts/formulario-area-row";
import { aCamelCase } from "./formulario-tipos";

function transformarClaves(
  objeto: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!objeto) return null;
  return Object.fromEntries(
    Object.entries(objeto).map(([clave, valor]) => [aCamelCase(clave), valor]),
  );
}

/** Presenta las columnas de detalle con el contrato camelCase de la API. */
export function presentarFormulario(formulario: FormularioAreaRow | null) {
  if (!formulario) return null;
  return {
    ...formulario,
    detalle: transformarClaves(formulario.detalle),
    examenMental: transformarClaves(formulario.examenMental),
  };
}
