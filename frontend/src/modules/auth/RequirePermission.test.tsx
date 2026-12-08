import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RequirePermission } from "./RequirePermission";

const auth = vi.hoisted(() => ({ can: vi.fn(), permissionsLoading: false }));
vi.mock("./AuthContext", () => ({ useAuth: () => auth }));
afterEach(cleanup);

describe("acceso por permiso", () => {
  it("oculta contenido cuando no hay capacidad", () => {
    auth.permissionsLoading = false;
    auth.can.mockReturnValue(false);
    render(<RequirePermission action="consultar" resource="reportes_institucionales"><p>Contenido protegido</p></RequirePermission>);
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });
  it("muestra contenido con la capacidad exacta", () => {
    auth.permissionsLoading = false;
    auth.can.mockReturnValue(true);
    render(<RequirePermission action="consultar" resource="reportes_institucionales"><p>Contenido protegido</p></RequirePermission>);
    expect(screen.getByText("Contenido protegido")).toBeVisible();
    expect(auth.can).toHaveBeenCalledWith("consultar", "reportes_institucionales");
  });
  it("espera a cargar permisos sin mostrar contenido", () => {
    auth.permissionsLoading = true;
    render(<RequirePermission action="consultar" resource="reportes_institucionales"><p>Contenido protegido</p></RequirePermission>);
    expect(screen.getByRole("status")).toBeVisible();
    expect(screen.queryByText("Contenido protegido")).not.toBeInTheDocument();
  });
});
