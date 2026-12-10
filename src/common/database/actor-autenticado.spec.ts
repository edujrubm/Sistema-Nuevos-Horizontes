import { EntityManager } from "typeorm";
import { establecerActorAutenticado } from "./actor-autenticado";

describe("actor autenticado de auditoría", () => {
  it("establece el usuario y motivo en la conexión transaccional", async () => {
    const manager = { query: jest.fn().mockResolvedValue([]) };
    await establecerActorAutenticado(manager as unknown as EntityManager, "9007199254740993", "Corrección");
    expect(manager.query).toHaveBeenNthCalledWith(1, expect.stringContaining("new_horizons.actor_id"), ["9007199254740993"]);
    expect(manager.query).toHaveBeenNthCalledWith(2, expect.stringContaining("new_horizons.motivo"), ["Corrección"]);
  });

  it.each(["", "0", "-1", "9223372036854775808"]) ("rechaza identidad inválida %s sin consultar", async (id) => {
    const manager = { query: jest.fn() };
    await expect(establecerActorAutenticado(manager as unknown as EntityManager, id, "motivo")).rejects.toThrow();
    expect(manager.query).not.toHaveBeenCalled();
  });
});
