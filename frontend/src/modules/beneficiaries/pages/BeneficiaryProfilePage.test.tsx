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

vi.mock("../api/beneficiaries-api", () => apiMocks);
vi.mock("@/modules/auth/AuthContext", () => authMocks);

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
});
