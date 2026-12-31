jest.mock("../seguridad/guards/jwt-auth.guard", () => ({ JwtAuthGuard: class {} }));

import { ReportesController } from "./reportes.controller";
import { ReportesService } from "./reportes.service";
import type { RequestAutenticado } from "../seguridad/guards/jwt-auth.guard";

describe("ReportesController: acceso a listados nominales", () => {
  const filtro = { anio: "2026", tipo: "MINGOB" as const, limite: 25 };
  const directora = { usuario: { tipo_rol: "directora" } } as RequestAutenticado;
  const administrador = { usuario: { tipo_rol: "administrador_general" } } as RequestAutenticado;
  const servicio = {
    listarPersonas: jest.fn(),
    exportarPersonas: jest.fn(),
  };
  const controlador = new ReportesController(servicio as unknown as ReportesService);

  beforeEach(() => jest.clearAllMocks());

  it("impide consulta, exportacion e impresion nominal a Direccion", async () => {
    expect(() => controlador.listarPersonas(filtro, directora)).toThrow();
    await expect(controlador.exportarPersonas(filtro, "excel" as never, directora)).rejects.toMatchObject({ status: 403 });
    await expect(controlador.imprimirPersonas(filtro, directora)).rejects.toMatchObject({ status: 403 });
    expect(servicio.listarPersonas).not.toHaveBeenCalled();
    expect(servicio.exportarPersonas).not.toHaveBeenCalled();
  });

  it("mantiene la consulta nominal de Administracion", () => {
    controlador.listarPersonas(filtro, administrador);
    expect(servicio.listarPersonas).toHaveBeenCalledWith(filtro);
  });
});
