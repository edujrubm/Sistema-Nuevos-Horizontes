import type { INestApplication } from "@nestjs/common";
import { MetadataScanner, ModulesContainer, Reflector } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { PUBLICO_KEY } from "./modules/seguridad/decorators/publico.decorator";
import {
  REQUIERE_PERMISO_KEY,
  type PermisoRequerido,
} from "./modules/seguridad/decorators/requiere-permiso.decorator";
import { SOLO_SESION_KEY } from "./modules/seguridad/decorators/solo-sesion.decorator";

const ESQUEMA_JWT = "bearer";
const METODOS_HTTP = [
  "get", "post", "put", "patch", "delete", "head", "options", "trace", "query",
] as const;

/** Lee las mismas declaraciones que los guards para mantener vigente el inventario. */
function consultarAccesos(app: INestApplication) {
  const accesos = new Map<string, { publico: boolean; descripcion: string }>();
  const scanner = new MetadataScanner();
  const reflector = app.get(Reflector);

  for (const modulo of app.get(ModulesContainer).values()) {
    for (const { metatype } of modulo.controllers.values()) {
      if (!metatype) continue;
      for (const nombre of scanner.getAllMethodNames(metatype.prototype)) {
        const destinos = [metatype.prototype[nombre], metatype];
        const permiso = reflector.getAllAndOverride<PermisoRequerido>(
          REQUIERE_PERMISO_KEY, destinos,
        );
        const publico = !permiso && !!reflector.getAllAndOverride<boolean>(
          PUBLICO_KEY, destinos,
        );
        const soloSesion = reflector.getAllAndOverride<boolean>(
          SOLO_SESION_KEY, destinos,
        );
        const descripcion = permiso
          ? `Requiere sesión y la capacidad \`${permiso.permiso}:${permiso.recurso}\`${permiso.permisoAlternativo ? ` o \`${permiso.permisoAlternativo}:${permiso.recurso}\`` : ""}. Pueden aplicar controles del servicio.`
          : publico
            ? "Ruta pública. La operación puede exigir su propia credencial."
            : soloSesion
              ? "Requiere sesión. El servicio puede verificar permisos, ámbito y expediente."
              : "Denegada por el guard global con una sesión válida mientras no tenga una política declarada.";
        accesos.set(`${metatype.name}_${nombre}`, { publico, descripcion });
      }
    }
  }
  return accesos;
}

export function crearDocumentoApi(app: INestApplication) {
  const accesos = consultarAccesos(app);
  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle("Nuevos Horizontes")
      .setVersion("1.0")
      .setDescription(
        "Inventario de rutas del servidor local. Para probar rutas autenticadas, inicia sesión en `/api/seguridad/login` y pega el valor de `access_token` en **Authorize**.",
      )
      .addBearerAuth({ type: "http", scheme: "bearer", bearerFormat: "JWT" }, ESQUEMA_JWT)
      .build(),
  );

  for (const rutas of Object.values(documento.paths)) {
    for (const metodo of METODOS_HTTP) {
      const operacion = rutas[metodo];
      if (!operacion?.operationId) continue;
      const acceso = accesos.get(operacion.operationId);
      if (!acceso) continue;
      operacion.security = acceso.publico ? [] : [{ [ESQUEMA_JWT]: [] }];
      operacion.description = [operacion.description, `**Acceso.** ${acceso.descripcion}`]
        .filter(Boolean)
        .join("\n\n");
    }
  }
  return documento;
}
