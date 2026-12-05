import { EntityManager } from "typeorm";

import { AmbitoLocalService } from "../../common/registros-area/ambito-local.service";
import { EvolucionRepository } from "./evolucion.repository";
import { EvolucionService } from "./evolucion.service";

describe("EvolucionService", () => {
  const manager = {} as EntityManager;
  const repository = {
    expedienteDeBeneficiaria: jest.fn(),
    areaPorNombre: jest.fn(),
    areaPorId: jest.fn(),
    ninoDelExpediente: jest.fn(),
    tipoAccionActivo: jest.fn(),
    profesionalExiste: jest.fn(),
    listar: jest.fn(),
    crear: jest.fn(),
    entrada: jest.fn(),
    actualizar: jest.fn(),
    revisiones: jest.fn(),
    tiposAccion: jest.fn(),
    transaction: jest.fn(
      (
        _motivo: string,
        trabajo: (m: EntityManager, actor: string) => unknown,
      ) => trabajo(manager, "7"),
    ),
  };
  const ambito = {
    area: jest.fn(() => "Legal"),
    comprobar: jest.fn(),
    coordinacion: jest.fn(),
  };
  const service = new EvolucionService(
    repository as unknown as EvolucionRepository,
    ambito as unknown as AmbitoLocalService,
  );

  beforeEach(() => jest.clearAllMocks());

  it("crea una entrada directa sin depender de un formulario", async () => {
    repository.expedienteDeBeneficiaria.mockResolvedValue({ id: "10" });
    repository.areaPorNombre.mockResolvedValue({ id: "1", nombre: "Legal" });
    repository.tipoAccionActivo.mockResolvedValue({ id: "20" });
    repository.profesionalExiste.mockResolvedValue(true);
    repository.crear.mockResolvedValue({ id: "30", version: 1 });

    await service.crearEntrada("100", {
      tipoAccionCodigo: "AREA_LEGAL",
      accion: "Orientación jurídica",
      contenido: "Contenido de prueba",
      fechaAtencion: "2026-12-03T10:00:00-06:00",
      profesionalId: "4",
    });

    expect(repository.crear).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        expedienteId: "10",
        areaId: "1",
        tipoAccionEvolutivaId: "20",
        ninoId: null,
        capturadoPor: "7",
      }),
    );
    expect(repository.crear.mock.calls[0][1]).not.toHaveProperty(
      "formularioId",
    );
  });

  it("valida que la hija o hijo pertenezca al expediente", async () => {
    repository.expedienteDeBeneficiaria.mockResolvedValue({ id: "10" });
    repository.areaPorNombre.mockResolvedValue({ id: "1", nombre: "Legal" });
    repository.tipoAccionActivo.mockResolvedValue({ id: "20" });
    repository.ninoDelExpediente.mockResolvedValue(null);

    await expect(
      service.crearEntrada("100", {
        tipoAccionCodigo: "AREA_LEGAL",
        hijoId: "99",
        accion: "Acompañamiento",
        contenido: "Contenido de prueba",
        fechaAtencion: "2026-12-03T10:00:00-06:00",
        profesionalId: "4",
      }),
    ).rejects.toMatchObject({ codigo: "REGISTRO_NO_ENCONTRADO" });
    expect(repository.crear).not.toHaveBeenCalled();
  });

  it("corrige contenido sin cambiar expediente, área, hija o autoría", async () => {
    const entrada = {
      id: "30",
      expedienteId: "10",
      areaId: "1",
      ninoId: "8",
      capturadoPor: "7",
      contenido: "Anterior",
      accion: "Acción",
      fechaAtencion: new Date("2026-12-03T16:00:00Z"),
      profesionalId: "4",
      planSeguimiento: null,
      resultado: null,
      version: 2,
    };
    repository.entrada.mockResolvedValue(entrada);
    repository.areaPorId.mockResolvedValue({ id: "1", nombre: "Legal" });
    repository.actualizar.mockImplementation(async (_manager, valor) => valor);

    await service.corregirEntrada("30", {
      version: 2,
      motivo: "Corrección de contenido",
      contenido: "Corregido",
    });

    expect(repository.actualizar).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        expedienteId: "10",
        areaId: "1",
        ninoId: "8",
        capturadoPor: "7",
        contenido: "Corregido",
        motivoCambio: "Corrección de contenido",
      }),
    );
  });
});
