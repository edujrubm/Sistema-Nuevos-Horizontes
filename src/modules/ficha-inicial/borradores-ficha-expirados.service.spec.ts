import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { BorradoresFichaExpiradosService } from "./borradores-ficha-expirados.service";

describe("BorradoresFichaExpiradosService", () => {
  it("propaga los errores de persistencia en lugar de devolver un éxito vacío", async () => {
    const fallo = new Error("fallo de persistencia");
    const dataSource = {
      transaction: jest.fn().mockRejectedValue(fallo),
    } as unknown as DataSource;
    const config = {
      get: jest.fn((_: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const service = new BorradoresFichaExpiradosService(dataSource, config);

    await expect(service.descartarVencidos()).rejects.toBe(fallo);
  });
});
