import { HttpStatus } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import * as argon2 from "argon2";
import { DataSource } from "typeorm";

import { crearConexionIntegracion } from "./integration-data-source";
import { Empleado } from "../entities/empleado.entity";
import { Rol } from "../entities/rol.entity";
import { Usuario } from "../entities/usuario.entity";
import { SeguridadService } from "../seguridad.service";
import { ControlIntentosService } from "../servicios/control-intentos.service";
import { IdentificacionLoginService } from "../servicios/identificacion-login.service";
import { RefreshTokenService } from "../servicios/refresh-token.service";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

const describeIntegracion =
  process.env.NH_RUN_INTEGRATION === "1" ? describe : describe.skip;

describeIntegracion("Login integrado con PostgreSQL", () => {
  let db: DataSource;
  let servicio: SeguridadService;
  let control: ControlIntentosService;
  let identificacion: IdentificacionLoginService;

  const origen = "192.0.2.731";
  const cuentaA = "prueba_login_731_A";
  const cuentaB = "prueba_login_731_B";

  const credenciales = (nombre_usuario: string) => ({
    nombre_usuario,
    contrasena: "clave_incorrecta",
  });

  beforeAll(async () => {
    db = crearConexionIntegracion();
    await db.initialize();

    const modulo = await Test.createTestingModule({
      providers: [
        SeguridadService,
        ControlIntentosService,
        IdentificacionLoginService,
        RefreshTokenService,
        { provide: DataSource, useValue: db },
        {
          provide: ConfigService,
          useValue: {
            getOrThrow: () =>
              "clave-exclusiva-de-pruebas-731-con-48-caracteres",
          },
        },
        {
          provide: getRepositoryToken(Usuario),
          useValue: { findOne: jest.fn().mockResolvedValue(null) },
        },
        {
          provide: getRepositoryToken(Empleado),
          useValue: { findOne: jest.fn() },
        },
        {
          provide: getRepositoryToken(Rol),
          useValue: { findOne: jest.fn() },
        },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn() },
        },
      ],
    }).compile();

    servicio = modulo.get(SeguridadService);
    control = modulo.get(ControlIntentosService);
    identificacion = modulo.get(IdentificacionLoginService);
  });

  afterAll(async () => {
    if (db?.isInitialized) {
      for (const cuenta of [cuentaA, cuentaB]) {
        await control.limpiarIntentos(
          identificacion.identificarCuenta(cuenta),
          identificacion.identificarOrigen(origen),
        );
      }
      await db.destroy();
    }
  });

  it("admite cinco intentos y rechaza el sexto", async () => {
    for (let intento = 1; intento <= 5; intento++) {
      await expect(
        servicio.login(credenciales(cuentaA), origen),
      ).rejects.toMatchObject({
        status: HttpStatus.UNAUTHORIZED,
      });
    }

    await expect(
      servicio.login(credenciales(cuentaA), origen),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });

    const restringido = await control.estaRestringido(
      identificacion.identificarCuenta(cuentaA),
      identificacion.identificarOrigen(origen),
    );

    expect(restringido).toBe(true);
  });

  it("no bloquea otra cuenta que comparte el origen", async () => {
    await expect(
      servicio.login(credenciales(cuentaB), origen),
    ).rejects.toMatchObject({
      status: HttpStatus.UNAUTHORIZED,
    });

    const restringido = await control.estaRestringido(
      identificacion.identificarCuenta(cuentaB),
      identificacion.identificarOrigen(origen),
    );

    expect(restringido).toBe(false);
  });

  it("conserva cinco reservas cuando un login simultaneo tiene exito", async () => {
    const cuenta = "prueba_login_concurrente_760";
    const origenPrueba = "origen_concurrente_760";

    const identificadorCuenta = identificacion.identificarCuenta(cuenta);

    const identificadorOrigen = identificacion.identificarOrigen(origenPrueba);

    const hash = await argon2.hash("clave_correcta_760", {
      timeCost: 1,
      memoryCost: 4096,
    });

    const consultasUsuario = jest.fn().mockResolvedValue({
      id_usuario: "900760",
      id_empleado: "900760",
      nombre_usuario: cuenta,
      contrasena_hash: hash,
      activo: true,
      debe_cambiar_contrasena: false,
    });

    const consultarEmpleado = jest.fn().mockResolvedValue({
      id_empleado: "900760",
      rol_id: "5",
    });

    const consultarRol = jest.fn().mockResolvedValue({
      id_rol: "5",
      tipo_rol: "trabajador_prueba",
      id_area: null,
    });

    const firmarJwt = jest.fn().mockResolvedValue("jwt-760");

    const registrarSesion = jest.fn().mockResolvedValue([]);

    const transaccion = jest.fn(async (operacion) =>
      operacion({ query: registrarSesion }),
    );

    const loginReal = new SeguridadService(
      { findOne: consultasUsuario } as never,
      { findOne: consultarEmpleado } as never,
      { findOne: consultarRol } as never,
      { signAsync: firmarJwt } as never,
      { transaction: transaccion } as never,
      control,
      identificacion,
      {
        generarToken: jest.fn(() => "a".repeat(64)),
        generarHash: jest.fn(() => "b".repeat(64)),
      } as never,
    );

    try {
      const solicitudes = [
        loginReal.login(
          {
            nombre_usuario: cuenta,
            contrasena: "clave_correcta_760",
          },
          origenPrueba,
        ),

        ...Array.from({ length: 4 }, () =>
          loginReal.login(
            {
              nombre_usuario: cuenta,
              contrasena: "clave_incorrecta",
            },
            origenPrueba,
          ),
        ),
      ];

      const resultados = await Promise.allSettled(solicitudes);

      const exitosos = resultados.filter(
        (resultado) => resultado.status === "fulfilled",
      );

      const rechazados = resultados.filter(
        (resultado) => resultado.status === "rejected",
      );

      expect(exitosos).toHaveLength(1);
      expect(rechazados).toHaveLength(4);

      expect(
        resultados[0].status === "fulfilled" &&
          resultados[0].value.access_token,
      ).toBe("jwt-760");

      expect(
        rechazados.every(
          (resultado) =>
            resultado.status === "rejected" &&
            resultado.reason.status === HttpStatus.UNAUTHORIZED,
        ),
      ).toBe(true);

      expect(consultasUsuario).toHaveBeenCalledTimes(5);
      expect(transaccion).toHaveBeenCalledTimes(1);
      expect(registrarSesion).toHaveBeenCalledTimes(1);
      expect(firmarJwt).toHaveBeenCalledTimes(1);

      const filas: Array<{ intentos_fallidos: number }> = await db.query(
        `
          SELECT intentos_fallidos
          FROM new_horizons.intentos_autenticacion
          WHERE identificador_cuenta = $1
            AND identificador_origen = $2
          `,
        [identificadorCuenta, identificadorOrigen],
      );

      expect(filas).toHaveLength(1);
      expect(Number(filas[0].intentos_fallidos)).toBe(5);

      // La sexta solicitud no debe consultar al usuario.
      await expect(
        loginReal.login(
          {
            nombre_usuario: cuenta,
            contrasena: "clave_incorrecta",
          },
          origenPrueba,
        ),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
      });

      expect(consultasUsuario).toHaveBeenCalledTimes(5);
    } finally {
      await control.limpiarIntentos(identificadorCuenta, identificadorOrigen);
    }
  });
});
