import { EntityManager } from "typeorm";
import { AsignacionesRolRepository } from "./asignaciones-rol.repository";

describe("Revocación de asignaciones", () => {
  it("rechaza una asignación inexistente antes de escribir", async () => {
    const query = jest.fn();
    const manager = { getRepository: () => ({ findOne: jest.fn().mockResolvedValue(null) }), query };
    await expect(new AsignacionesRolRepository().revocar(manager as unknown as EntityManager, "1", "2", "Ensayo ficticio")).rejects.toMatchObject({ status: 404 });
    expect(query).not.toHaveBeenCalled();
  });

  it("audita la revocación y retira sesiones en la misma conexión", async () => {
    const builder = { update: jest.fn().mockReturnThis(), set: jest.fn().mockReturnThis(), where: jest.fn().mockReturnThis(), andWhere: jest.fn().mockReturnThis(), execute: jest.fn().mockResolvedValue({ affected: 1 }) };
    const repository = { findOne: jest.fn().mockResolvedValue({ id: "1", usuario_id: "3", revocado_en: null }), createQueryBuilder: () => builder };
    const manager = { getRepository: () => repository, query: jest.fn().mockResolvedValue([]), createQueryBuilder: () => builder };
    await expect(new AsignacionesRolRepository().revocar(manager as unknown as EntityManager, "1", "2", "Ensayo ficticio")).resolves.toEqual({ id: "1", usuarioId: "3" });
    expect(manager.query).toHaveBeenCalledWith(expect.stringContaining("new_horizons.actor_id"), ["2"]);
    expect(builder.where).toHaveBeenCalledWith("id_usuario = :usuarioId", { usuarioId: "3" });
    expect(builder.set).toHaveBeenCalledWith(expect.objectContaining({ refresh_token_hash: null }));
  });
});
