import { validarDetalleParaConfirmar } from "./validar-detalle-para-confirmar";

describe("Campos aprobados para confirmar", () => {
  it("exige el detalle jurídico sin imponer campos adicionales", () => {
    const detalle = {
      demandadoNombreDeclarado: "Registro sintético",
      diagnosticoJuridico: "Ensayo",
      planTratamiento: "Ensayo",
      referencia: "Ensayo",
      inicioProcesoDescripcion: "Ensayo",
      juzgado: "Ensayo",
      numeroJuicio: "Ensayo",
      juezOficial: "Ensayo",
      diligenciamiento: "Ensayo",
    };

    expect(() => validarDetalleParaConfirmar("LEGAL", detalle)).not.toThrow();
    expect(() => validarDetalleParaConfirmar("LEGAL", { ...detalle, diligenciamiento: "  " }))
      .toThrow(expect.objectContaining({
        codigo: "DATOS_INVALIDOS",
        errores: [expect.objectContaining({ campo: "detalle.diligenciamiento" })],
      }));
  });

  it("exige el diagnóstico, los riesgos y el plan de Trabajo Social", () => {
    const detalle = {
      historiaViolencia: "Ensayo",
      diagnosticoSocial: "Ensayo",
      riesgosIdentificados: "Ensayo",
      planEliminacionRiesgos: "Ensayo",
      objetivoGeneral: "Ensayo",
      actividades: "Ensayo",
      evaluacion: "Ensayo",
    };

    expect(() => validarDetalleParaConfirmar("SOCIAL", detalle)).not.toThrow();
    expect(() => validarDetalleParaConfirmar("SOCIAL", { ...detalle, evaluacion: null }))
      .toThrow(expect.objectContaining({
        codigo: "DATOS_INVALIDOS",
        errores: [expect.objectContaining({ campo: "detalle.evaluacion" })],
      }));
  });
});
