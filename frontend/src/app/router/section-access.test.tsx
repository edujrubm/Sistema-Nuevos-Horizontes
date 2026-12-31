import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { AppProviders } from "@/app/providers/AppProviders";
import { currentAccessToken, writeAuthSession } from "@/modules/auth/auth-storage";
import { appRoutes } from "./router";

vi.mock("@/modules/reportes/ReportsPage", () => ({
  ReportsPage: () => <h1>Reportes disponibles</h1>,
}));
vi.mock("@/modules/beneficiaries/pages/BeneficiariesPage", () => ({
  BeneficiariesPage: () => <h1>Listado autorizado</h1>,
}));

type Capability = { accion: string; recurso: string; area?: string };
const admin: Capability[] = [
  { accion: "consultar", recurso: "reportes_institucionales" },
  { accion: "inactivar", recurso: "expedientes" },
];
const secretaria: Capability[] = [
  { accion: "consultar", recurso: "perfil_compartido" },
  { accion: "crear", recurso: "ficha_inicial" },
];
const coordinacionGuarderia: Capability[] = [
  ...secretaria,
  { accion: "confirmar", recurso: "ficha_inicial" },
  { accion: "consultar", recurso: "fichas_area", area: "Guardería" },
  { accion: "inscribir", recurso: "datos_infantiles" },
];

function open(path: string, role: string, capacidades: Capability[], authenticated = true, logout?: Promise<Response>) {
  if (authenticated) writeAuthSession({
    accessToken: "sesion-sintetica",
    expiresAt: Date.now() + 60_000,
    mustChangePassword: false,
    user: {
      id: "1",
      username: "cuenta",
      employeeId: "2",
      employeeName: "Cuenta sintética",
      roleId: "3",
      role,
      areaId: null,
    },
  });
  const fetcher = vi.fn(async (url: string, _options: RequestInit) => {
    if (url.endsWith("/logout") && logout) return logout;
    if (url.endsWith("/login"))
      return new Response(JSON.stringify({
        access_token: "sesion-nueva",
        expires_in: 60,
        debe_cambiar_contrasena: false,
        usuario: {
          id_usuario: "1",
          nombre_usuario: "cuenta",
          empleado: { id_empleado: "2", nombre: "Cuenta sintética" },
          rol: { id_rol: "3", tipo_rol: role, id_area: null },
        },
      }));
    if (url.includes("/fichas-iniciales?estado=CONFIRMADA"))
      return new Response(JSON.stringify({ data: [
        { id: "1", nombreBeneficiaria: "Persona sintética A", documentoIdentificacion: { tipo: "DPI_CUI", numero: "0000000099001" } },
        { id: "2", nombreBeneficiaria: "Persona sintética B", documentoIdentificacion: { tipo: "PASAPORTE", numero: "QA-PAS-001" } },
        { id: "3", nombreBeneficiaria: "Persona sintética C", documentoIdentificacion: null },
        { id: "4", nombreBeneficiaria: "Persona sintética D", documentoIdentificacion: { tipo: "OTRO", numero: "QA-DOC-004" } },
      ], page: { hasMore: false } }));
    if (url.endsWith("/capacidades"))
      return new Response(JSON.stringify({ capacidades }));
    if (url.endsWith("/api/v1/beneficiarias/10"))
      return new Response(JSON.stringify({ data: { id: "10", nombre: "Persona sintética" } }));
    if (url.endsWith("/perfil"))
      return new Response(
        JSON.stringify({
          usuario: {
            id_usuario: "1",
            id_empleado: "2",
            id_rol: "3",
            tipo_rol: role,
            id_area: null,
          },
        }),
      );
    throw new Error("La pantalla protegida no debe solicitar datos");
  });
  vi.stubGlobal("fetch", fetcher);
  const router = createMemoryRouter(appRoutes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { router, fetcher };
}

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it("envía Administración a Reportes y oculta Beneficiarias y captura", async () => {
  const { router } = open("/", "administrador_general", admin);
  await screen.findByRole("heading", { name: "Reportes disponibles" });
  const sidebar = within(
    screen.getByRole("complementary", { name: "Navegación principal" }),
  );
  expect(
    sidebar.getByRole("link", { name: "Reportes institucionales" }),
  ).toBeVisible();
  expect(
    sidebar.queryByRole("link", { name: "Beneficiarias" }),
  ).not.toBeInTheDocument();
  expect(
    sidebar.queryByRole("link", { name: "Nueva ficha inicial" }),
  ).not.toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/reportes");
});

it.each(["/beneficiarias", "/fichas/nueva", "/fichas/borradores", "/fichas/confirmadas"])(
  "impide cargar la pantalla de Administración por URL directa %s",
  async (path) => {
    const { fetcher } = open(path, "administrador_general", admin);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No tienes permiso",
    );
    expect(
      fetcher.mock.calls.every(([url]) => url.includes("/seguridad/")),
    ).toBe(true);
  },
);

it("conserva Beneficiarias y las entradas de Admisión para Secretaría", async () => {
  open("/", "secretaria", secretaria);
  await screen.findByRole("heading", { name: "Listado autorizado" });
  const sidebar = within(
    screen.getByRole("complementary", { name: "Navegación principal" }),
  );
  expect(sidebar.getByRole("link", { name: "Beneficiarias" })).toBeVisible();
  expect(
    sidebar.getByRole("link", { name: "Nueva ficha inicial" }),
  ).toBeVisible();
  expect(sidebar.getByRole("link", { name: "Fichas confirmadas" })).toBeVisible();
  expect(
    sidebar.queryByRole("link", { name: "Reportes institucionales" }),
  ).not.toBeInTheDocument();
});

