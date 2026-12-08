import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { DataSource } from "typeorm";
import { AmbitoGuard } from "./ambito.guard";

describe("AmbitoGuard", () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const db = { query: jest.fn() };
  const usuario = { id_usuario: "38", id_empleado: "12", id_area: "3" };
  let guard: AmbitoGuard;

  const contexto = (areaUsuario = usuario, expedienteId = "42") =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ usuario: areaUsuario, params: { expedienteId } }),
      }),
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.resetAllMocks();
    reflector.getAllAndOverride.mockReturnValue({ areaId: 3, expedienteParam: "expedienteId" });
    guard = new AmbitoGuard(reflector as unknown as Reflector, db as unknown as DataSource);
  });

  it("rechaza cuando no hay una asignación vigente", async () => {
    db.query.mockResolvedValue([{ autorizado: false }]);
    await expect(guard.canActivate(contexto())).rejects.toThrow(ForbiddenException);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("ae.fecha_fin > CURRENT_TIMESTAMP"),
      ["12", "42", 3],
    );
    expect(db.query.mock.calls[0][0]).toContain("ae.fecha_inicio <= CURRENT_TIMESTAMP");
  });

  it("permite una asignación vigente para el área y expediente", async () => {
    db.query.mockResolvedValue([{ autorizado: true }]);
    await expect(guard.canActivate(contexto())).resolves.toBe(true);
    expect(db.query).toHaveBeenCalledWith(expect.any(String), ["12", "42", 3]);
  });

  it("rechaza un área distinta sin consultar asignaciones", async () => {
    db.query.mockResolvedValue([{ autorizado: false }]);
    await expect(guard.canActivate(contexto({ ...usuario, id_area: "4" }))).rejects.toThrow(ForbiddenException);
    expect(db.query).toHaveBeenCalledTimes(1);
  });
  it("rechaza un expediente fuera del rango bigint sin consultar", async () => {
    await expect(guard.canActivate(contexto(usuario, "9223372036854775808"))).rejects.toThrow(ForbiddenException);
    expect(db.query).not.toHaveBeenCalled();
  });
  it("acepta otra área únicamente con rol adicional y expediente vigentes", async () => {
    db.query.mockResolvedValueOnce([{ autorizado: true }]).mockResolvedValueOnce([{ autorizado: true }]);
    await expect(guard.canActivate(contexto({ ...usuario, id_area: "4" }))).resolves.toBe(true);
    expect(db.query).toHaveBeenNthCalledWith(1, expect.stringContaining("a.vigente_hasta>CURRENT_TIMESTAMP"), ["38", 3]);
    expect(db.query).toHaveBeenNthCalledWith(2, expect.stringContaining("asignacion_expediente"), ["12", "42", 3]);
  });
});
