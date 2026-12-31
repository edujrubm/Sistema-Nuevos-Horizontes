import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { SessionHome } from "./SectionAccess";

const auth = vi.hoisted(() => ({
  session: { user: { role: "coordinador_albergue" } },
  permissionsLoading: false,
  can: vi.fn<(action: string, resource: string) => boolean>(),
}));
vi.mock("./AuthContext", () => ({ useAuth: () => auth }));
afterEach(cleanup);

function renderHome() {
  render(<MemoryRouter initialEntries={["/"]}><Routes>
    <Route path="/" element={<SessionHome />} />
    <Route path="/albergue" element={<p>Panel de Albergue</p>} />
    <Route path="/beneficiarias" element={<p>Beneficiarias</p>} />
  </Routes></MemoryRouter>);
}

describe("inicio de sesión de Albergue", () => {
  it.each(["coordinador_albergue", "trabajador_albergue"])(
    "dirige a %s al panel cuando tiene permiso",
    (role) => {
      auth.session.user.role = role;
      auth.can.mockImplementation((action, resource) =>
        (action === "gestionar" && resource === "estancias_albergue") ||
        (action === "consultar" && resource === "perfil_compartido"));
      renderHome();
      expect(screen.getByText("Panel de Albergue")).toBeVisible();
    },
  );
  it("no concede acceso por el nombre del rol", () => {
    auth.session.user.role = "trabajador_albergue";
    auth.can.mockImplementation((action, resource) =>
      action === "consultar" && resource === "perfil_compartido");
    renderHome();
    expect(screen.getByText("Beneficiarias")).toBeVisible();
  });
});
