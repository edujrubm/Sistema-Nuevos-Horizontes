import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { BeneficiariaAmbitoGuard } from "./beneficiaria-ambito.guard";

describe("Acceso al expediente de beneficiaria", () => {
  const db = { query: jest.fn() };
  const guard = new BeneficiariaAmbitoGuard(db as unknown as DataSource);
  const usuario = { id_rol: "5", id_empleado: "12", id_area: "3", tipo_rol: "directora" };
  const contexto = (id: string, actor = usuario) => ({ switchToHttp: () => ({ getRequest: () => ({ usuario: actor, params: { id } }) }) }) as unknown as ExecutionContext;
  beforeEach(() => jest.resetAllMocks());

  it("no concede acceso por el nombre del rol si no hay permiso ni asignación", async () => {
    db.query.mockResolvedValueOnce([{ autorizado: false }]).mockResolvedValueOnce([{ autorizado: false }]);
    await expect(guard.canActivate(contexto("42"))).rejects.toThrow(ForbiddenException);
    expect(db.query).toHaveBeenNthCalledWith(2, expect.stringContaining("ae.fecha_fin > CURRENT_TIMESTAMP"), ["42", "12", "3"]);
  });
  it("permite la capacidad de consultar expediente completo", async () => {
    db.query.mockResolvedValueOnce([{ autorizado: true }]);
    await expect(guard.canActivate(contexto("42"))).resolves.toBe(true);
    expect(db.query).toHaveBeenCalledWith(expect.any(String), ["5", "consultar", "expediente_completo"]);
  });
  it("permite la asignación vigente solo tras verificar la capacidad completa", async () => {
    db.query.mockResolvedValueOnce([{ autorizado: false }]).mockResolvedValueOnce([{ autorizado: true }]);
    await expect(guard.canActivate(contexto("42"))).resolves.toBe(true);
  });
  it("rechaza identificadores inválidos antes de consultar", async () => {
    await expect(guard.canActivate(contexto("0"))).rejects.toThrow(ForbiddenException);
    expect(db.query).not.toHaveBeenCalled();
  });
  it("rechaza identificadores fuera del rango PostgreSQL antes de consultar", async () => {
    await expect(guard.canActivate(contexto("9223372036854775808"))).rejects.toThrow(ForbiddenException);
    expect(db.query).not.toHaveBeenCalled();
  });
});
