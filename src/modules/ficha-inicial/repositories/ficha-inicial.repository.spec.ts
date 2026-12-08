import { DataSource, Repository } from "typeorm";

import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { FichaInicialRepository } from "./ficha-inicial.repository";

describe("FichaInicialRepository", () => {
  it("devuelve el descarte sin consultar una fila eliminada por la migración 046", async () => {
    const ficha = { id: "8", tipo: "INICIAL", estado: "BORRADOR", version: 2, creadoPorUsuarioId: "1" };
    const repositorio = {
      findOne: jest.fn().mockResolvedValue(ficha),
      update: jest.fn().mockResolvedValue(undefined),
      findOneByOrFail: jest.fn(),
    };
    const manager = {
      query: jest.fn().mockResolvedValue([{ id: "1" }]),
      getRepository: jest.fn((entity) => entity === FichaInicialEntity
        ? repositorio
        : { findOne: jest.fn().mockResolvedValue({ activo: true }) }),
    };
    const dataSource = {
      transaction: jest.fn((operacion: (manager: unknown) => unknown) =>
        operacion(manager),
      ),
    };
    const servicio = new FichaInicialRepository(
      repositorio as unknown as Repository<FichaInicialEntity>,
      dataSource as unknown as DataSource,
    );

    const resultado = await servicio.descartar("8", 2, "descarte", "1");

    expect(resultado.estado).toBe("DESCARTADA");
    expect(repositorio.update).toHaveBeenCalledWith(
      { id: "8", tipo: "INICIAL" },
      expect.objectContaining({ estado: "DESCARTADA" }),
    );
    expect(repositorio.findOneByOrFail).not.toHaveBeenCalled();
  });
});
