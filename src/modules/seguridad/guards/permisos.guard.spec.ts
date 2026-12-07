import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { DataSource } from "typeorm";

import { PermisosGuard } from "./permisos.guard";
import { REQUIERE_PERMISO_KEY } from "../decorators/requiere-permiso.decorator";

describe("PermisosGuard - Seguridad", () => {
  let guard: PermisosGuard;

  const reflector = {
    getAllAndOverride: jest.fn(),
  };

  const dataSource = {
    query: jest.fn(),
  };

  const usuario = {
    id_usuario: "38",
    id_empleado: "38",
    id_rol: "5",
    tipo_rol: "digitalizador_ficha_inicial",
    id_area: null,
    id_sesion: "00000000-0000-4000-8000-000000000001",
  };

  const endpoint = () => {};
  class Controlador {}

  const crearContexto = (usuarioActual?: typeof usuario) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          usuario: usuarioActual,
        }),
      }),
      getHandler: () => endpoint,
      getClass: () => Controlador,
    }) as unknown as ExecutionContext;

  beforeEach(() => {
    jest.clearAllMocks();

    guard = new PermisosGuard(
      reflector as unknown as Reflector,
      dataSource as unknown as DataSource,
    );

    reflector.getAllAndOverride.mockReturnValue({
      permiso: "registrar",
      recurso: "ficha_inicial",
    });
  });

  it("rechaza endpoints sin permiso declarado", async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(crearContexto(usuario))).rejects.toThrow(
      ForbiddenException,
    );

    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it("rechaza solicitudes sin identidad autenticada", async () => {
    await expect(guard.canActivate(crearContexto())).rejects.toThrow(
      ForbiddenException,
    );

    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it("rechaza usuarios sin permiso en PostgreSQL", async () => {
    dataSource.query.mockResolvedValue([{ autorizado: false }]);

    await expect(guard.canActivate(crearContexto(usuario))).rejects.toThrow(
      ForbiddenException,
    );

    expect(dataSource.query).toHaveBeenCalledWith(
      expect.stringContaining("new_horizons.rol_permisos_por_recurso"),
      ["5", "registrar", "ficha_inicial"],
    );
  });

  it("permite usuarios con autorización vigente", async () => {
    dataSource.query.mockResolvedValue([{ autorizado: true }]);

    await expect(guard.canActivate(crearContexto(usuario))).resolves.toBe(true);

    expect(dataSource.query).toHaveBeenCalledTimes(1);
  });

  it("consulta el permiso declarado mediante Reflector", async () => {
    dataSource.query.mockResolvedValue([{ autorizado: true }]);

    const contexto = crearContexto(usuario);

    await guard.canActivate(contexto);

    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      REQUIERE_PERMISO_KEY,
      [contexto.getHandler(), contexto.getClass()],
    );
  });
});
