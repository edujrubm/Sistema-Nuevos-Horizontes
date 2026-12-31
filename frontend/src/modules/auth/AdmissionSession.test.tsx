import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { AppProviders } from "@/app/providers/AppProviders";
import { AdmissionWizardPage } from "@/modules/admission/pages/AdmissionWizardPage";
import { apiRequest } from "@/shared/api/http-client";
import { AuthProvider } from "./AuthContext";
import { LoginPage } from "./LoginPage";
import { RequireAuth } from "./RequireAuth";
import { RequireSection } from "./SectionAccess";
import { currentAccessToken, writeAuthSession } from "./auth-storage";

const user = {
  id: "1", username: "qa.secretaria", employeeId: "2",
  employeeName: "Cuenta sintética", roleId: "3", role: "secretaria", areaId: null,
};

function storeSession(expiresAt: number) {
  writeAuthSession({
    accessToken: "anterior", expiresAt, mustChangePassword: false, user,
  });
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const unauthorized = () => json({
  codigo: "AUTENTICACION_REQUERIDA", mensaje: "Inicia sesión para continuar.",
  errores: [], idSolicitud: "SOL-sesion-sintetica",
}, 401);

const profile = {
  usuario: {
    id_usuario: "1", id_empleado: "2", id_rol: "3", tipo_rol: "secretaria",
    id_area: null, id_sesion: "sesion-sintetica",
  },
};
const capabilities = { capacidades: [{ accion: "crear", recurso: "ficha_inicial" }], alcance: "ROL_PRINCIPAL" };

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it("pide iniciar sesión al vencer, vuelve al último borrador y tolera el 401 anterior", async () => {
  const now = Date.now();
  storeSession(now + 60_000);
  const clock = vi.spyOn(Date, "now");
  window.scrollTo = vi.fn();
  let answerOldRequest!: (response: Response) => void;
  const oldRequest = new Promise<Response>((resolve) => { answerOldRequest = resolve; });
  const draft = {
    data: {
      id: "42", expedienteId: "7", correlativo: "FICHA-SINTETICA",
      estado: "BORRADOR", version: 4, hijos: [],
      secciones: [{
        id: "21", seccion: "identificacion",
        contenido: {
          observacionesIdentificacion: "Última observación guardada", sexoDeclarado: "F",
          nacionalidadDeclarada: "Guatemalteca",
        },
      }],
    },
  };
  const fetcher = vi.fn(async (url: string, options: RequestInit) => {
    const authorization = new Headers(options.headers).get("Authorization");
    if (url.endsWith("/consulta-anterior")) return oldRequest;
    if (url.endsWith("/seguridad/capacidades")) return json(capabilities);
    if (url.endsWith("/seguridad/perfil")) return json(profile);
    if (url.endsWith("/seguridad/login")) {
      return json({
        access_token: "nueva", expires_in: 900, debe_cambiar_contrasena: false,
        usuario: {
          id_usuario: "1", nombre_usuario: "qa.secretaria",
          empleado: { id_empleado: "2", nombre: "Cuenta sintética" },
          rol: { id_rol: "3", tipo_rol: "secretaria", id_area: null },
        },
      });
    }
    if (url.endsWith("/fichas-iniciales/42") && options.method === "GET")
      return json(draft);
    if (url.endsWith("/fichas-iniciales/42/paginas/identificacion") && !authorization)
      return unauthorized();
    return json({ data: [] });
  });
  vi.stubGlobal("fetch", fetcher);
  render(
    <AppProviders>
      <MemoryRouter initialEntries={["/fichas/42"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/fichas/:id" element={<RequireAuth><RequireSection section="fichas"><AdmissionWizardPage /></RequireSection></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  );

  fireEvent.click(await screen.findByRole("button", { name: /Identificación/ }));
  expect(screen.getByLabelText("Observaciones de identificación")).toHaveValue("Última observación guardada");
  const stale = apiRequest("/consulta-anterior").catch((error: unknown) => error);
  fireEvent.change(screen.getByLabelText("Observaciones de identificación"), {
    target: { value: "Edición pendiente" },
  });

  clock.mockReturnValue(now + 60_001);
  fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));
  expect(await screen.findByText(/Tu sesión terminó. Inicia sesión nuevamente/)).toBeVisible();
  expect(currentAccessToken()).toBeUndefined();

  fireEvent.change(screen.getByLabelText("Usuario *"), { target: { value: "qa.secretaria" } });
  fireEvent.change(screen.getByLabelText("Contraseña *"), { target: { value: "clave-sintetica" } });
  fireEvent.click(screen.getByRole("button", { name: "Ingresar" }));

  fireEvent.click(await screen.findByRole("button", { name: /Identificación/ }));
  expect(screen.getByLabelText("Observaciones de identificación")).toHaveValue("Última observación guardada");
  expect(fetcher.mock.calls.some(([url, options]) =>
    url.endsWith("/fichas-iniciales/42") &&
    new Headers(options.headers).get("Authorization") === "Bearer nueva",
  )).toBe(true);

  await act(async () => {
    answerOldRequest(unauthorized());
    expect(await stale).toMatchObject({ body: { estado: 401 } });
  });
  expect(currentAccessToken()).toBe("nueva");
  expect(screen.getByRole("heading", { name: "Ficha inicial" })).toBeVisible();
  expect(screen.queryByRole("heading", { name: "Iniciar sesión" })).not.toBeInTheDocument();
});

it("avisa por sí solo al vencer una sesión abierta sin nuevas solicitudes", async () => {
  vi.useFakeTimers();
  storeSession(Date.now() + 1_000);
  const fetcher = vi.fn(async (url: string) =>
    json(url.endsWith("/seguridad/perfil") ? profile : capabilities),
  );
  vi.stubGlobal("fetch", fetcher);
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={["/fichas/42"]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/fichas/42" element={<RequireAuth><p>Borrador abierto</p></RequireAuth>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );

  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  expect(screen.getByText("Borrador abierto")).toBeVisible();
  const requests = fetcher.mock.calls.length;

  await act(async () => { await vi.advanceTimersByTimeAsync(1_000); });
  expect(screen.getByText(/Tu sesión terminó. Inicia sesión nuevamente/)).toBeVisible();
  expect(fetcher).toHaveBeenCalledTimes(requests);
});
