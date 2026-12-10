import { Controller, Get, INestApplication, UseGuards } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { APP_GUARD } from "@nestjs/core";
import { getRepositoryToken } from "@nestjs/typeorm";
import { DataSource } from "typeorm";

import { Usuario } from "../entities/usuario.entity";
import { Empleado } from "../entities/empleado.entity";
import { Rol } from "../entities/rol.entity";
import { JwtAuthGuard } from "../guards/jwt-auth.guard";
import { PermisosGuard } from "../guards/permisos.guard";
import { RequierePermiso } from "../decorators/requiere-permiso.decorator";
import { Publico } from "../decorators/publico.decorator";
import { SoloSesion } from "../decorators/solo-sesion.decorator";
import { NinosController } from "../../ninos/ninos.controller";
import { NinosService } from "../../ninos/ninos.service";
import { CatalogosController } from "../../catalogos/catalogos.controller";
import { CatalogosService } from "../../catalogos/catalogos.service";
import { FormularioSharedService } from "../../formularios/shared/formulario-shared.service";
import { LegalController } from "../../formularios/legal/legal.controller";
import { LegalService } from "../../formularios/legal/legal.service";
import { FichaInicialController } from "../../ficha-inicial/ficha-inicial.controller";
import { FichaInicialService } from "../../ficha-inicial/ficha-inicial.service";
import { ReportesController } from "../../reportes/reportes.controller";
import { ReportesService } from "../../reportes/reportes.service";
import { SeguridadController } from "../seguridad.controller";
import { SeguridadService } from "../seguridad.service";
import { GestionRecuperacionService } from "../servicios/gestion-recuperacion.service";
import { GestionVerificacionCorreoService } from "../servicios/gestion-verificacion-correo.service";
import { LimiteSolicitudesPublicasService } from "../servicios/limite-solicitudes-publicas.service";
import { BeneficiariasController } from "../../beneficiarias/beneficiarias.controller";
import { BeneficiariasService } from "../../beneficiarias/beneficiarias.service";
import { DocumentosController } from "../../documentos/documentos.controller";
import { DocumentosService } from "../../documentos/documentos.service";
import { CargaPdfService } from "../../documentos/carga-pdf.service";

jest.mock("@nestjs/swagger", () => ({
  ApiBody: () => () => {}, ApiConsumes: () => () => {}, ApiOkResponse: () => () => {}, ApiProduces: () => () => {},
  ApiOperation: () => () => {}, ApiTags: () => () => {}, ApiParam: () => () => {},
  ApiBadRequestResponse: () => () => {}, ApiConflictResponse: () => () => {}, ApiInternalServerErrorResponse: () => () => {},
  ApiProperty: () => () => {}, ApiPropertyOptional: () => () => {},
  OmitType: (tipo: unknown) => tipo, PartialType: (tipo: unknown) => tipo,
}));

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

@Controller("prueba-seguridad")
@UseGuards(PermisosGuard)
class ControladorPrueba {
  @Get()
  @RequierePermiso("consultar", "ficha_inicial")
  consultar() {
    return { autorizado: true };
  }
}

@Controller("prueba-global")
class ControladorSinGuardLocal {
  @Get()
  consultar() { return { sesion: true }; }

  @Get("publico")
  @Publico()
  publico() { return { publico: true }; }

  @Get("perfil-propio")
  @SoloSesion()
  perfilPropio() { return { propio: true }; }
}

