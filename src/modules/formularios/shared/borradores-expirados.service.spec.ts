import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { BorradoresExpiradosService } from "./borradores-expirados.service";

describe("BorradoresExpiradosService", () => {
  it("descarta únicamente los formularios sin actividad por siete días", async () => {
    const manager = {
      query: jest
        .fn()
        .mockResolvedValueOnce([{ id: "2" }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: "14" }]),
    };
    const dataSource = {
      transaction: jest.fn((callback) => callback(manager)),
    } as unknown as DataSource;
    const config = {
      get: jest.fn((_: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const service = new BorradoresExpiradosService(dataSource, config);

    await expect(service.descartarVencidos()).resolves.toBe(1);
    expect(manager.query).toHaveBeenLastCalledWith(
      expect.stringContaining(
        "actualizado_en <= clock_timestamp() - INTERVAL '7 days'",
      ),
      [
        "DESCARTADO",
        "Descarte automático: borrador sin actividad durante 7 días",
        "BORRADOR",
      ],
    );
  });

  it("propaga los errores de persistencia en lugar de devolver un éxito vacío", async () => {
    const fallo = new Error("fallo de persistencia");
    const dataSource = {
      transaction: jest.fn().mockRejectedValue(fallo),
    } as unknown as DataSource;
    const config = {
      get: jest.fn((_: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const service = new BorradoresExpiradosService(dataSource, config);

    await expect(service.descartarVencidos()).rejects.toBe(fallo);
  });
});
