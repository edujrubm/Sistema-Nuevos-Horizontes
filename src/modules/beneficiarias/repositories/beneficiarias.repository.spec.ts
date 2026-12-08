import { ConfigService } from "@nestjs/config";
import { DataSource, EntityManager, Repository } from "typeorm";
import { BeneficiariaEntity } from "../entities/beneficiaria.entity";
import { CategoriaResidencialEntity } from "../entities/categoria-residencial.entity";
import { BeneficiariasRepository } from "./beneficiarias.repository";

describe("BeneficiariasRepository: residencia consolidada", () => {
  it("conserva y reactiva categorías en el manager de la actualización", async () => {
    const beneficiaria = { id: "7", version: 1, residenciaId: "9" };
    const perfiles = {
      findOne: jest.fn().mockResolvedValue(beneficiaria),
      findOneByOrFail: jest.fn().mockResolvedValue(beneficiaria),
      save: jest.fn().mockResolvedValue(beneficiaria),
    };
    const categorias = {
      find: jest.fn().mockResolvedValue([
        { id: "10", codigo: "COLONIA", detalle: "Anterior", activo: false },
        { id: "11", codigo: "ZONA", detalle: "Zona histórica", activo: true },
      ]),
      save: jest.fn().mockResolvedValue(undefined),
      create: jest.fn((valor) => valor),
    };
    const documentos = { find: jest.fn().mockResolvedValue([]) };
    const manager = {
      query: jest.fn().mockResolvedValue([{ id: "1" }]),
      getRepository: jest.fn((tipo) =>
        tipo === BeneficiariaEntity
          ? perfiles
          : tipo === CategoriaResidencialEntity
            ? categorias
            : documentos,
      ),
    };
    const data = {
      transaction: jest.fn((operacion: (manager: EntityManager) => unknown) =>
        operacion(manager as unknown as EntityManager),
      ),
    };
    const servicio = new BeneficiariasRepository(
      perfiles as unknown as Repository<BeneficiariaEntity>,
      data as unknown as DataSource,
      { get: () => "actor" } as unknown as ConfigService,
    );

    await servicio.actualizar("7", {
      version: 1,
      motivo: "Corrección sintética",
      residencia: {
        direccionActual: "Dirección sintética",
        areaResidencial: { colonia: "Nueva" },
      },
    });

    expect(categorias.find).toHaveBeenCalledWith({
      where: { residenciaId: "9" },
    });
    expect(categorias.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: "10", detalle: "Nueva", activo: true }),
    );
    expect(categorias.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "11",
        detalle: "Zona histórica",
        activo: false,
      }),
    );
    expect(categorias.create).not.toHaveBeenCalled();
    const sentencias = manager.query.mock.calls.map(([sql]) => sql).join("\n");
    expect(sentencias).not.toContain("area_residencial_id");
    expect(sentencias).not.toMatch(/DELETE/i);
  });
});