it("abre Beneficiarias al ingresar como Coordinación de Guardería con las capacidades de QA", async () => {
  const { router } = open("/", "coordinador_guarderia", coordinacionGuarderia);
  await screen.findByRole("heading", { name: "Listado autorizado" });
  expect(router.state.location.pathname).toBe("/beneficiarias");
  const sidebar = within(screen.getByRole("complementary", { name: "Navegación principal" }));
  expect(sidebar.getByRole("link", { name: "Beneficiarias" })).toBeVisible();
  expect(sidebar.getByRole("link", { name: "Nueva ficha inicial" })).toBeVisible();
  expect(sidebar.getByRole("link", { name: "Borradores" })).toBeVisible();
});

it("cierra de inmediato desde una pantalla secundaria y abre el inicio autorizado al reingresar", async () => {
  let finishLogout!: (response: Response) => void;
  const logout = new Promise<Response>((resolve) => { finishLogout = resolve; });
  const { router, fetcher } = open("/fichas/confirmadas", "coordinador_guarderia", coordinacionGuarderia, true, logout);
  expect(await screen.findByRole("table")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

  expect(await screen.findByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  expect(currentAccessToken()).toBeUndefined();
  expect(router.state.location.state).toBeNull();
  const request = fetcher.mock.calls.find(([url]) => url.endsWith("/logout"));
  expect(new Headers(request?.[1].headers).get("Authorization")).toBe("Bearer sesion-sintetica");

  fireEvent.change(screen.getByLabelText("Usuario *"), { target: { value: "qa.coordinador_guarderia" } });
  fireEvent.change(screen.getByLabelText("Contraseña *"), { target: { value: "sintetica" } });
  fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));
  expect(await screen.findByRole("heading", { name: "Listado autorizado" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/beneficiarias");

  await act(async () => finishLogout(new Response(null, { status: 401 })));
  expect(currentAccessToken()).toBe("sesion-nueva");
  expect(router.state.location.pathname).toBe("/beneficiarias");
});

it("al iniciar sesión desde una ruta de Albergue no autorizada vuelve a Beneficiarias", async () => {
  const { router, fetcher } = open("/albergue/movimientos", "coordinador_guarderia", coordinacionGuarderia, false);
  await screen.findByRole("heading", { name: "Iniciar sesión" });
  fireEvent.change(screen.getByLabelText("Usuario *"), { target: { value: "qa.coordinador_guarderia" } });
  fireEvent.change(screen.getByLabelText("Contraseña *"), { target: { value: "sintetica" } });
  fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

  expect(await screen.findByRole("heading", { name: "Listado autorizado" })).toBeVisible();
  expect(router.state.location.pathname).toBe("/beneficiarias");
  expect(fetcher.mock.calls.every(([url]) => url.includes("/seguridad/"))).toBe(true);
});

it("mantiene el menú autorizado al intentar abrir Albergue después de iniciar sesión", async () => {
  const { fetcher } = open("/albergue", "coordinador_guarderia", coordinacionGuarderia);
  expect(await screen.findByRole("alert")).toHaveTextContent("No tienes permiso");
  const sidebar = within(screen.getByRole("complementary", { name: "Navegación principal" }));
  expect(sidebar.getByRole("link", { name: "Beneficiarias" })).toBeVisible();
  expect(sidebar.queryByRole("link", { name: "Concurrencia" })).not.toBeInTheDocument();
  expect(fetcher.mock.calls.every(([url]) => url.includes("/seguridad/"))).toBe(true);
});

it.each(["social", "legal", "referencias", "medicina", "medicina-infantil", "psicologia", "psicologia-infantil"])(
  "bloquea la ruta %s del expediente para Coordinación de Guardería",
  async (area) => {
    const { fetcher } = open(`/beneficiarias/10/${area}`, "coordinador_guarderia", coordinacionGuarderia);
    expect(await screen.findByRole("alert")).toHaveTextContent("No tienes permiso");
    expect(fetcher.mock.calls.every(([url]) =>
      url.includes("/seguridad/") || url.endsWith("/api/v1/beneficiarias/10"),
    )).toBe(true);
  },
);

it("Médico puede consultar las fichas confirmadas con su nombre y documento cuando aplica", async () => {
  const { fetcher } = open("/fichas/confirmadas", "medico", secretaria);
  expect(await screen.findByRole("heading", { name: "Fichas confirmadas" })).toBeVisible();
  const sidebar = within(screen.getByRole("complementary", { name: "Navegación principal" }));
  expect(sidebar.getByRole("link", { name: "Fichas confirmadas" })).toBeVisible();
  expect(sidebar.getByRole("link", { name: "Nueva ficha inicial" })).toBeVisible();
  expect(sidebar.getByRole("link", { name: "Borradores" })).toBeVisible();
  const confirmadas = await screen.findByRole("table");
  expect(within(confirmadas).getByRole("row", { name: /Persona sintética A.*DPI\/CUI 0000000099001/ })).toBeVisible();
  expect(within(confirmadas).getByRole("row", { name: /Persona sintética B.*Pasaporte QA-PAS-001/ })).toBeVisible();
  expect(within(confirmadas).getByRole("row", { name: /Persona sintética C/ })).not.toHaveTextContent(/DPI\/CUI|Pasaporte|Otro documento/);
  expect(within(confirmadas).getByRole("row", { name: /Persona sintética D.*Otro documento QA-DOC-004/ })).toBeVisible();
  expect(fetcher).toHaveBeenCalledWith(
    expect.stringContaining("/fichas-iniciales?estado=CONFIRMADA"),
    expect.anything(),
  );
});
