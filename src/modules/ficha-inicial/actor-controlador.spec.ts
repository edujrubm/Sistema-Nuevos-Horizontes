import { FichaInicialController } from "./ficha-inicial.controller";
import { FichaInicialService } from "./ficha-inicial.service";
import { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";

jest.mock("@nestjs/jwt", () => ({ JwtService: class JwtService {} }));
jest.mock("@nestjs/swagger", () => ({
  ApiBody: () => () => {},
  ApiBadRequestResponse: () => () => {}, ApiConflictResponse: () => () => {},
  ApiInternalServerErrorResponse: () => () => {}, ApiOperation: () => () => {},
  ApiParam: () => () => {}, ApiTags: () => () => {}, ApiProperty: () => () => {},
  ApiPropertyOptional: () => () => {},
}));

describe("Identidad autenticada en Ficha Inicial", () => {
  const service = { iniciar: jest.fn(), guardarPagina: jest.fn(), confirmar: jest.fn(), descartar: jest.fn() };
  const controller = new FichaInicialController(service as unknown as FichaInicialService);
  const request = { usuario: { id_usuario: "9007199254740993" } } as RequestAutenticado;

  beforeEach(() => jest.clearAllMocks());

  it("envía el actor de la sesión a cada escritura", () => {
    const entrada = {} as never;
    controller.iniciar(entrada, request);
    controller.pagina("1", "familia", entrada, request);
    controller.confirmar("1", entrada, request);
    controller.descartar("1", entrada, request);
    expect(service.iniciar).toHaveBeenCalledWith(entrada, "9007199254740993");
    expect(service.guardarPagina).toHaveBeenCalledWith("1", "familia", entrada, "9007199254740993");
    expect(service.confirmar).toHaveBeenCalledWith("1", entrada, "9007199254740993");
    expect(service.descartar).toHaveBeenCalledWith("1", entrada, "9007199254740993");
  });
});
