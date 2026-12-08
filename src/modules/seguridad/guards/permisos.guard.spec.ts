import { ExecutionContext, ForbiddenException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { DataSource } from "typeorm";

import { PermisosGuard } from "./permisos.guard";
import { REQUIERE_PERMISO_KEY } from "../decorators/requiere-permiso.decorator";
import { SOLO_SESION_KEY } from "../decorators/solo-sesion.decorator";
import { REQUIERE_AMBITO_KEY } from "../decorators/requiere-ambito.decorator";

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
    id_area: null as string | null,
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

    reflector.getAllAndOverride.mockImplementation((key: string) => key === REQUIERE_PERMISO_KEY ? {
      permiso: "registrar",
      recurso: "ficha_inicial",
    } : false);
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

  it("deniega si la consulta no devuelve una autorización", async () => {
    dataSource.query.mockResolvedValue([]);
    await expect(guard.canActivate(crearContexto(usuario))).rejects.toThrow(ForbiddenException);
  });
  it.each(["false", "true", 1, null, undefined])("no acepta una autorización no booleana: %s", async (autorizado) => {
    dataSource.query.mockResolvedValueOnce([{ autorizado }]).mockResolvedValueOnce([{ autorizado: false }]);
    await expect(guard.canActivate(crearContexto(usuario))).rejects.toThrow(ForbiddenException);
  });
  it("permite una capacidad adicional vigente cuando el principal no la tiene", async () => {
    dataSource.query.mockResolvedValueOnce([{ autorizado: false }]).mockResolvedValueOnce([{ autorizado: true }]);
    await expect(guard.canActivate(crearContexto(usuario))).resolves.toBe(true);
    expect(dataSource.query).toHaveBeenLastCalledWith(expect.stringContaining("a.vigente_hasta>CURRENT_TIMESTAMP"), ["38", "registrar", "ficha_inicial", null]);
  });
  it("filtra adicionales revocados, futuros y de otra área en la consulta", async () => {
    dataSource.query.mockResolvedValue([{ autorizado: false }]);
    await expect(guard.canActivate(crearContexto(usuario))).rejects.toThrow(ForbiddenException);
    const sql = dataSource.query.mock.calls.at(-1)![0];
    expect(sql).toContain("a.revocado_en IS NULL");
    expect(sql).toContain("a.vigente_desde<=CURRENT_TIMESTAMP");
    expect(sql).toContain("a.area_id=$4::bigint");
  });

  it("no combina un permiso del rol principal con un área distinta", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === REQUIERE_PERMISO_KEY ? { permiso: "consultar", recurso: "seccion_medica" }
        : key === REQUIERE_AMBITO_KEY ? { areaId: 3, expedienteParam: "id" } : false,
    );
    dataSource.query.mockResolvedValueOnce([{ autorizado: true }]).mockResolvedValueOnce([{ autorizado: false }]);
    await expect(guard.canActivate(crearContexto({ ...usuario, id_area: "1" }))).rejects.toThrow(ForbiddenException);
    expect(dataSource.query).toHaveBeenLastCalledWith(expect.stringContaining("p.tipo_permisos=$2"), ["38", "consultar", "seccion_medica", "3"]);
  });

  it("acepta el permiso adicional únicamente en el área requerida", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === REQUIERE_PERMISO_KEY ? { permiso: "consultar", recurso: "seccion_medica" }
        : key === REQUIERE_AMBITO_KEY ? { areaId: 3, expedienteParam: "id" } : false,
    );
    dataSource.query.mockResolvedValueOnce([{ autorizado: false }]).mockResolvedValueOnce([{ autorizado: true }]);
    await expect(guard.canActivate(crearContexto({ ...usuario, id_area: "1" }))).resolves.toBe(true);
    expect(dataSource.query).toHaveBeenLastCalledWith(expect.stringContaining("a.area_id=$4::bigint"), ["38", "consultar", "seccion_medica", "3"]);
  });

  it("no omite un permiso declarado cuando también existe una excepción de sesión", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === SOLO_SESION_KEY ? true : key === REQUIERE_PERMISO_KEY ? { permiso: "consultar", recurso: "ficha_inicial" } : false,
    );
    dataSource.query.mockResolvedValue([{ autorizado: false }]);
    await expect(guard.canActivate(crearContexto(usuario))).rejects.toThrow(ForbiddenException);
  });

  it("no concede acceso si falla la consulta de permisos", async () => {
    const error = new Error("Base de datos no disponible");
    dataSource.query.mockRejectedValue(error);
    await expect(guard.canActivate(crearContexto(usuario))).rejects.toBe(error);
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
