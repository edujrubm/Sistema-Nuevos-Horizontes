import { EntityManager } from "typeorm";
import { DocumentosIdentificacionRepository } from "./documentos-identificacion.repository";

describe("DocumentosIdentificacionRepository", () => {
  const servicio = new DocumentosIdentificacionRepository();

  it("conserva el documento y su versión cuando ya está registrado", async () => {
    const documento = { id: "12", numero: "1234567890123", version: 3 };
    const repository = {
      findOne: jest.fn().mockResolvedValue(documento),
      save: jest.fn(),
    };
    const manager = { getRepository: jest.fn().mockReturnValue(repository) };
    const resultado = await servicio.registrar(
      manager as unknown as EntityManager,
      {
        beneficiariaId: "7",
        tipoDocumento: "DPI_CUI",
        numero: " 1234567890123 ",
      },
    );
    expect(resultado).toBe(documento);
    expect(repository.save).not.toHaveBeenCalled();
    expect(repository.findOne).toHaveBeenCalledWith({
      where: {
        beneficiariaId: "7",
        tipoDocumento: "DPI_CUI",
      },
    });
  });

  it("usa el manager de la transacción para registrar documentos alternativos", async () => {
    const repository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((valor) => valor),
      save: jest.fn(async (valor) => valor),
    };
    const manager = { getRepository: jest.fn().mockReturnValue(repository) };
    await servicio.registrar(manager as unknown as EntityManager, {
      beneficiariaId: "7",
      tipoDocumento: "PASAPORTE",
      numero: " A123 ",
      paisEmisorId: "2",
    });
    expect(repository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        beneficiariaId: "7",
        tipoDocumento: "PASAPORTE",
        numero: "A123",
        paisEmisorId: "2",
        otroTipoDocumento: null,
      }),
    );
  });

  it("no consulta documentos cuando la página está vacía", async () => {
    const manager = { getRepository: jest.fn() };
    expect(
      await servicio.listar(manager as unknown as EntityManager, []),
    ).toEqual([]);
    expect(manager.getRepository).not.toHaveBeenCalled();
  });

  it("rechaza agregar otro DPI sin modificar el documento registrado", async () => {
    const repository = {
      findOne: jest.fn().mockResolvedValue({ numero: "1234567890123" }),
      save: jest.fn(),
    };
    const manager = { getRepository: jest.fn().mockReturnValue(repository) };
    await expect(
      servicio.registrar(manager as unknown as EntityManager, {
        beneficiariaId: "7",
        tipoDocumento: "DPI_CUI",
        numero: "9999999999999",
      }),
    ).rejects.toMatchObject({ codigo: "REGISTRO_DUPLICADO" });
    expect(repository.save).not.toHaveBeenCalled();
  });
});
