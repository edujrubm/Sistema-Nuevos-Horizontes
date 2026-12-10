const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const nombreAnterior = new RegExp("persona" + "[ _-]?3|\\bp" + "3(?:[_-]|\\b)", "i");

function archivos(relative) {
  const absolute = path.join(root, relative);
  if (fs.statSync(absolute).isFile()) return [relative];
  return fs.readdirSync(absolute).flatMap((name) => archivos(path.join(relative, name)));
}

test("Los módulos activos y sus herramientas usan nombres de dominio", () => {
  const rutas = ["src", "frontend/src", "scripts", "test", "postman", "database/migrations", "package.json", ".env.example"]
    .flatMap(archivos);
  const fallos = [];
  for (const relative of rutas) {
    if (nombreAnterior.test(relative)) fallos.push(relative);
    // El manifiesto conserva identidades anteriores sólo para impedir reaplicaciones.
    if (relative.replaceAll(path.sep, "/") === "database/migrations/manifest.json") continue;
    if (!/\.(?:ts|tsx|cjs|json|md|ps1|sql|css)$|\.env\.example$/.test(relative)) continue;
    if (nombreAnterior.test(fs.readFileSync(path.join(root, relative), "utf8"))) fallos.push(relative);
  }
  assert.deepEqual(fallos, [], "Se encontró una dependencia de la agrupación anterior.");
});

test("La infraestructura de formularios no importa repositorios privados de Legal o Social", () => {
  for (const relative of archivos("src/modules/formularios/shared")) {
    if (!relative.endsWith(".ts")) continue;
    const text = fs.readFileSync(path.join(root, relative), "utf8");
    assert.doesNotMatch(text, /(?:from|import\()\s*["'][^"']*\.\.\/(?:legal|social)\//, relative);
  }
});

test("Los controladores de dominio están cubiertos por el guard global de sesión", () => {
  require("reflect-metadata");
  const { MODULE_METADATA } = require("@nestjs/common/constants");
  const { APP_GUARD } = require("@nestjs/core");
  const { JwtAuthGuard } = require("../dist/modules/seguridad/guards/jwt-auth.guard");
  const { SeguridadModule } = require("../dist/modules/seguridad/seguridad.module");
  const { DomainModule } = require("../dist/modules/domain.module");

  const providers = Reflect.getMetadata(MODULE_METADATA.PROVIDERS, SeguridadModule) ?? [];
  assert.ok(
    providers.some((provider) => provider.provide === APP_GUARD && provider.useExisting === JwtAuthGuard),
    "SeguridadModule debe registrar JwtAuthGuard como guard global",
  );

  const imports = Reflect.getMetadata(MODULE_METADATA.IMPORTS, DomainModule) ?? [];
  assert.ok(imports.includes(SeguridadModule), "DomainModule debe cargar SeguridadModule");
});
