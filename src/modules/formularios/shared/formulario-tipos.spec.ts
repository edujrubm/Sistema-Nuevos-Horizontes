import { ErrorApi } from "../../../common/errors/error-api";
import { validarCamposDetalleFormulario } from "./formulario-tipos";

describe("validarCamposDetalleFormulario", () => {
  it("rechaza los contadores de Psicología de mujeres sin columna vigente", () => {
    try {
      validarCamposDetalleFormulario("PSICOLOGIA_MUJER", {
        motivoConsulta: "Consulta sintética",
        hijosVivosReportados: 0,
        hijosFallecidosReportados: 1,
      });
      throw new Error("Se esperaba el rechazo de los campos sin persistencia.");
    } catch (error) {
      expect(error).toBeInstanceOf(ErrorApi);
      expect((error as ErrorApi).getStatus()).toBe(400);
      expect((error as ErrorApi).errores).toEqual([
        expect.objectContaining({ campo: "detalle.hijosVivosReportados" }),
        expect.objectContaining({ campo: "detalle.hijosFallecidosReportados" }),
      ]);
    }
  });

  it("mantiene los campos válidos y distingue campos no permitidos", () => {
    expect(() => validarCamposDetalleFormulario("PSICOLOGIA_MUJER", {
      motivoConsulta: "Consulta sintética",
    })).not.toThrow();

    expect(() => validarCamposDetalleFormulario("PSICOLOGIA_MUJER", {
      campoInventado: "dato sintético",
    })).toThrow(ErrorApi);
  });
});
