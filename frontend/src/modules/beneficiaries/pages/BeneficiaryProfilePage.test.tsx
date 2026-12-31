import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  createBeneficiaryChild: vi.fn(),
  deactivateBeneficiary: vi.fn(),
  getBeneficiary: vi.fn(),
  getRestrictedNarratives: vi.fn(),
  listBeneficiaryChildren: vi.fn(),
  reactivateBeneficiary: vi.fn(),
}));
const authMocks = vi.hoisted(() => ({ useCan: vi.fn() }));
const getAdmissionSummary = vi.hoisted(() => vi.fn());

vi.mock("../api/beneficiaries-api", () => apiMocks);
vi.mock("@/modules/admission/api/admission-api", () => ({ getAdmissionSummary }));
vi.mock("@/modules/auth/AuthContext", () => ({
  ...authMocks, useAuth: () => ({ can: authMocks.useCan, permissionsLoading: false }),
}));

import { BeneficiaryProfilePage } from "./BeneficiaryProfilePage";

function profile(active: boolean) {
  return {
    id: "10",
    nombre: "Beneficiaria sintética",
    cuiEnmascarado: "CUI sintético",
    version: 1,
    expediente: {
      id: "20",
      activo: active,
      version: 4,
      motivoInactivacion: active ? null : "Motivo sintético",
    },
    fichaInicial: null,
  };
}

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/beneficiarias/10"]}>
        <Routes>
          <Route
            path="/beneficiarias/:id"
            element={<BeneficiaryProfilePage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BeneficiaryProfilePage", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("enlaza el borrador propio que devuelve la consulta autorizada del expediente", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    authMocks.useCan.mockImplementation((action, resource) => action === "crear" && resource === "ficha_inicial");
    getAdmissionSummary.mockResolvedValue({ data: { id: "23", estado: "BORRADOR" } });

    renderPage();

    expect(await screen.findByRole("link", { name: "Continuar ficha inicial" })).toHaveAttribute("href", "/fichas/23");
    expect(getAdmissionSummary).toHaveBeenCalledWith("10", expect.any(AbortSignal));
  });

  it("omite el enlace cuando la cuenta con capacidad de captura no tiene ficha propia en el expediente", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    authMocks.useCan.mockImplementation((action, resource) => action === "crear" && resource === "ficha_inicial");
    getAdmissionSummary.mockResolvedValue({ data: null });

    renderPage();

    await screen.findByText("Este expediente todavía no tiene una ficha inicial disponible.");
    expect(screen.queryByRole("link", { name: "Continuar ficha inicial" })).not.toBeInTheDocument();
  });

  it("A.1 inactiva el expediente con versión y motivo si tiene capacidad", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    apiMocks.listBeneficiaryChildren.mockResolvedValue({ data: [] });
    apiMocks.deactivateBeneficiary.mockResolvedValue({
      data: { id: "20", activo: false, version: 5 },
    });
    authMocks.useCan.mockImplementation(
      (action: string, resource: string) =>
        action === "inactivar" && resource === "expedientes",
    );
    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "Inactivar expediente" }),
    );
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Duplicado sintético" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar inactivación" }),
    );

    await waitFor(() =>
      expect(apiMocks.deactivateBeneficiary).toHaveBeenCalledWith("10", {
        version: 4,
        motivo: "Duplicado sintético",
      }),
    );
  });

  it("A.1 reactiva expedientes inactivos solo con la capacidad correspondiente", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(false));
    apiMocks.listBeneficiaryChildren.mockResolvedValue({ data: [] });
    apiMocks.reactivateBeneficiary.mockResolvedValue({
      data: { id: "20", activo: true, version: 5 },
    });
    authMocks.useCan.mockImplementation(
      (action: string, resource: string) =>
        action === "restaurar" && resource === "expedientes",
    );
    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "Reactivar expediente" }),
    );
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Corrección sintética" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar reactivación" }),
    );

    await waitFor(() =>
      expect(apiMocks.reactivateBeneficiary).toHaveBeenCalledWith("10", {
        version: 4,
        motivo: "Corrección sintética",
      }),
    );
  });

  it("A.1 no presenta cambios de estado sin capacidad", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    apiMocks.listBeneficiaryChildren.mockResolvedValue({ data: [] });
    authMocks.useCan.mockReturnValue(false);
    renderPage();

    await screen.findByRole("heading", { name: "Beneficiaria sintética" });
    expect(
      screen.queryByRole("button", { name: /Inactivar expediente/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Reactivar expediente/ }),
    ).not.toBeInTheDocument();
  });

  it("muestra el área autorizada y evita consultar datos infantiles sin permiso", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    authMocks.useCan.mockImplementation(
      (action, resource) => action === "consultar" &&
        ["perfil_compartido", "fichas_medicas", "documentos_medicos"].includes(resource),
    );
    renderPage();

    expect(await screen.findByRole("link", { name: "Abrir Medicina" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Abrir Medicina infantil" })).toHaveAttribute(
      "href", "/beneficiarias/10/medicina-infantil",
    );
    expect(screen.getByRole("link", { name: "Documentos" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Abrir Psicología" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Abrir Psicología infantil" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Hijas e hijos vinculados" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar hija o hijo" })).not.toBeInTheDocument();
    expect(apiMocks.listBeneficiaryChildren).not.toHaveBeenCalled();
  });

  it.each([
    ["Medicina", "Psicología", "medicina-infantil"],
    ["Psicología", "Medicina", "psicologia-infantil"],
  ])("ofrece el historial infantil de %s sin consultar el listado de hijas e hijos", async (area, otraArea, ruta) => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    authMocks.useCan.mockImplementation(
      (action, resource, scope) => action === "consultar" &&
        (resource === "perfil_compartido" || (resource === "fichas_area" && scope === area)),
    );
    renderPage();

    expect(await screen.findByRole("link", { name: `Abrir ${area} infantil` })).toHaveAttribute(
      "href", `/beneficiarias/10/${ruta}`,
    );
    expect(screen.queryByRole("link", { name: `Abrir ${otraArea} infantil` })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Hijas e hijos vinculados" })).not.toBeInTheDocument();
    expect(apiMocks.listBeneficiaryChildren).not.toHaveBeenCalled();
  });

  it("solo muestra Guardería entre las áreas y conserva el acceso a Ficha Inicial", async () => {
    apiMocks.getBeneficiary.mockResolvedValue(profile(true));
    getAdmissionSummary.mockResolvedValue({ data: { id: "23", estado: "BORRADOR" } });
    authMocks.useCan.mockImplementation((action, resource, area) =>
      (action === "consultar" && resource === "perfil_compartido") ||
      (action === "crear" && resource === "ficha_inicial") ||
      (action === "consultar" && resource === "fichas_area" && area === "Guardería"),
    );
    renderPage();

    expect(await screen.findByRole("link", { name: "Guardería" })).toHaveAttribute("href", "/beneficiarias/10/guarderia");
    expect(await screen.findByRole("link", { name: "Continuar ficha inicial" })).toBeVisible();
    for (const name of ["Trabajo Social", "Legal", "Referencias", "Abrir Medicina", "Abrir Medicina infantil", "Abrir Psicología", "Abrir Psicología infantil"]) {
      expect(screen.queryByRole("link", { name })).not.toBeInTheDocument();
    }
  });
});
