import { ExecutionContext, UnauthorizedException } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtService } from "@nestjs/jwt";
import { DataSource, Repository } from "typeorm";

import { JwtAuthGuard } from "./jwt-auth.guard";
import { Usuario } from "../entities/usuario.entity";
import { Empleado } from "../entities/empleado.entity";
import { Rol } from "../entities/rol.entity";
import { PUBLICO_KEY } from "../decorators/publico.decorator";
import { PERMITIR_CAMBIO_CONTRASENA_PENDIENTE } from "../decorators/permitir-cambio-contrasena-pendiente.decorator";

// Evitar cargar el paquete ESM durante las pruebas unitarias.
jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

describe("JwtAuthGuard - Seguridad", () => {
  const jwtService = {
    verifyAsync: jest.fn(),
  };

  const reflector = {
    getAllAndOverride: jest.fn(),
  };

  const usuarioRepository = {
    findOne: jest.fn(),
  };

  const empleadoRepository = {
    findOne: jest.fn(),
  };

  const rolRepository = {
    findOne: jest.fn(),
  };

  const dataSource = {
    query: jest.fn(),
  };

  const sid = "00000000-0000-4000-8000-000000000001";

  const payload = {
    sub: "38",
    empleado_id: "12",
    sid,
  };

  const crearContexto = (authorization?: string) => {
    const request = {
      headers: authorization ? { authorization } : {},
      usuario: undefined,
    };

    const contexto = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
      getHandler: () => endpoint,
      getClass: () => Controlador,
    } as unknown as ExecutionContext;

    return { contexto, request };
  };

  const endpoint = () => {};
  class Controlador {}

  let guard: JwtAuthGuard;

  beforeEach(() => {
    jest.resetAllMocks();

    guard = new JwtAuthGuard(
      jwtService as unknown as JwtService,
      reflector as unknown as Reflector,
      usuarioRepository as unknown as Repository<Usuario>,
      empleadoRepository as unknown as Repository<Empleado>,
      rolRepository as unknown as Repository<Rol>,
      dataSource as unknown as DataSource,
    );

    jwtService.verifyAsync.mockResolvedValue(payload);

    dataSource.query
      .mockResolvedValueOnce([{ id_sesion: sid }])
      .mockResolvedValueOnce([{ debe_cambiar_contrasena: false }]);

    usuarioRepository.findOne.mockResolvedValue({
      id_usuario: "38",
      id_empleado: "12",
      activo: true,
    });

    empleadoRepository.findOne.mockResolvedValue({
      id_empleado: "12",
      rol_id: "5",
    });

    rolRepository.findOne.mockResolvedValue({
      id_rol: "5",
      tipo_rol: "digitalizador_ficha_inicial",
      id_area: null,
    });

    reflector.getAllAndOverride.mockReturnValue(false);
  });

  it("rechaza solicitudes sin token", async () => {
    const { contexto } = crearContexto();

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it("rechaza encabezados de autenticación malformados", async () => {
    const { contexto } = crearContexto("Token abc123");

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
  });

  it("rechaza JWT inválidos o expirados", async () => {
    jwtService.verifyAsync.mockRejectedValue(new Error("jwt expired"));

    const { contexto } = crearContexto("Bearer token-invalido");

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(jwtService.verifyAsync).toHaveBeenCalledWith("token-invalido", {
      algorithms: ["HS256"],
    });
  });

  it("rechaza tokens con identidad incompleta", async () => {
    jwtService.verifyAsync.mockResolvedValue({
      sub: "38",
      empleado_id: "12",
    });

    const { contexto } = crearContexto("Bearer token");

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it("rechaza sesiones revocadas o expiradas", async () => {
    dataSource.query.mockReset().mockResolvedValue([]);

    const { contexto } = crearContexto("Bearer token");

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(usuarioRepository.findOne).not.toHaveBeenCalled();
  });

  it("permite una sesión válida con cuenta activa", async () => {
    const { contexto, request } = crearContexto("Bearer token-valido");

    await expect(guard.canActivate(contexto)).resolves.toBe(true);

    expect(request.usuario).toEqual({
      id_usuario: "38",
      id_empleado: "12",
      id_rol: "5",
      tipo_rol: "digitalizador_ficha_inicial",
      id_area: null,
      id_sesion: sid,
    });
  });

  it("rechaza cuentas desactivadas", async () => {
    usuarioRepository.findOne.mockResolvedValue({
      id_usuario: "38",
      id_empleado: "12",
      activo: false,
    });

    const { contexto } = crearContexto("Bearer token");

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(empleadoRepository.findOne).not.toHaveBeenCalled();
    expect(rolRepository.findOne).not.toHaveBeenCalled();
  });

  it("bloquea funcionalidades con contraseña temporal pendiente", async () => {
    dataSource.query
      .mockReset()
      .mockResolvedValueOnce([{ id_sesion: sid }])
      .mockResolvedValueOnce([{ debe_cambiar_contrasena: true }]);

    const { contexto } = crearContexto("Bearer token");

    await expect(guard.canActivate(contexto)).rejects.toMatchObject({
      status: 403,
    });

    expect(empleadoRepository.findOne).not.toHaveBeenCalled();
  });

  it("permite acceder al cambio obligatorio de contraseña", async () => {
    dataSource.query
      .mockReset()
      .mockResolvedValueOnce([{ id_sesion: sid }])
      .mockResolvedValueOnce([{ debe_cambiar_contrasena: true }]);

    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === PERMITIR_CAMBIO_CONTRASENA_PENDIENTE,
    );

    const { contexto } = crearContexto("Bearer token");

    await expect(guard.canActivate(contexto)).resolves.toBe(true);
  });

  it("rechaza JWT vinculados a otro empleado", async () => {
    usuarioRepository.findOne.mockResolvedValue({
      id_usuario: "38",
      id_empleado: "99",
      activo: true,
    });

    const { contexto } = crearContexto("Bearer token");

    await expect(guard.canActivate(contexto)).rejects.toThrow(
      UnauthorizedException,
    );

    expect(empleadoRepository.findOne).not.toHaveBeenCalled();
    expect(rolRepository.findOne).not.toHaveBeenCalled();
  });

  it("permite únicamente la excepción pública explícita sin consultar la base", async () => {
    reflector.getAllAndOverride.mockImplementation((key: string) => key === PUBLICO_KEY);
    const { contexto } = crearContexto();
    await expect(guard.canActivate(contexto)).resolves.toBe(true);
    expect(jwtService.verifyAsync).not.toHaveBeenCalled();
    expect(dataSource.query).not.toHaveBeenCalled();
  });
});
