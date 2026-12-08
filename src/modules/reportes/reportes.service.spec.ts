import { ReportesService } from "./reportes.service";
import { ReportesRepository } from "./repositories/reportes.repository";

describe("ReportesService valores Otros de Ficha Inicial", () => {
  it("bloquea Seguimiento antes de consultar información pendiente de autorización", async () => {
    const repository = { listarPersonas: jest.fn() };
    const service = new ReportesService(repository as unknown as ReportesRepository);
    await expect(service.listarPersonas({ anio: "2026", tipo: "SEGUIMIENTO", limite: 25 })).rejects.toMatchObject({ status: 403 });
    expect(repository.listarPersonas).not.toHaveBeenCalled();
  });

  it("mantiene el listado MINGOB autorizado", async () => {
    const repository = { listarPersonas: jest.fn().mockResolvedValue([]) };
    const service = new ReportesService(repository as unknown as ReportesRepository);
    await expect(service.listarPersonas({ anio: "2026", tipo: "MINGOB", limite: 25 })).resolves.toMatchObject({ data: [] });
    expect(repository.listarPersonas).toHaveBeenCalledTimes(1);
  });
  it("consulta el consolidado con el período anual solicitado", async () => {
    const data = { mujeresAtendidas: { total: 4 } };
    const repository = {
      consultarAdministracion: jest.fn().mockResolvedValue(data),
    };
    const service = new ReportesService(
      repository as unknown as ReportesRepository,
    );

    await expect(
      service.consultarAdministracion({ anio: "2026" }),
    ).resolves.toEqual({
      periodo: {
        anio: 2026,
        mes: null,
        inicio: "2026-01-01",
        finExclusivo: "2027-01-01",
        zonaHoraria: "America/Guatemala",
      },
      data,
    });
    expect(repository.consultarAdministracion).toHaveBeenCalledWith(
      "2026-01-01",
      "2027-01-01",
    );
  });

  it("agrupa variantes históricas aunque todavía no tengan campo normalizado", async () => {
    const repository = {
      listarValoresOtros: jest.fn().mockResolvedValue([
        {
          seccion: "salud",
          campo: "otraDiscapacidad",
          valorNormalizado: "termo",
          etiquetaReporteria: null,
          vecesObservado: "2",
          variantes: ["Termo.", "  TÉRMO... "],
        },
      ]),
    };
    const service = new ReportesService(
      repository as unknown as ReportesRepository,
    );

    await expect(service.listarValoresOtros()).resolves.toEqual({
      data: [
        expect.objectContaining({
          seccion: "salud",
          campo: "otraDiscapacidad",
          valorNormalizado: "termo",
          vecesObservado: 2,
          variantes: ["Termo.", "  TÉRMO... "],
        }),
      ],
    });
    expect(repository.listarValoresOtros).toHaveBeenCalledWith(
      expect.arrayContaining([{ seccion: "salud", campo: "otraDiscapacidad" }]),
    );
  });

  it("guarda una sola etiqueta oficial fuera del JSON", async () => {
    const repository = {
      actualizarEtiqueta: jest.fn().mockResolvedValue(2),
    };
    const service = new ReportesService(
      repository as unknown as ReportesRepository,
    );

    await expect(
      service.actualizarEtiqueta(
        {
          seccion: "salud",
          campo: "otraDiscapacidad",
          valorNormalizado: "TERMO.",
          etiqueta: "Térmo",
        },
        "7",
      ),
    ).resolves.toMatchObject({ data: { fichasActualizadas: 2 } });
    expect(repository.actualizarEtiqueta).toHaveBeenCalledWith(
      "salud",
      "otraDiscapacidad",
      "termo",
      "Térmo",
      "7",
    );
  });

  it("rechaza un valor que queda vacío después de normalizarlo", async () => {
    const repository = { actualizarEtiqueta: jest.fn() };
    const service = new ReportesService(
      repository as unknown as ReportesRepository,
    );

    await expect(
      service.actualizarEtiqueta(
        {
          seccion: "salud",
          campo: "otraDiscapacidad",
          valorNormalizado: " ... ",
          etiqueta: "Etiqueta",
        },
        "7",
      ),
    ).rejects.toThrow(
      "El valor normalizado debe contener texto y no sólo espacios o puntos.",
    );
    expect(repository.actualizarEtiqueta).not.toHaveBeenCalled();
  });

  it("informa cuando el valor normalizado ya no existe", async () => {
    const repository = {
      actualizarEtiqueta: jest.fn().mockResolvedValue(null),
    };
    const service = new ReportesService(
      repository as unknown as ReportesRepository,
    );

    await expect(
      service.actualizarEtiqueta(
        {
          seccion: "salud",
          campo: "otraDiscapacidad",
          valorNormalizado: "Termo",
          etiqueta: "Etiqueta",
        },
        "7",
      ),
    ).rejects.toThrow("No se encontró el valor normalizado indicado.");
  });
});
