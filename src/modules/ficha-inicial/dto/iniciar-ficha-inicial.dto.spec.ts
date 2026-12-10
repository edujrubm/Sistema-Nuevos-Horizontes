import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { IniciarFichaInicialDto } from "./iniciar-ficha-inicial.dto";

describe("Datos de entrada de Ficha Inicial", () => {
  const alta = {
    nombre: "Persona sintética de admisión",
    tipoDocumento: "SIN_DOCUMENTO",
    fechaNacimiento: "1990-02-15",
    fechaEntrevista: "2026-10-08",
    nacionalidadPaisId: "1",
    paisOrigenId: "1",
    departamentoOrigenId: "22",
    municipioOrigenId: "113",
  };
  const validar = (datos: Record<string, unknown>) =>
    validateSync(plainToInstance(IniciarFichaInicialDto, datos));

  it("acepta fechas de calendario e identificadores de catálogo como cadenas", () => {
    expect(validar(alta)).toHaveLength(0);
  });

  it("rechaza fechas día-mes-año y cadenas con hora", () => {
    const errores = validar({
      ...alta,
      fechaNacimiento: "15-02-1990",
      fechaEntrevista: "2026-10-08T12:00:00Z",
    });
    expect(errores.map(({ property }) => property)).toEqual([
      "fechaNacimiento",
      "fechaEntrevista",
    ]);
  });

  it("rechaza identificadores que PostgreSQL no puede convertir a bigint", () => {
    const errores = validar({
      ...alta,
      paisCuiId: "9223372036854775808",
      municipioOrigenId: "9223372036854775808",
    });
    expect(errores.map(({ property }) => property)).toEqual([
      "paisCuiId",
      "municipioOrigenId",
    ]);
  });
});
