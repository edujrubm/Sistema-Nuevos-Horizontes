import { validarDetalleMedicina, validarDetalleParaConfirmar } from "./validar-detalle-para-confirmar";

describe("Campos aprobados para confirmar", () => {
  it("confirma Medicina Mujer sin responsable y conserva el control de niñez", () => {
    const detalle = {
      motivoConsulta: "Consulta sintética",
      historiaEnfermedadActual: "Sin novedades",
      frecuenciaCardiacaLpm: 76,
      frecuenciaRespiratoriaRpm: 16,
      temperaturaC: 36.7,
      pesoKg: 61,
      cabeza: "Sin hallazgos",
      torax: "Sin hallazgos",
      abdomen: "Sin hallazgos",
      extremidades: "Sin hallazgos",
      impresionClinica: "Simulación",
      tratamiento: "Simulación",
      laboratoriosExamenes: "Ninguno",
      referencia: "Ninguna",
      proximaCitaIndicaciones: "Seguimiento simulado",
      antecedentesImportancia: "Sin antecedentes referidos",
      antecedentesGinecologicos: "Sin antecedentes referidos",
      ginecologico: "No realizado",
      presionSistolicaMmhg: 116,
      presionDiastolicaMmhg: 74,
    };
    expect(() => validarDetalleMedicina("MEDICINA_MUJER", detalle, "1994-04-16")).not.toThrow();
    expect(() => validarDetalleMedicina("MEDICINA_NINEZ", {
      ...detalle,
      esquemaVacunacion: "Revisado",
      condicionesNacer: "Sin hallazgos referidos",
      antecedentesPatologicos: "Sin antecedentes referidos",
      examenFisicoGeneral: "Sin hallazgos",
      tallaCm: 115,
      genitales: "No evaluados",
    }, "2018-04-16")).toThrow(expect.objectContaining({
      codigo: "DATOS_INVALIDOS",
      errores: [expect.objectContaining({ campo: "detalle.nombreResponsableDeclarado" })],
    }));
  });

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
