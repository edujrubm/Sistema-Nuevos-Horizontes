import { BeneficiariasController } from "./beneficiarias.controller";
import { BeneficiariasService } from "./beneficiarias.service";
import { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";
import { REQUIERE_PERMISO_KEY } from "../seguridad/decorators/requiere-permiso.decorator";

jest.mock("@nestjs/jwt", () => ({ JwtService: class JwtService {} }));
jest.mock("@nestjs/swagger", () => ({
  ApiOperation: () => () => {}, ApiTags: () => () => {},
  ApiProperty: () => () => {}, ApiPropertyOptional: () => () => {},
  OmitType: (tipo: unknown) => tipo, PartialType: (tipo: unknown) => tipo,
}));

describe("Identidad autenticada en Beneficiarias", () => {
  it("distingue inactivación y restauración de la consulta ordinaria", () => {
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, BeneficiariasController.prototype.inactivar)).toEqual({ permiso: "inactivar", recurso: "expedientes" });
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, BeneficiariasController.prototype.reactivar)).toEqual({ permiso: "restaurar", recurso: "expedientes" });
    expect(Reflect.getMetadata(REQUIERE_PERMISO_KEY, BeneficiariasController.prototype.consultar)).toEqual({ permiso: "consultar", recurso: "perfil_compartido" });
  });
  it("entrega al servicio el actor de la sesión en cada escritura", () => {
    const service = { actualizar: jest.fn(), cambiarEstado: jest.fn() };
    const controller = new BeneficiariasController(service as unknown as BeneficiariasService);
    const request = { usuario: { id_usuario: "9007199254740993" } } as RequestAutenticado;
    const entrada = {} as never;

    controller.actualizar("1", entrada, request);
    controller.inactivar("1", entrada, request);
    controller.reactivar("1", entrada, request);

    expect(service.actualizar).toHaveBeenCalledWith("1", entrada, "9007199254740993");
    expect(service.cambiarEstado).toHaveBeenNthCalledWith(1, "1", false, entrada, "9007199254740993");
    expect(service.cambiarEstado).toHaveBeenNthCalledWith(2, "1", true, entrada, "9007199254740993");
  });
});
