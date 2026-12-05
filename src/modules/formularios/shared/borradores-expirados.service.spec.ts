import { ConfigService } from "@nestjs/config";
import { BorradoresExpiradosService } from "./borradores-expirados.service";
import { BorradoresExpiradosRepository } from "./borradores-expirados.repository";

describe("BorradoresExpiradosService", () => {
  it("descarta únicamente los formularios sin actividad por 24 horas", async () => {
    const repository = {
      descartar: jest.fn().mockResolvedValue([{ id: "14" }]),
    } as unknown as BorradoresExpiradosRepository;
    const config = {
      get: jest.fn((_: string, fallback: string) => fallback),
    } as unknown as ConfigService;
    const service = new BorradoresExpiradosService(repository, config);

    await expect(service.descartarVencidos()).resolves.toBe(1);
    expect(repository.descartar).toHaveBeenCalledWith(
      "actor_pruebas_persona1",
      "BORRADOR",
      "DESCARTADO",
      "Descarte automático: borrador sin actividad durante 24 horas",
    );
  });
});
