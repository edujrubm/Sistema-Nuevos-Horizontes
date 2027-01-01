import "reflect-metadata";
jest.mock("../seguridad/guards/jwt-auth.guard", () => ({ JwtAuthGuard: class {} }));
import { AlbergueController } from "./albergue.controller";
import type { AlbergueService } from "./albergue.service";
import type { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";
import { REQUIERE_PERMISO_KEY } from "../seguridad/decorators/requiere-permiso.decorator";

describe("permisos de movimientos de Albergue", () => {
  it("entrega el actor autenticado al registrar la salida y al confirmar el retorno", async () => {
    const service = { registrarSalidaTemporal: jest.fn(), registrarRetorno: jest.fn() };
    const controller = new AlbergueController(service as unknown as AlbergueService);
    const request = { usuario: { id_usuario: "9007199254740993" } } as RequestAutenticado;
    const dto = { destino: "Destino sintético", usuarioAsignadoId: "42" };
    await controller.registrarSalidaTemporal("1", dto, request);
    await controller.registrarRetorno("1", request);
    expect(service.registrarSalidaTemporal).toHaveBeenCalledWith("1", dto, "9007199254740993");
    expect(service.registrarRetorno).toHaveBeenCalledWith("1", "9007199254740993");
  });
  it.each(["listarSalidasPendientes", "listarMovimientos"] as const)(
    "exige consulta de movimientos para %s",
    (metodo) => {
      expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, AlbergueController.prototype[metodo])).toEqual({
        permiso: "consultar",
        recurso: "movimientos_albergue",
      });
    },
  );

  it("exige gestión de movimientos para registrar una salida temporal", () => {
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, AlbergueController.prototype.registrarSalidaTemporal)).toEqual({
      permiso: "gestionar",
      recurso: "movimientos_albergue",
    });
  });

  it("admite gestión o registro de movimientos para confirmar el retorno", () => {
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, AlbergueController.prototype.registrarRetorno)).toEqual({
      permiso: "gestionar",
      permisoAlternativo: "registrar",
      recurso: "movimientos_albergue",
    });
  });

  it("conserva la autorización independiente del egreso", () => {
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, AlbergueController.prototype.registrarEgreso)).toEqual({
      permiso: "confirmar_egreso",
      recurso: "estancias_albergue",
    });
  });
});