@Publico()
@Controller("prueba-publica")
class ControladorPublico {
  @Get("protegido")
  @RequierePermiso("consultar", "ficha_inicial")
  protegido() { return { autorizado: true }; }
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
  const ninos = { listar: jest.fn(), consultar: jest.fn() };
  const catalogos = { paises: jest.fn(), departamentos: jest.fn(), municipios: jest.fn() };
  const legal = { listarDestinosInternos: jest.fn(), registrarDerivacionInterna: jest.fn() };
  const fichas = { consultarNarrativas: jest.fn(), iniciar: jest.fn(), listar: jest.fn(), consultar: jest.fn(), guardarPagina: jest.fn(), confirmar: jest.fn(), descartar: jest.fn() };
  const categorias = { listarValoresOtros: jest.fn(), actualizarEtiqueta: jest.fn() };
  const cuentas = { crearUsuario: jest.fn(), desactivarUsuario: jest.fn(), reactivarUsuario: jest.fn() };
  const expedientes = { cambiarEstado: jest.fn(), listar: jest.fn(), consultar: jest.fn(), buscarCoincidencias: jest.fn() };
  const documentos = { listar: jest.fn(), contexto: jest.fn(), obtener: jest.fn(), versiones: jest.fn(), anular: jest.fn(), archivo: jest.fn() };
  const cargas = { cargar: jest.fn() };

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [ControladorPrueba, ControladorSinGuardLocal, ControladorPublico, ReportesController, NinosController, CatalogosController, LegalController, FichaInicialController, SeguridadController, BeneficiariasController, DocumentosController],
      providers: [
        JwtAuthGuard,
        { provide: APP_GUARD, useExisting: JwtAuthGuard },
        { provide: APP_GUARD, useExisting: PermisosGuard },
        PermisosGuard,
        { provide: JwtService, useValue: jwt },
        { provide: getRepositoryToken(Usuario), useValue: usuarios },
        { provide: getRepositoryToken(Empleado), useValue: empleados },
        { provide: getRepositoryToken(Rol), useValue: roles },
        { provide: DataSource, useValue: db },
        { provide: SeguridadService, useValue: cuentas },
        { provide: BeneficiariasService, useValue: expedientes },
        { provide: DocumentosService, useValue: documentos },
        { provide: CargaPdfService, useValue: cargas },
        { provide: GestionRecuperacionService, useValue: {} },
        { provide: GestionVerificacionCorreoService, useValue: {} },
        { provide: LimiteSolicitudesPublicasService, useValue: {} },
        { provide: FichaInicialService, useValue: fichas },
        { provide: LegalService, useValue: legal },
        { provide: FormularioSharedService, useValue: {} },
        { provide: CatalogosService, useValue: catalogos },
        { provide: NinosService, useValue: ninos },
        { provide: ReportesService, useValue: {
          ...categorias,
          consultarAdministracion: jest.fn().mockResolvedValue({ data: {} }),
          listarPersonas: jest.fn().mockResolvedValue({ data: [] }),
        } },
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

  it.each([
    ["GET", "/v1/beneficiarias/42/hijos", "consultar", "datos_infantiles", ninos.listar, 200],
    ["GET", "/v1/legal/derivaciones-internas/destinos", "gestionar", "referencias", legal.listarDestinosInternos, 200],
    ["POST", "/v1/legal/beneficiarias/42/derivaciones-internas", "gestionar", "referencias", legal.registrarDerivacionInterna, 201],
    ["GET", "/v1/hijos/42", "consultar", "datos_infantiles", ninos.consultar, 200],
    ["GET", "/v1/catalogos/paises", "crear", "ficha_inicial", catalogos.paises, 200],
    ["GET", "/v1/catalogos/departamentos?paisId=1", "crear", "ficha_inicial", catalogos.departamentos, 200],
    ["GET", "/v1/catalogos/municipios?departamentoId=1", "crear", "ficha_inicial", catalogos.municipios, 200],
    ["GET", "/v1/beneficiarias", "consultar", "perfil_compartido", expedientes.listar, 200],
    ["GET", "/v1/beneficiarias/42", "consultar", "perfil_compartido", expedientes.consultar, 200],
    ["POST", "/v1/beneficiarias/buscar-coincidencias", "consultar", "perfil_compartido", expedientes.buscarCoincidencias, 201],
    ["GET", "/v1/fichas-iniciales?estado=BORRADOR", "crear", "ficha_inicial", fichas.listar, 200],
    ["GET", "/v1/fichas-iniciales/42", "crear", "ficha_inicial", fichas.consultar, 200],
    ["POST", "/v1/fichas-iniciales", "crear", "ficha_inicial", fichas.iniciar, 201],
    ["PATCH", "/v1/fichas-iniciales/42/paginas/riesgo", "crear", "ficha_inicial", fichas.guardarPagina, 200],
    ["POST", "/v1/fichas-iniciales/42/confirmar", "confirmar", "ficha_inicial", fichas.confirmar, 201],
    ["GET", "/v1/reportes/valores-otros", "gestionar", "categorias_aprobadas", categorias.listarValoresOtros, 200],
    ["PATCH", "/v1/reportes/valores-otros/etiqueta", "gestionar", "categorias_aprobadas", categorias.actualizarEtiqueta, 200],
  ] as const)("%s %s exige la capacidad declarada", async (method, ruta, accion, recurso, servicio, estado) => {
    const destino = url.replace("/prueba-seguridad", ruta);
    const enviar = (token?: string) => fetch(destino, {
      method,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: method === "GET" ? undefined : "{}",
    });
    expect((await enviar()).status).toBe(401);
    let autorizado = false;
    db.query.mockImplementation(async (sql: string, parametros: string[]) => {
      if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
      if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
      return [{ autorizado: autorizado && parametros[1] === accion && parametros[2] === recurso }];
    });
    expect((await enviar("valido")).status).toBe(403);
    expect(servicio).not.toHaveBeenCalled();
    autorizado = true;
    servicio.mockResolvedValue({ data: {} });
    expect((await enviar("valido")).status).toBe(estado);
    expect(servicio).toHaveBeenCalledTimes(1);
  });

  it("autoriza el descarte manual en el servicio a partir del actor de la sesión", async () => {
    const ruta = url.replace("/prueba-seguridad", "/v1/fichas-iniciales/42/descartar");
    const body = { version: 1 };
    const enviar = (token?: string) => fetch(ruta, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    expect((await enviar()).status).toBe(401);
    expect(fichas.descartar).not.toHaveBeenCalled();
    fichas.descartar.mockResolvedValue({ data: { id: "42", estado: "DESCARTADA" } });
    expect((await enviar("valido")).status).toBe(201);
    expect(fichas.descartar).toHaveBeenCalledWith("42", body, "38");
  });

  it("entrega el expediente y la identidad de sesión a la política de narrativas", async () => {
    const destino = url.replace("/prueba-seguridad", "/v1/beneficiarias/42/ficha-inicial/narrativas");
    expect((await fetch(destino)).status).toBe(401);
    expect(fichas.consultarNarrativas).not.toHaveBeenCalled();
    fichas.consultarNarrativas.mockResolvedValue({ data: [] });
    expect((await fetch(destino, { headers: { Authorization: "Bearer valido" } })).status).toBe(200);
    expect(fichas.consultarNarrativas).toHaveBeenCalledWith("42", "38");
  });

  it("responde 401 sin JWT", async () => {
    expect((await consultar()).status).toBe(401);
  });

  it.each([["inactivar", "inactivar", false], ["reactivar", "restaurar", true]] as const)(
    "expedientes/%s requiere su capacidad y conserva el actor auditado",
    async (ruta, permiso, activo) => {
      const destino = url.replace("/prueba-seguridad", `/v1/beneficiarias/42/${ruta}`);
      const body = { version: 1, motivo: "Ensayo ficticio en memoria" };
      const enviar = (token?: string) => fetch(destino, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
      expect((await enviar()).status).toBe(401);
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
        if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
        return [{ autorizado: false }];
      });
      expect((await enviar("valido")).status).toBe(403);
      expect(expedientes.cambiarEstado).not.toHaveBeenCalled();
      expect(db.query).toHaveBeenCalledWith(expect.stringContaining("rol_permisos_por_recurso"), ["5", permiso, "expedientes"]);
      db.query.mockImplementation(async (sql: string) => {
        if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
        if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
        return [{ autorizado: true }];
      });
      expedientes.cambiarEstado.mockResolvedValue({ data: { activo } });
      expect((await enviar("valido")).status).toBe(201);
      expect(expedientes.cambiarEstado).toHaveBeenCalledWith("42", activo, body, "38");
    },
  );

  it.each([
    ["POST", "/seguridad/usuarios", "crear", "crearUsuario"],
    ["PATCH", "/seguridad/usuarios/9007199254740993/desactivar", "inhabilitar", "desactivarUsuario"],
    ["PATCH", "/seguridad/usuarios/9007199254740993/reactivar", "habilitar", "reactivarUsuario"],
  ] as const)("%s %s exige capacidad administrativa", async (metodo, ruta, accion, operacion) => {
    const destino = url.replace("/prueba-seguridad", ruta);
    const enviar = (token?: string) => fetch(destino, {
      method: metodo,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({}),
    });
    expect((await enviar()).status).toBe(401);
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
      if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
      if (sql.includes("rol_permisos_por_recurso")) return [{ autorizado: false }];
      throw new Error("Consulta inesperada");
    });
    expect((await enviar("valido")).status).toBe(403);
    expect(cuentas[operacion]).not.toHaveBeenCalled();
    expect(db.query).toHaveBeenCalledWith(expect.stringContaining("rol_permisos_por_recurso"), ["5", accion, "usuarios"]);
  });

  it("reportes exige sesión y el permiso institucional, sin depender del nombre del rol", async () => {
    const ruta = url.replace("/prueba-seguridad", "/v1/reportes/administracion?anio=2026");
    expect((await fetch(ruta)).status).toBe(401);
    roles.findOne.mockResolvedValue({ id_rol: "5", tipo_rol: "directora", id_area: null });
    expect((await fetch(ruta, { headers: { Authorization: "Bearer valido" } })).status).toBe(200);
    expect(db.query).toHaveBeenCalledWith(
      expect.stringContaining("rol_permisos_por_recurso"),
      ["5", "consultar", "reportes_institucionales"],
    );
  });

  it("reportes rechaza una sesión sin capacidad de consulta", async () => {
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
      if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
      if (sql.includes("rol_permisos_por_recurso")) return [{ autorizado: false }];
      throw new Error("Consulta inesperada");
    });
    const ruta = url.replace("/prueba-seguridad", "/v1/reportes/administracion/listados?anio=2026");
    expect((await fetch(ruta, { headers: { Authorization: "Bearer valido" } })).status).toBe(403);
  });

  it("protege por defecto un controlador sin guard local", async () => {
    const base = url.replace("/prueba-seguridad", "/prueba-global");
    expect((await fetch(base)).status).toBe(401);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("permite una ruta pública explícita sin token", async () => {
    const base = url.replace("/prueba-seguridad", "/prueba-global/publico");
    expect((await fetch(base)).status).toBe(200);
    expect(db.query).not.toHaveBeenCalled();
  });

  it("exige identidad y permiso cuando un método protegido pertenece a un controlador público", async () => {
    const ruta = url.replace("/prueba-seguridad", "/prueba-publica/protegido");
    expect((await fetch(ruta)).status).toBe(401);
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
      if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
      return [{ autorizado: false }];
    });
    expect((await fetch(ruta, { headers: { Authorization: "Bearer valido" } })).status).toBe(403);
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
      if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: false }];
      return [{ autorizado: true }];
    });
    expect((await fetch(ruta, { headers: { Authorization: "Bearer valido" } })).status).toBe(200);
  });

  it("deniega una ruta institucional sin permiso declarado aun con sesión válida", async () => {
    const base = url.replace("/prueba-seguridad", "/prueba-global");
    expect((await fetch(base, { headers: { Authorization: "Bearer valido" } })).status).toBe(403);
  });

  it.each([
    ["POST", "/v1/documentos/42/anular", "anular"],
  ] as const)("%s %s exige sesión y entrega el actor al servicio", async (metodo, ruta, operacion) => {
    const destino = url.replace("/prueba-seguridad", ruta);
    expect((await fetch(destino, { method: metodo })).status).toBe(401);
    expect(documentos[operacion]).not.toHaveBeenCalled();
    expect((await fetch(destino, { method: metodo, headers: { Authorization: "Bearer valido" } })).status).toBe(201);
    expect(documentos[operacion].mock.calls[0].at(-1)).toMatchObject({ id_usuario: "38" });
  });

  it("bloquea una carga sin sesión antes de llegar al servicio", async () => {
    const destino = url.replace("/prueba-seguridad", "/v1/beneficiarias/42/documentos/cargas");
    expect((await fetch(destino, { method: "POST" })).status).toBe(401);
    expect(cargas.cargar).not.toHaveBeenCalled();
  });

  it("la excepción de cuenta propia exige sesión", async () => {
    const base = url.replace("/prueba-seguridad", "/prueba-global/perfil-propio");
    expect((await fetch(base)).status).toBe(401);
    expect((await fetch(base, { headers: { Authorization: "Bearer valido" } })).status).toBe(200);
  });

  it("responde 401 con JWT inválido", async () => {
    jwt.verifyAsync.mockRejectedValue(new Error("Token inválido"));

    expect((await consultar("invalido")).status).toBe(401);
  });

  it("rechaza una sesión revocada sin consultar permisos", async () => {
    db.query.mockResolvedValue([]);
    expect((await consultar("valido")).status).toBe(401);
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  it("rechaza una cuenta inactiva sin consultar permisos", async () => {
    usuarios.findOne.mockResolvedValue({ id_usuario: "38", id_empleado: "38", activo: false });
    expect((await consultar("valido")).status).toBe(401);
    expect(db.query).toHaveBeenCalledTimes(1);
  });

  it("bloquea una operación institucional cuando debe cambiar la contraseña", async () => {
    db.query.mockImplementation(async (sql: string) => {
      if (sql.includes("sesion_usuario")) return [{ id_sesion: sid }];
      if (sql.includes("debe_cambiar_contrasena")) return [{ debe_cambiar_contrasena: true }];
      throw new Error("No debe consultar permisos");
    });
    expect((await consultar("valido")).status).toBe(403);
    expect(db.query).toHaveBeenCalledTimes(2);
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
