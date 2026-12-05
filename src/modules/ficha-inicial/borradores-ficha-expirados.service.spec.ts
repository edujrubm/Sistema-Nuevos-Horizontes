import { ConfigService } from "@nestjs/config";

import { BorradoresFichaExpiradosService } from "./borradores-ficha-expirados.service";
import { BorradoresFichaExpiradosRepository } from "./repositories/borradores-ficha-expirados.repository";

describe("BorradoresFichaExpiradosService", () => {
  it("delega el descarte de siete días al repositorio", async () => {
    const repository = {
      descartar: jest.fn().mockResolvedValue([{ id: "21" }]),
    } as unknown as BorradoresFichaExpiradosRepository;
    const config = {
      get: jest.fn((_: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const service = new BorradoresFichaExpiradosService(repository, config);

    await expect(service.descartarVencidos()).resolves.toBe(1);
    expect(repository.descartar).toHaveBeenCalledWith(
      "actor_pruebas_persona1",
      "Descarte automático: borrador de ficha inicial sin actividad durante 7 días",
    );
  });
});
