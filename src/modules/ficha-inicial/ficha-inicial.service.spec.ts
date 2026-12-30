import { BadRequestException, ConflictException } from "@nestjs/common";
import { BeneficiariasService } from "../beneficiarias/beneficiarias.service";

import {
  SECCIONES_FICHA,
  SECCIONES_REQUERIDAS_FICHA,
} from "./ficha-inicial.constants";
import { FichaInicialService } from "./ficha-inicial.service";
import { FichaInicialRepository } from "./repositories/ficha-inicial.repository";

describe("FichaInicialService", () => {
  const repository = {
    guardarSeccion: jest.fn(),
    guardarPagina: jest.fn(),
    confirmar: jest.fn(),
    descartar: jest.fn(),
  };
  const beneficiarias = {
    crear: jest.fn(),
  };
  const service = new FichaInicialService(
    repository as unknown as FichaInicialRepository,
    beneficiarias as unknown as BeneficiariasService,
  );

  beforeEach(() => jest.clearAllMocks());

  it("rechaza semanas de gestación antes de persistir la sección", async () => {
    await expect(
      service.guardarSeccion("1", "salud", {
        contenido: { tiempoGestacionSemanas: 12 },
        versionFicha: 1,
        motivo: "Prueba sintética",
      }, "38"),
    ).rejects.toMatchObject({ codigo: "CAMPO_NO_PERMITIDO" });
    expect(repository.guardarSeccion).not.toHaveBeenCalled();
  });

  it("rechaza varias opciones de catálogo sin guardar ni elegir una por la usuaria", async () => {
    await expect(
      service.guardarSeccion("1", "motivo-consulta", {
        contenido: { seleccion: ["Orientación", "Consulta médica"] },
        versionFicha: 1,
        motivo: "Prueba sintética",
      }, "38"),
    ).rejects.toMatchObject({
      codigo: "DATOS_INVALIDOS",
      erroresPublicos: [
        { campo: "motivo-consulta.seleccion", mensaje: expect.any(String) },
      ],
    });
    expect(repository.guardarSeccion).not.toHaveBeenCalled();
  });

  it("inicia la ficha y la beneficiaria como una sola admisión", async () => {
    const entrada = {
      nombre: "Beneficiaria sintética",
      tipoDocumento: "SIN_DOCUMENTO",
      fechaNacimiento: "1990-01-01",
      paisOrigenId: "1",
      nacionalidadPaisId: "2",
      departamentoOrigenId: "1",
      municipioOrigenId: "1",
      fechaEntrevista: "2026-11-25",
      fichaInicial: { lugar: "Sede de prueba" },
    };
    beneficiarias.crear.mockResolvedValue({
      data: { fichaInicial: { id: "10", estado: "BORRADOR" } },
    });

    await expect(service.iniciar(entrada, "38")).resolves.toMatchObject({
      data: { fichaInicial: { id: "10", estado: "BORRADOR" } },
    });
    expect(beneficiarias.crear).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: "Beneficiaria sintética",
        paisOrigenId: "1",
        nacionalidadPaisId: "2",
        fichaInicial: expect.any(Object),
      }),
      "38",
    );
  });

  it("rechaza una sección ajena a las 19 institucionales", async () => {
    await expect(
      service.guardarSeccion("1", "seccion-inventada", {
        contenido: { valor: true },
        versionFicha: 1,
        motivo: "Prueba sintética",
      }, "38"),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.guardarSeccion).not.toHaveBeenCalled();
  });

  it("guarda juntas las secciones de una página visible", async () => {
    repository.guardarPagina.mockResolvedValue({
      estado: "ACTUALIZADA",
      ficha: { id: "1", estado: "BORRADOR", version: 4 },
    });
    await expect(
      service.guardarPagina("1", "datos-salud", {
        secciones: {
          "datos-generales": {
            estadoCivilDeclarado: "Soltera",
            etniaDeclarada: "Maya",
            ocupacionDeclarada: "Comerciante",
            nivelEscolaridadDeclarado: "Primaria completa",
          },
          salud: { enfermedadPermanente: false },
        },
        versionFicha: 3,
        motivo: "Guardar página de prueba",
      }, "38"),
    ).resolves.toMatchObject({
      data: {
        pagina: "datos-salud",
        seccionesGuardadas: ["datos-generales", "salud"],
      },
    });
  });

  it("permite completar progresivamente un borrador sin exigir todos los datos de reportería", async () => {
    repository.guardarPagina.mockResolvedValue({
      estado: "ACTUALIZADA",
      ficha: { id: "1", estado: "BORRADOR", version: 2 },
      hijos: [],
    });
    await expect(
      service.guardarPagina("1", "identificacion", {
        secciones: { identificacion: { idiomaAtencion: "Español" } },
        versionFicha: 1,
        motivo: "Intento incompleto de prueba",
      }, "38"),
    ).resolves.toMatchObject({ data: { estado: "BORRADOR", version: 2 } });
    expect(repository.guardarPagina).toHaveBeenCalled();
  });

  it("conserva únicamente el valor Otra original en el JSON", async () => {
    repository.guardarPagina.mockResolvedValue({
      estado: "ACTUALIZADA",
      ficha: { id: "1", estado: "BORRADOR", version: 4 },
      hijos: [],
    });

    await service.guardarPagina("1", "datos-salud", {
      secciones: {
        "datos-generales": {
          estadoCivilDeclarado: "Soltera",
          etniaDeclarada: "Otra",
          otraEtnia: "  Térmo... ",
          ocupacionDeclarada: "Comerciante",
          nivelEscolaridadDeclarado: "Primaria completa",
        },
        salud: { otraDiscapacidad: "FÍSICA." },
      },
      versionFicha: 3,
      motivo: "Guardar valores normalizados",
    }, "38");

    expect(repository.guardarPagina).toHaveBeenCalledWith(
      "1",
      "datos-salud",
      {
        "datos-generales": {
          estadoCivilDeclarado: "Soltera",
          etniaDeclarada: "Otra",
          otraEtnia: "  Térmo... ",
          ocupacionDeclarada: "Comerciante",
          nivelEscolaridadDeclarado: "Primaria completa",
        },
        salud: {
          otraDiscapacidad: "FÍSICA.",
        },
      },
      [],
      3,
      "Guardar valores normalizados",
      "38",
    );
  });

  it("rechaza una opción Otra formada solo por puntuación", async () => {
    await expect(
      service.guardarPagina("1", "violencia", {
        secciones: {
          "motivo-consulta": { seleccion: ["Violencia contra la mujer"] },
          "tipos-violencia": { seleccion: ["Otra"], otra: " ... " },
          "objetos-agresion": { seleccion: ["Manos"] },
        },
        versionFicha: 1,
        motivo: "Probar validación de Otra",
      }, "38"),
    ).rejects.toMatchObject({ codigo: "DATOS_INVALIDOS" });
    expect(repository.guardarPagina).not.toHaveBeenCalled();
  });

  it("crea hijos dentro del guardado transaccional de la página Familia", async () => {
    repository.guardarPagina.mockResolvedValue({
      estado: "ACTUALIZADA",
      ficha: { id: "1", estado: "BORRADOR", version: 5 },
      hijos: [{ id: "20", nombre: "Hija sintética", version: 1 }],
    });
    const entrada = {
      secciones: {
        agresores: { relacionParentesco: "Ex conviviente" },
      },
      hijos: [
        {
          nombre: "Hija sintética",
          fechaNacimiento: "2018-01-01",
          genero: "F",
        },
      ],
      versionFicha: 4,
      motivo: "Guardar familia de prueba",
    };

    await expect(
      service.guardarPagina("1", "familia", entrada, "38"),
    ).resolves.toMatchObject({
      data: { hijos: [{ id: "20", version: 1 }] },
    });
    expect(repository.guardarPagina).toHaveBeenCalledWith(
      "1",
      "familia",
      entrada.secciones,
      entrada.hijos,
      4,
      "Guardar familia de prueba",
      "38",
    );
  });

  it("no permite crear hijos desde otra página", async () => {
    await expect(
      service.guardarPagina("1", "residencia", {
        secciones: { residencia: { urbano: true } },
        hijos: [{ nombre: "Hija sintética" }],
        versionFicha: 1,
        motivo: "Prueba controlada",
      }, "38"),
    ).rejects.toMatchObject({ codigo: "CAMPO_NO_PERMITIDO" });
  });

  it("rechaza secciones que no pertenecen a la página", async () => {
    await expect(
      service.guardarPagina("1", "residencia", {
        secciones: { salud: { valor: true } },
        versionFicha: 1,
        motivo: "Prueba de validación",
      }, "38"),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: "INVALID_PAGE_SECTIONS" }),
    });
  });

  it("informa exactamente las secciones faltantes al confirmar", async () => {
    repository.confirmar.mockResolvedValue({
      estado: "INCOMPLETA",
      faltantes: ["salud", "seguimiento"],
    });
    await expect(
      service.confirmar("1", { version: 2, motivo: "Validar completitud" }, "38"),
    ).rejects.toMatchObject({
      codigo: "SOLICITUD_INCOMPLETA",
      erroresPublicos: [
        {
          campo: "salud",
          mensaje: "Completa y guarda la sección: salud.",
        },
        {
          campo: "seguimiento",
          mensaje: "Completa y guarda la sección: seguimiento.",
        },
      ],
    });
    expect(repository.confirmar).toHaveBeenCalledWith(
      "1",
      2,
      "Validar completitud",
      SECCIONES_REQUERIDAS_FICHA,
      "38",
    );
    expect(SECCIONES_REQUERIDAS_FICHA).not.toContain("episodio-reciente");
    expect(SECCIONES_REQUERIDAS_FICHA).not.toContain("evaluacion");
    expect(SECCIONES_FICHA).toContain("episodio-reciente");
  });

  it("impide editar una ficha confirmada", async () => {
    repository.guardarSeccion.mockResolvedValue({ estado: "CONFIRMADA" });
    await expect(
      service.guardarSeccion("1", "salud", {
        contenido: { nota: "Sintético" },
        versionFicha: 3,
        motivo: "Intento controlado",
      }, "38"),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("envía el borrador, la versión y el motivo al descarte auditado", async () => {
    repository.descartar.mockResolvedValue({
      estado: "DESCARTADA",
      ficha: { id: "1", estado: "DESCARTADA", version: 5 },
    });

    await expect(
      service.descartar("1", {
        version: 4,
        motivo: "  Registro duplicado de prueba  ",
      }, "38"),
    ).resolves.toMatchObject({ data: { estado: "DESCARTADA" } });
    expect(repository.descartar).toHaveBeenCalledWith(
      "1",
      4,
      "Registro duplicado de prueba",
      "38",
    );
  });

  it("permite descartar sin solicitar un motivo a la creadora", async () => {
    repository.descartar.mockResolvedValue({
      estado: "DESCARTADA",
      ficha: { id: "1" },
    });
    await service.descartar("1", { version: 4 }, "38");
    expect(repository.descartar).toHaveBeenCalledWith(
      "1",
      4,
      "Descarte manual de borrador por su creadora",
      "38",
    );
  });
});
