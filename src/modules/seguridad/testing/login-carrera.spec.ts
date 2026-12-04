import { SeguridadService } from "../seguridad.service";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
}));

describe("Seguridad - Concurrencia del login", () => {
  it("limita a cinco las consultas simultáneas del mismo usuario", async () => {
    let consultas = 0;
    let intentos = 0;

    const usuarios = {
      findOne: jest.fn(async () => {
        consultas++;

        await new Promise((resolver) => setTimeout(resolver, 25));

        return null;
      }),
    };

    const control = {
      reservarIntento: jest.fn(async () => {
        if (intentos >= 5) {
          return { admitido: false, intentos: 5 };
        }

        intentos++;

        return {
          admitido: true,
          intentos,
        };
      }),

      limpiarIntentos: jest.fn(),
    };

    const identificacion = {
      identificarCuenta: jest.fn(() => "cuenta_prueba"),
      identificarOrigen: jest.fn(() => "origen_prueba"),
    };

    const servicio = new SeguridadService(
      usuarios as never,
      { findOne: jest.fn() } as never,
      { findOne: jest.fn() } as never,
      { signAsync: jest.fn() } as never,
      { transaction: jest.fn() } as never,
      control as never,
      identificacion as never,
      {
        generarToken: jest.fn(() => "a".repeat(64)),
        generarHash: jest.fn(() => "b".repeat(64)),
      } as never,
    );

    const resultados = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        servicio.login(
          {
            nombre_usuario: "usuario_prueba",
            contrasena: "incorrecta",
          },
          "192.0.2.10",
        ),
      ),
    );

    expect(resultados).toHaveLength(10);

    expect(
      resultados.every((resultado) => resultado.status === "rejected"),
    ).toBe(true);

    // Requisitos de seguridad que todavía debemos implementar.
    expect(consultas).toBeLessThanOrEqual(5);

    expect(control.reservarIntento).toHaveBeenCalledTimes(10);
  });
});
