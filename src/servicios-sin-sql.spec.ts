import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

function archivosSinPersistencia(directorio: string): string[] {
  return readdirSync(directorio, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(directorio, entrada.name);
    if (entrada.isDirectory()) return archivosSinPersistencia(ruta);
    return entrada.name.endsWith(".service.ts") ||
      entrada.name.endsWith(".controller.ts") ||
      entrada.name.endsWith(".guard.ts")
      ? [ruta]
      : [];
  });
}

describe("arquitectura de servicios", () => {
  it("mantiene SQL y APIs de persistencia fuera de servicios no pertenecientes a Seguridad", () => {
    const servicios = archivosSinPersistencia(
      join(process.cwd(), "src", "modules"),
    );

    for (const ruta of servicios) {
      const fuente = readFileSync(ruta, "utf8");
      expect(fuente).not.toMatch(/\.query\s*\(/);
      expect(fuente).not.toMatch(/\.createQueryBuilder\s*\(/);
      expect(fuente).not.toMatch(/\.getRepository\s*\(/);
    }
  });
});
