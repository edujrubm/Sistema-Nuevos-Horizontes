import { ConfigService } from "@nestjs/config";
import { DataSource, EntityManager } from "typeorm";

import { FormularioSharedRepository } from "./formulario-shared.repository";
import { FormularioAdapterRegistry } from "./formulario-adapter.registry";
import { insertarDetalleFormulario } from "./formulario-shared-persistencia.queries";

describe("FormularioSharedRepository", () => {
  const registro = new FormularioAdapterRegistry();
  const config = {
    get: jest.fn((_: string, fallback: string) => fallback),
  } as unknown as ConfigService;

  it("omite los formularios descartados del listado operativo", async () => {
    const query = jest.fn().mockResolvedValue([]);
    const repository = new FormularioSharedRepository(
      { query } as unknown as DataSource,
      config,
      registro,
    );

    await repository.listar("7", { limite: 25 });

    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("f.estado_codigo <> $2"),
      ["7", "DESCARTADO", 26],
    );
  });

  it("cambia a DESCARTADO dentro de la transacción auditada", async () => {
    const catalogoEstados = {
      exists: jest.fn().mockResolvedValue(true),
    };
    const formularios = {
      findOne: jest.fn().mockResolvedValue({
        id: "15",
        estadoCodigo: "BORRADOR",
        version: 2,
      }),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ usuarioId: "4", empleadoId: "3" }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            id: "15",
            estado: "DESCARTADO",
            tipo: "PSICOLOGIA_MUJER",
            detalle: {},
            examenMental: null,
          },
        ]),
      getRepository: jest
        .fn()
        .mockReturnValueOnce(catalogoEstados)
        .mockReturnValueOnce(formularios),
    } as unknown as EntityManager;
    const dataSource = {
      transaction: jest.fn(
        (callback: (entityManager: EntityManager) => unknown) =>
          callback(manager),
      ),
    } as unknown as DataSource;
    const repository = new FormularioSharedRepository(
      dataSource,
      config,
      registro,
    );

    const resultado = await repository.descartar(
      "15",
      2,
      "Ficha iniciada por equivocación",
    );

    expect(resultado).toMatchObject({
      estado: "DESCARTADO",
      formulario: { id: "15", estado: "DESCARTADO" },
    });
    expect(formularios.update).toHaveBeenCalledWith(
      { id: "15" },
      {
        estadoCodigo: "DESCARTADO",
        motivoCambio: "Ficha iniciada por equivocación",
      },
    );
  });
});

describe("persistencia de detalle normalizado", () => {
  it("no duplica el tipo de formulario en la tabla de detalle", async () => {
    const manager = {
      query: jest.fn().mockResolvedValue([]),
    } as unknown as EntityManager;

    await insertarDetalleFormulario(manager, "15", "SOCIAL", {
      numeroFicha: "SOC-15",
    });

    expect(manager.query).toHaveBeenCalledWith(
      expect.stringContaining("(formulario_id,numero_ficha)"),
      ["15", "SOC-15"],
    );
    expect(manager.query).not.toHaveBeenCalledWith(
      expect.stringContaining("formulario_id,tipo"),
      expect.anything(),
    );
  });
});
