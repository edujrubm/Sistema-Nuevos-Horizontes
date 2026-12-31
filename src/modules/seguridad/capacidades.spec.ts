import { SeguridadService } from "./seguridad.service";
import { SeguridadController } from "./seguridad.controller";
import { RequestAutenticado } from "./guards/jwt-auth.guard";

jest.mock("@nestjs/jwt", () => ({ JwtService: class JwtService {} }));

jest.mock("@nestjs/swagger", () => ({
  ApiBody: () => () => {},
  ApiTags: () => () => {},
}));

describe("Capacidades de la sesión", () => {
  it("consulta la matriz parametrizada del rol principal", async () => {
    const query = jest.fn().mockResolvedValue([{ accion: "consultar", recurso: "reportes_institucionales" }]);
    const service = new SeguridadService({} as never, {} as never, {} as never, {} as never, { query } as never, {} as never, {} as never, {} as never);
    await expect(service.capacidadesDelRol("5")).resolves.toEqual({ capacidades: [{ accion: "consultar", recurso: "reportes_institucionales" }], alcance: "ROL_PRINCIPAL" });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("rp.id_rol=$1::bigint"), ["5", null]);
  });

  it("toma el rol de la identidad autenticada", () => {
    const capacidadesDelRol = jest.fn();
    const controller = new SeguridadController({ capacidadesDelRol } as unknown as SeguridadService, {} as never, {} as never, {} as never);
    controller.obtenerCapacidades({ usuario: { id_rol: "5", id_usuario: "38" } } as RequestAutenticado);
    expect(capacidadesDelRol).toHaveBeenCalledWith("5", "38");
  });

  it("conserva por separado los ámbitos de una capacidad concedida por roles vigentes", async () => {
    const fichas = { accion: "consultar", recurso: "fichas_area" };
    const perfil = { accion: "consultar", recurso: "perfil_compartido" };
    const query = jest.fn().mockResolvedValue([
      { ...fichas, area: "Guardería" },
      { ...fichas, area: "Medicina" },
      { ...perfil, area: null },
    ]);
    const service = new SeguridadService({} as never, {} as never, {} as never, {} as never, { query } as never, {} as never, {} as never, {} as never);
    await expect(service.capacidadesDelRol("5", "38")).resolves.toEqual({
      capacidades: [{ ...fichas, area: "Guardería" }, { ...fichas, area: "Medicina" }, perfil],
      alcance: "ASIGNACIONES_VIGENTES",
    });
    expect(query).toHaveBeenCalledWith(expect.stringContaining("area.id_area=rol.id_area"), ["5", "38"]);
  });
});
