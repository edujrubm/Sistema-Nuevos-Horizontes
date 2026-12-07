import { BadRequestException, UnauthorizedException } from "@nestjs/common";
import type { JwtService } from "@nestjs/jwt";
import * as argon2 from "argon2";
import { randomUUID } from "node:crypto";

import { SesionesRepository } from "./repositories/sesiones.repository";
import { UsuariosSeguridadRepository } from "./repositories/usuarios-seguridad.repository";
import { SeguridadService } from "./seguridad.service";
import { AutorizacionRepository } from "./repositories/autorizacion.repository";
import { MatrizAccesoRepository } from "./repositories/matriz-acceso.repository";

jest.mock("@nestjs/jwt", () => ({ JwtService: class JwtService {} }));

describe("SeguridadService", () => {
  let hashActual: string;

  beforeAll(async () => {
    hashActual = await argon2.hash("contrasena-actual-segura", {
      type: argon2.argon2id,
    });
  });

  function crearServicio() {
    const jwt = {
      signAsync: jest.fn().mockResolvedValue("jwt-sintetico"),
    } as unknown as JwtService;
    const usuarios = {
      usuarioPorNombre: jest.fn().mockResolvedValue({
        id_usuario: "7",
        nombre_usuario: "profesional.qa",
        contrasena_hash: hashActual,
        id_empleado: "11",
        activo: true,
        debe_cambiar_contrasena: false,
      }),
      empleadoPorId: jest.fn().mockResolvedValue({
        id_empleado: "11",
        nombre: "Profesional QA",
        rol_id: "3",
      }),
      rolPorId: jest.fn().mockResolvedValue({
        id_rol: "3",
        tipo_rol: "profesional",
        id_area: "4",
      }),
      desactivar: jest.fn().mockResolvedValue("ACTUALIZADO"),
      reactivar: jest.fn().mockResolvedValue("ACTUALIZADO"),
      crear: jest.fn(),
      cambiarContrasena: jest.fn(),
    } as unknown as UsuariosSeguridadRepository;
    const sesiones = {
      crearConToken: jest.fn(
        async (_: string, __: string, firmar: () => Promise<string>) =>
          firmar(),
      ),
      revocarActual: jest.fn().mockResolvedValue(true),
    } as unknown as SesionesRepository;
    const autorizacion = {
      asignacionesVigentes: jest.fn().mockResolvedValue([
        {
          id: "19",
          rolId: "3",
          tipoRol: "personal_legal",
          areaId: "4",
          esPrincipal: true,
          vigenteHasta: null,
        },
      ]),
      permisosVigentes: jest
        .fn()
        .mockResolvedValue([
          { permiso: "consultar", recurso: "perfil_compartido", areaId: "4" },
        ]),
    } as unknown as AutorizacionRepository;
    const matriz = {
      catalogoRoles: jest.fn(),
      asignacionesUsuario: jest.fn(),
    } as unknown as MatrizAccesoRepository;
    return {
      service: new SeguridadService(
        jwt,
        usuarios,
        sesiones,
        autorizacion,
        matriz,
      ),
      jwt,
      usuarios,
      sesiones,
      autorizacion,
      matriz,
    };
  }

  it("conserva el contrato Bearer vigente y registra la sesión antes de responder", async () => {
    const { service, sesiones } = crearServicio();

    const resultado = await service.login({
      nombre_usuario: "profesional.qa",
      contrasena: "contrasena-actual-segura",
    });

    expect(resultado).toMatchObject({
      access_token: "jwt-sintetico",
      token_type: "Bearer",
      expires_in: 900,
      usuario: { id_usuario: "7" },
    });
    expect(sesiones.crearConToken).toHaveBeenCalledWith(
      expect.any(String),
      "7",
      expect.any(Function),
    );
  });

  it("no revela si el usuario no existe o si la contraseña es incorrecta", async () => {
    const { service, usuarios } = crearServicio();
    (usuarios.usuarioPorNombre as jest.Mock).mockResolvedValue(null);

    await expect(
      service.login({ nombre_usuario: "ausente", contrasena: "incorrecta" }),
    ).rejects.toThrow("Usuario o contraseña incorrectos");
  });

  it("impide que un administrador desactive su propia cuenta", async () => {
    const { service, usuarios } = crearServicio();

    await expect(service.desactivarUsuario("7", "7")).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(usuarios.desactivar).not.toHaveBeenCalled();
  });

  it("verifica la contraseña y delega la revocación transaccional", async () => {
    const { service, usuarios } = crearServicio();
    (usuarios.cambiarContrasena as jest.Mock).mockImplementation(
      async (_: string, preparar: (hash: string) => Promise<string>) => {
        const nuevoHash = await preparar(hashActual);
        expect(await argon2.verify(nuevoHash, "contrasena-nueva-segura")).toBe(
          true,
        );
        return true;
      },
    );

    await expect(
      service.cambiarContrasena("7", {
        contrasena_actual: "contrasena-actual-segura",
        contrasena_nueva: "contrasena-nueva-segura",
        confirmar_contrasena: "contrasena-nueva-segura",
      }),
    ).resolves.toMatchObject({ mensaje: expect.any(String) });
  });

  it("rechaza el cierre de una sesión ya vencida o revocada", async () => {
    const { service, sesiones } = crearServicio();
    (sesiones.revocarActual as jest.Mock).mockResolvedValue(false);

    await expect(service.logout("7", randomUUID())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
