import { ConflictException } from "@nestjs/common";
import { SeguridadService } from "./seguridad.service";
import { ParseBigIntIdPipe } from "../../common/pipes/parse-bigint-id.pipe";

jest.mock("@nestjs/jwt", () => ({ JwtService: class JwtService {} }));

describe("Reactivación compatible con 045", () => {
  const transaction = jest.fn();
  const servicio = new SeguridadService(
    {} as never, {} as never, {} as never, {} as never,
    { transaction } as never, {} as never, {} as never, {} as never,
  );

  beforeEach(() => jest.resetAllMocks());

  it.each([false, true])("traduce correo activo duplicado, error envuelto: %s", async (envuelto) => {
    const error = { code: "23505", constraint: "uq_usuario_correo_electronico" };
    transaction.mockRejectedValue(envuelto ? { driverError: error } : error);
    await expect(servicio.reactivarUsuario("9007199254740993", "1"))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it("conserva errores ajenos al conflicto de correo", async () => {
    const error = { code: "08006" };
    transaction.mockRejectedValue(error);
    await expect(servicio.reactivarUsuario("2", "1")).rejects.toBe(error);
  });

  it("conserva identificadores mayores que el entero seguro de JavaScript", () => {
    expect(new ParseBigIntIdPipe().transform("9007199254740993")).toBe("9007199254740993");
  });
});
