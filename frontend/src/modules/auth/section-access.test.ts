import { describe, expect, it } from "vitest";
import { canOpenSection } from "./section-access";

describe("acceso a movimientos de Albergue", () => {
  it("requiere lectura de movimientos y acceso a estancias", () => {
    const permissions = new Set(["gestionar:estancias_albergue", "consultar:movimientos_albergue"]);
    const can = (action: string, resource: string) => permissions.has(`${action}:${resource}`);
    expect(canOpenSection(can, "movimientos")).toBe(true);
    permissions.delete("consultar:movimientos_albergue");
    expect(canOpenSection(can, "movimientos")).toBe(false);
    permissions.add("consultar:movimientos_albergue");
    permissions.delete("gestionar:estancias_albergue");
    expect(canOpenSection(can, "movimientos")).toBe(false);
  });
});
