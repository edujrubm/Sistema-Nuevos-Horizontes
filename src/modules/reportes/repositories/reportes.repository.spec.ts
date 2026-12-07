import { DataSource } from "typeorm";

import { ReportesRepository } from "./reportes.repository";

describe("ReportesRepository", () => {
  it("consulta el consolidado con parámetros de período", async () => {
    const data = { mujeresAtendidas: { total: 0 } };
    const dataSource = { query: jest.fn().mockResolvedValue([{ data }]) };
    const repository = new ReportesRepository(
      dataSource as unknown as DataSource,
    );

    await expect(
      repository.consultarAdministracion("2026-01-01", "2027-01-01"),
    ).resolves.toBe(data);
    expect(dataSource.query).toHaveBeenCalledWith(expect.any(String), [
      "2026-01-01",
      "2027-01-01",
    ]);
  });

  it("parametriza el inventario de campos JSONB", async () => {
    const dataSource = { query: jest.fn().mockResolvedValue([]) };
    const repository = new ReportesRepository(
      dataSource as unknown as DataSource,
    );
    const campos = [{ seccion: "salud", campo: "otraDiscapacidad" }];

    await repository.listarValoresOtros(campos);

    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining("jsonb_to_recordset($1::jsonb)"),
      [JSON.stringify(campos)],
    );
  });

  it("mantiene auditoría, actualización y conteo en una transacción", async () => {
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: "4" }])
        .mockResolvedValueOnce([{ total: "3" }]),
    };
    const dataSource = {
      transaction: jest.fn((callback) => callback(manager)),
    };
    const repository = new ReportesRepository(
      dataSource as unknown as DataSource,
    );

    await expect(
      repository.actualizarEtiqueta(
        "salud",
        "otraDiscapacidad",
        "termo",
        "Térmo",
        "7",
      ),
    ).resolves.toBe(3);
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(manager.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("UPDATE new_horizons.valor_otro_ficha_inicial"),
      ["salud", "otraDiscapacidad", "termo", "Térmo", "7"],
    );
  });
});

