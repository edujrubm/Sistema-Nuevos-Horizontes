import { MODULE_METADATA } from "@nestjs/common/constants";
import { APP_GUARD } from "@nestjs/core";
import { SeguridadModule } from "./seguridad.module";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { PermisosGuard } from "./guards/permisos.guard";
import { SeguridadController } from "./seguridad.controller";
import { PUBLICO_KEY } from "./decorators/publico.decorator";
import { SOLO_SESION_KEY } from "./decorators/solo-sesion.decorator";

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtService {},
  JwtModule: { registerAsync: () => ({ module: class JwtModule {} }) },
}));

jest.mock("@nestjs/swagger", () => ({
  ApiBody: () => () => {},
  ApiTags: () => () => {},
}));

describe("Seguridad global", () => {
  it("registra autenticación antes de autorización para todas las rutas Nest", () => {
    const providers = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, SeguridadModule) as Array<{ provide?: unknown; useExisting?: unknown }>;
    const guards = providers.filter((provider) => provider.provide === APP_GUARD);
    expect(guards.map((guard) => guard.useExisting)).toEqual([JwtAuthGuard, PermisosGuard]);
  });

  it("limita las excepciones públicas a los cinco flujos autorizados", () => {
    const prototype = SeguridadController.prototype;
    const metodos = Object.getOwnPropertyNames(prototype).filter((nombre) => nombre !== "constructor");
    const publicos = metodos.filter((nombre) => Reflect.getMetadata(PUBLICO_KEY, Object.getOwnPropertyDescriptor(prototype, nombre)!.value));
    expect(publicos.sort()).toEqual([
      "confirmarVerificacionCorreo", "solicitarRecuperacion", "restablecerContrasena", "login", "renovarToken",
    ].sort());
  });

  it("limita las rutas de solo sesión a operaciones de la cuenta propia", () => {
    const prototype = SeguridadController.prototype;
    const metodos = Object.getOwnPropertyNames(prototype).filter((nombre) => nombre !== "constructor");
    const propios = metodos.filter((nombre) => Reflect.getMetadata(SOLO_SESION_KEY, Object.getOwnPropertyDescriptor(prototype, nombre)!.value));
    expect(propios.sort()).toEqual([
      "solicitarVerificacionCorreo", "obtenerPerfil", "logout", "cambiarContrasena", "obtenerCapacidades",
    ].sort());
  });
});
