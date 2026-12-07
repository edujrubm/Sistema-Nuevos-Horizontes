import { Controller, Get, INestApplication, UseGuards } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { DataSource } from "typeorm";

import { Usuario } from "../entities/usuario.entity";
import { Empleado } from "../entities/empleado.entity";
import { Rol } from "../entities/rol.entity";
import { JwtAuthGuard } from "../guards/jwt-auth.guard";
import { PermisosGuard } from "../guards/permisos.guard";
import { RequierePermiso } from "../decorators/requiere-permiso.decorator";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

@Controller("prueba-seguridad")
@UseGuards(JwtAuthGuard, PermisosGuard)
class ControladorPrueba {
  @Get()
  @RequierePermiso("consultar", "ficha_inicial")
  consultar() {
    return { autorizado: true };
  }
}

describe("Seguridad HTTP", () => {
  let app: INestApplication;
  let url: string;

  const sid = "00000000-0000-4000-8000-000000000001";

  const jwt = { verifyAsync: jest.fn() };
  const usuarios = { findOne: jest.fn() };
  const empleados = { findOne: jest.fn() };
  const roles = { findOne: jest.fn() };
  const db = { query: jest.fn() };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [ControladorPrueba],
      providers: [
        JwtAuthGuard,
        PermisosGuard,
        { provide: JwtService, useValue: jwt },
        { provide: getRepositoryToken(Usuario), useValue: usuarios },
        { provide: getRepositoryToken(Empleado), useValue: empleados },
        { provide: getRepositoryToken(Rol), useValue: roles },
        { provide: DataSource, useValue: db },
      ],
    }).compile();

    app = modulo.createNestApplication();
    await app.listen(0, "127.0.0.1");

    const direccion = app.getHttpServer().address();

    if (!direccion || typeof direccion === "string") {
      throw new Error("No se pudo iniciar el servidor de prueba");
    }

    url = `http://127.0.0.1:${direccion.port}/prueba-seguridad`;
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();

    jwt.verifyAsync.mockResolvedValue({
      sub: "38",
      empleado_id: "38",
      sid,
    });

    usuarios.findOne.mockResolvedValue({
      id_usuario: "38",
      id_empleado: "38",
      activo: true,
    });

    empleados.findOne.mockResolvedValue({
      id_empleado: "38",
      rol_id: "5",
    });

    roles.findOne.mockResolvedValue({
      id_rol: "5",
      tipo_rol: "digitalizador_ficha_inicial",
      id_area: null,
    });

    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) {
        return [{ id_sesion: sid }];
      }
      if (sql.includes("debe_cambiar_contrasena")) {
        return [{ debe_cambiar_contrasena: false }];
      }
      if (sql.includes("rol_permisos_por_recurso")) {
        return [{ autorizado: true }];
      }
      throw new Error("Consulta inesperada");
    });
  });

  const consultar = (token?: string) =>
    fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });

  it("responde 401 sin JWT", async () => {
    expect((await consultar()).status).toBe(401);
  });

  it("responde 401 con JWT inválido", async () => {
    jwt.verifyAsync.mockRejectedValue(new Error("Token inválido"));

    expect((await consultar("invalido")).status).toBe(401);
  });

  it("responde 403 sin permiso", async () => {
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) {
        return [{ id_sesion: sid }];
      }
      if (sql.includes("debe_cambiar_contrasena")) {
        return [{ debe_cambiar_contrasena: false }];
      }
      if (sql.includes("rol_permisos_por_recurso")) {
        return [{ autorizado: false }];
      }
      throw new Error("Consulta inesperada");
    });

    expect((await consultar("valido")).status).toBe(403);
  });

  it("responde 200 con autorización válida", async () => {
    const respuesta = await consultar("valido");

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ autorizado: true });
  });
});
