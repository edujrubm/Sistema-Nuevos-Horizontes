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
  const service = { iniciar: jest.fn(), guardarPagina: jest.fn(), confirmar: jest.fn(), descartar: jest.fn(), listar: jest.fn(), consultar: jest.fn() };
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

  it("habilita la consulta de confirmadas propias en el contexto de Secretaría", () => {
    const filtro = { estado: "CONFIRMADA" as const, limite: 25 };
    const secretaria = { usuario: { id_usuario: "38", tipo_rol: "secretaria" } } as RequestAutenticado;
    controller.listar(filtro, secretaria);
    controller.consultar("1", secretaria);
    controller.listar(filtro, request);
    controller.consultar("1", request);
    expect(service.listar.mock.calls).toEqual([[filtro, "38", true], [filtro, "9007199254740993", false]]);
    expect(service.consultar.mock.calls).toEqual([["1", "38", true], ["1", "9007199254740993", false]]);
  });
});
