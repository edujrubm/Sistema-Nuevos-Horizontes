import { ConflictException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { AsignacionesService } from "./asignaciones.service";

describe("AsignacionesService", () => {
  const entrada = { usuarioId: "1", rolId: "2", areaId: null, motivo: "Prueba", vigenteHasta: null };

  it("traduce el conflicto de asignación abierta a 409", async () => {
    const db = { transaction: jest.fn().mockRejectedValue({ driverError: { code: "23505", constraint: "uq_usuario_rol_ambito_activo" } }) };
    await expect(new AsignacionesService(db as unknown as DataSource).asignar(entrada, "3"))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it("no oculta errores de otras restricciones", async () => {
    const error = { code: "23505", constraint: "otra_restriccion" };
    const db = { transaction: jest.fn().mockRejectedValue(error) };
    await expect(new AsignacionesService(db as unknown as DataSource).asignar(entrada, "3"))
      .rejects.toBe(error);
  });
});
