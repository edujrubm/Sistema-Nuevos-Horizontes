import { RefreshTokenService } from "../servicios/refresh-token.service";
import { HttpStatus } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import * as argon2 from "argon2";
import { DataSource } from "typeorm";

import { Empleado } from "../entities/empleado.entity";
import { Rol } from "../entities/rol.entity";
import { Usuario } from "../entities/usuario.entity";
import { SeguridadService } from "../seguridad.service";
import { DURACION_SESION_SEGUNDOS } from "../session-policy";
import { ControlIntentosService } from "../servicios/control-intentos.service";
import { IdentificacionLoginService } from "../servicios/identificacion-login.service";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

describe("Seguridad - Login protegido", () => {
  let servicio: SeguridadService;
  let hashCorrecto: string;

  const usuarios = { findOne: jest.fn() };
  const empleados = { findOne: jest.fn() };
  const roles = { findOne: jest.fn() };

  const jwt = { signAsync: jest.fn() };

  const manager = { query: jest.fn() };
  const db = {
    transaction: jest.fn(async (operacion) => operacion(manager)),
  };

  const control = {
    reservarIntento: jest.fn(),
    limpiarIntentos: jest.fn(),
  };

  const identificacion = {
    identificarCuenta: jest.fn((nombre: string) => `cuenta:${nombre}`),
    identificarOrigen: jest.fn((origen: string) => `origen:${origen}`),
  };

  const datos = {
    nombre_usuario: "trabajador_prueba",
    contrasena: "incorrecta",
  };

  const origen = "192.0.2.10";

  beforeAll(async () => {
    hashCorrecto = await argon2.hash("correcta", {
      timeCost: 1,
      memoryCost: 4096,
    });

    const modulo = await Test.createTestingModule({
      providers: [
        SeguridadService,
        { provide: getRepositoryToken(Usuario), useValue: usuarios },
        { provide: getRepositoryToken(Empleado), useValue: empleados },
        { provide: getRepositoryToken(Rol), useValue: roles },
        { provide: JwtService, useValue: jwt },
        { provide: DataSource, useValue: db },
        { provide: ControlIntentosService, useValue: control },
        { provide: IdentificacionLoginService, useValue: identificacion },
        {
          provide: RefreshTokenService,
          useValue: {
            generarToken: jest.fn(() => "a".repeat(64)),
            generarHash: jest.fn(() => "b".repeat(64)),
          },
        },
      ],
    }).compile();

    servicio = modulo.get(SeguridadService);
  });

  beforeEach(() => {
    jest.clearAllMocks();

    control.reservarIntento.mockResolvedValue({
      admitido: true,
      intentos: 1,
    });
    control.limpiarIntentos.mockResolvedValue(undefined);

    usuarios.findOne.mockResolvedValue({
      id_usuario: "900001",
      id_empleado: "900001",
      nombre_usuario: datos.nombre_usuario,
      contrasena_hash: hashCorrecto,
      activo: true,
      debe_cambiar_contrasena: false,
    });

    empleados.findOne.mockResolvedValue({
      id_empleado: "900001",
      nombre: "Trabajador de prueba",
      rol_id: "5",
    });

    roles.findOne.mockResolvedValue({
      id_rol: "5",
      tipo_rol: "trabajador_prueba",
      id_area: null,
    });

    jwt.signAsync.mockResolvedValue("jwt-de-prueba");
    manager.query.mockResolvedValue([]);
  });

  it("responde 429 si la cuenta y origen están restringidos", async () => {
    control.reservarIntento.mockResolvedValue({
      admitido: false,
      intentos: 5,
    });

    await expect(servicio.login(datos, origen)).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    expect(usuarios.findOne).not.toHaveBeenCalled();
    expect(control.reservarIntento).toHaveBeenCalledTimes(1);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("responde 401 y registra una contraseña incorrecta", async () => {
    await expect(servicio.login(datos, origen)).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
    });

    expect(control.reservarIntento).toHaveBeenCalledWith(
      "cuenta:trabajador_prueba",
      "origen:192.0.2.10",
    );

    expect(control.limpiarIntentos).not.toHaveBeenCalled();
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("responde 401 en el quinto intento admitido", async () => {
    control.reservarIntento.mockResolvedValue({
      admitido: true,
      intentos: 5,
    });

    await expect(servicio.login(datos, origen)).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
    });

    expect(control.reservarIntento).toHaveBeenCalledTimes(1);
    expect(db.transaction).not.toHaveBeenCalled();
  });

  it("permite credenciales correctas sin eliminar reservas", async () => {
    const resultado = await servicio.login(
      { ...datos, contrasena: "correcta" },
      origen,
    );

    expect(resultado.access_token).toBe("jwt-de-prueba");
    expect(resultado.expires_in).toBe(DURACION_SESION_SEGUNDOS);

    expect(control.limpiarIntentos).not.toHaveBeenCalled();

    expect(control.reservarIntento).toHaveBeenCalledTimes(1);
    expect(db.transaction).toHaveBeenCalledTimes(1);
    expect(manager.query).toHaveBeenCalledTimes(1);
    expect(manager.query.mock.calls[0][0]).toContain(
      "CURRENT_TIMESTAMP + ($3 * INTERVAL '1 second')",
    );
    expect(manager.query.mock.calls[0][1]).toEqual([
      expect.any(String),
      "900001",
      DURACION_SESION_SEGUNDOS,
      "b".repeat(64),
    ]);
    expect(jwt.signAsync).toHaveBeenCalledTimes(1);
    expect(jwt.signAsync).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ expiresIn: DURACION_SESION_SEGUNDOS }),
    );
  });
});
