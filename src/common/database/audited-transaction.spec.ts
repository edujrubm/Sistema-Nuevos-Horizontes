import { DataSource } from "typeorm";
import { auditedTransaction } from "./audited-transaction";

describe("Transacción con actor autenticado", () => {
  function preparar() {
    const runner = {
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
      isTransactionActive: true,
      manager: { query: jest.fn().mockResolvedValue([]) },
    };
    const data = { createQueryRunner: () => runner } as unknown as DataSource;
    return { runner, data };
  }

  it("fija el actor de sesión y confirma en la misma conexión", async () => {
    const { runner, data } = preparar();
    const operacion = jest.fn().mockResolvedValue({ id: "42" });
    await expect(auditedTransaction(data, "Cambio autorizado", operacion, "12")).resolves.toEqual({ id: "42" });
    expect(operacion).toHaveBeenCalledWith(runner.manager, "12");
    expect(runner.manager.query).toHaveBeenCalledWith(expect.stringContaining("actor_id"), ["12"]);
    expect(runner.commitTransaction).toHaveBeenCalledTimes(1);
    expect(runner.rollbackTransaction).not.toHaveBeenCalled();
    expect(runner.release).toHaveBeenCalledTimes(1);
  });

  it("rechaza un actor inválido antes de invocar la operación", async () => {
    const { runner, data } = preparar();
    const operacion = jest.fn();
    await expect(auditedTransaction(data, "Cambio autorizado", operacion, "-1")).rejects.toMatchObject({ status: 401 });
    expect(operacion).not.toHaveBeenCalled();
    expect(runner.commitTransaction).not.toHaveBeenCalled();
    expect(runner.rollbackTransaction).toHaveBeenCalledTimes(1);
  });

  it("revierte la escritura si falla el caso de uso", async () => {
    const { runner, data } = preparar();
    const error = new Error("Fallo controlado");
    await expect(auditedTransaction(data, "Cambio autorizado", async () => { throw error; }, "12")).rejects.toBe(error);
    expect(runner.commitTransaction).not.toHaveBeenCalled();
    expect(runner.rollbackTransaction).toHaveBeenCalledTimes(1);
    expect(runner.release).toHaveBeenCalledTimes(1);
  });
});
