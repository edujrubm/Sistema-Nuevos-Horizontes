import { describe, expect, it } from "vitest";
import { hasPermission } from "./permissions";

describe("capacidades de sesión", () => {
  it("deniega mientras no existan capacidades", () => {
    expect(hasPermission([], "consultar", "ficha_inicial")).toBe(false);
  });
  it("no transforma consulta en edición ni extiende el recurso", () => {
    const permissions = [{ accion: "consultar", recurso: "reportes_institucionales" }];
    expect(hasPermission(permissions, "consultar", "reportes_institucionales")).toBe(true);
    expect(hasPermission(permissions, "editar", "reportes_institucionales")).toBe(false);
    expect(hasPermission(permissions, "consultar", "expediente_completo")).toBe(false);
  });
});
