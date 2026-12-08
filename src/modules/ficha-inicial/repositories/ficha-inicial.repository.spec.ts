import { ConfigService } from "@nestjs/config";
import { DataSource, Repository } from "typeorm";

import { FichaInicialEntity } from "../entities/ficha-inicial.entity";
import { FichaInicialRepository } from "./ficha-inicial.repository";

describe("FichaInicialRepository", () => {
  it("devuelve el descarte sin consultar una fila eliminada por la migración 046", async () => {
    const ficha = { id: "8", tipo: "INICIAL", estado: "BORRADOR", version: 2 };
    const repositorio = {
      findOne: jest.fn().mockResolvedValue(ficha),
      save: jest.fn().mockResolvedValue(undefined),
      findOneByOrFail: jest.fn(),
    };
    const manager = {
      query: jest.fn().mockResolvedValue([{ id: "1" }]),
      getRepository: jest.fn().mockReturnValue(repositorio),
    };
    const dataSource = {
      transaction: jest.fn((operacion: (manager: unknown) => unknown) =>
        operacion(manager),
      ),
    };
    const config = { get: jest.fn().mockReturnValue("actor") };
    const servicio = new FichaInicialRepository(
      repositorio as unknown as Repository<FichaInicialEntity>,
      dataSource as unknown as DataSource,
      config as unknown as ConfigService,
    );

    const resultado = await servicio.descartar("8", 2, "descarte");

    expect(resultado.estado).toBe("DESCARTADA");
    expect(repositorio.save).toHaveBeenCalledWith(
      expect.objectContaining({ estado: "DESCARTADA" }),
    );
    expect(repositorio.findOneByOrFail).not.toHaveBeenCalled();
  });
});
