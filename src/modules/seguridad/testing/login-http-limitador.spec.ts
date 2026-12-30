import { GestionVerificacionCorreoService } from "../servicios/gestion-verificacion-correo.service";
import { GestionRecuperacionService } from "../servicios/gestion-recuperacion.service";
import { LimiteSolicitudesPublicasService } from "../servicios/limite-solicitudes-publicas.service";
import { HttpStatus, INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";

import { ErroresApiFilter } from "../../../common/errors/errores.filter";
import { SeguridadController } from "../seguridad.controller";
import { SeguridadService } from "../seguridad.service";

import { JwtAuthGuard } from "../guards/jwt-auth.guard";
import { PermisosGuard } from "../guards/permisos.guard";
import { AmbitoGuard } from "../guards/ambito.guard";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

jest.mock("@nestjs/swagger", () => ({
  ApiBody: () => () => {},
  ApiTags: () => () => {},
}));

describe("Seguridad - Login HTTP protegido", () => {
  let app: INestApplication;
  let url: string;

  const login = jest.fn();

  const credenciales = {
    nombre_usuario: "trabajador_prueba",
    contrasena: "incorrecta",
  };

  const enviarLogin = (datos = credenciales) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [SeguridadController],
      providers: [
        {
          provide: GestionVerificacionCorreoService,
          useValue: {},
        },
        {
          provide: GestionRecuperacionService,
          useValue: {},
        },
        {
          provide: LimiteSolicitudesPublicasService,
          useValue: {},
        },
        {
          provide: SeguridadService,
          useValue: { login },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermisosGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(AmbitoGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = modulo.createNestApplication();

    app.setGlobalPrefix("api");
    app.useGlobalFilters(new ErroresApiFilter());

    await app.listen(0, "127.0.0.1");

    const direccion = app.getHttpServer().address();

    if (!direccion || typeof direccion === "string") {
      throw new Error("No se pudo iniciar el servidor HTTP de prueba");
    }

    url = `http://127.0.0.1:${direccion.port}/api/seguridad/login`;
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("responde 401 cuando las credenciales son incorrectas", async () => {
    const { UnauthorizedException } = await import("@nestjs/common");

    login.mockRejectedValue(
      new UnauthorizedException("Usuario o contraseña incorrectos"),
    );

    const respuesta = await enviarLogin();
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(HttpStatus.UNAUTHORIZED);
    expect(cuerpo.estado).toBe(401);
    expect(cuerpo.codigo).toBe("AUTENTICACION_REQUERIDA");

    expect(login).toHaveBeenCalledWith(credenciales, expect.any(String));
  });

  it("responde 429 cuando se alcanza el límite", async () => {
    const { ErrorApi } = await import("../../../common/errors/error-api");

    login.mockRejectedValue(new ErrorApi("DEMASIADAS_SOLICITUDES"));

    const respuesta = await enviarLogin();
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(HttpStatus.TOO_MANY_REQUESTS);

    expect(cuerpo.estado).toBe(429);
    expect(cuerpo.codigo).toBe("DEMASIADAS_SOLICITUDES");
    expect(cuerpo).toHaveProperty("idSolicitud");
    expect(cuerpo).not.toHaveProperty("access_token");
  });

  it("responde 200 con credenciales correctas", async () => {
    login.mockResolvedValue({
      access_token: "jwt-de-prueba",
      token_type: "Bearer",
      expires_in: 86400,
    });

    const respuesta = await enviarLogin();
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(cuerpo.access_token).toBe("jwt-de-prueba");

    expect(login).toHaveBeenCalledWith(credenciales, expect.any(String));
  });

  it("obtiene el origen de la conexión y no de X-Forwarded-For", async () => {
    login.mockRejectedValue(new Error("Error de prueba"));

    await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "203.0.113.99",
      },
      body: JSON.stringify(credenciales),
    });

    expect(login).toHaveBeenCalledTimes(1);

    const origen = login.mock.calls[0][1];

    expect(origen).toBe("127.0.0.1");
    expect(origen).not.toBe("203.0.113.99");
  });
});
