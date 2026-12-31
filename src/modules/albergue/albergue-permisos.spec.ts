import "reflect-metadata";
jest.mock("../seguridad/guards/jwt-auth.guard", () => ({ JwtAuthGuard: class {} }));
import { AlbergueController } from "./albergue.controller";
import { REQUIERE_PERMISO_KEY } from "../seguridad/decorators/requiere-permiso.decorator";

describe("permisos de lectura de movimientos de Albergue", () => {
  it.each(["listarSalidasPendientes", "listarMovimientos"] as const)(
    "exige consulta de movimientos para %s",
    (metodo) => {
      expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, AlbergueController.prototype[metodo])).toEqual({
        permiso: "consultar",
        recurso: "movimientos_albergue",
      });
    },
  );

  it("conserva la autorización independiente del egreso", () => {
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, AlbergueController.prototype.registrarEgreso)).toEqual({
      permiso: "confirmar_egreso",
      recurso: "estancias_albergue",
    });
  });
});
