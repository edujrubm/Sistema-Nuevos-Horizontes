import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  createTemporaryExit: vi.fn(),
  listPendingTemporaryExits: vi.fn(),
  listAllActiveStays: vi.fn(),
  registerShelterReturn: vi.fn(),
}));

vi.mock("../api/albergue-api", () => apiMocks);
const auth = vi.hoisted(() => ({ can: vi.fn() }));
vi.mock("@/modules/auth/AuthContext", () => ({ useAuth: () => auth }));

import { ShelterMovementsPage } from "./ShelterMovementsPage";

function renderPage() {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <MemoryRouter>
        <ShelterMovementsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ShelterMovementsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.can.mockReturnValue(true);
    apiMocks.listAllActiveStays.mockResolvedValue({
      datos: [
        {
          id: "8",
          beneficiariaId: "16",
          fechaIngreso: "2026-11-09",
          fechaEgreso: null,
          estadoAlbergueId: "1",
          acompanantes: [{ id: "23", nombre: "Hija sintética" }],
        },
      ],
    });
    apiMocks.listPendingTemporaryExits.mockResolvedValue([
      {
        movimientoId: "15",
        estanciaId: "8",
        beneficiariaId: "16",
        beneficiariaNombre: "Beneficiaria sintética",
        fechaSalida: "2026-11-09T16:00:00.000Z",
        destino: "Centro de salud",
        trabajadorAsignado: null,
      },
    ]);
    apiMocks.createTemporaryExit.mockResolvedValue({ id: "15" });
    apiMocks.registerShelterReturn.mockResolvedValue({ id: "15" });
  });

  afterEach(cleanup);

  it("permite consultar retornos sin presentar operaciones de gestión", async () => {
    auth.can.mockReturnValue(false);
    renderPage();
    expect(await screen.findByText("Beneficiaria sintética")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Registrar retorno" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar salida temporal" })).not.toBeInTheDocument();
    expect(apiMocks.listAllActiveStays).not.toHaveBeenCalled();
  });

  it("incluye por defecto a las hijas e hijos en una salida temporal", async () => {
    renderPage();

    await screen.findByRole("option", { name: /Estancia de albergue/ });
    fireEvent.change(
      screen.getByRole("combobox", { name: /estancia activa/i }),
      { target: { value: "8" } },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /destino/i }), {
      target: { value: "Centro de salud" },
    });
    fireEvent.change(
      screen.getByRole("textbox", { name: /Nombre de la persona externa/i }),
      {
        target: { value: "Persona externa sintética" },
      },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar salida temporal" }),
    );

    await waitFor(() =>
      expect(apiMocks.createTemporaryExit).toHaveBeenCalledWith("8", {
        destino: "Centro de salud",
        personaExternaNombre: "Persona externa sintética",
        ninoIds: ["23"],
      }),
    );
  });

  it("envía una cuenta interna sin convertir su identificador en nombre externo", async () => {
    renderPage();
    await screen.findByRole("option", { name: /Estancia de albergue/ });
    fireEvent.change(
      screen.getByRole("combobox", { name: /estancia activa/i }),
      {
        target: { value: "8" },
      },
    );
    fireEvent.change(screen.getByRole("textbox", { name: /destino/i }), {
      target: { value: "Centro de salud" },
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: "Tipo de persona asignada" }),
      {
        target: { value: "interna" },
      },
    );

    const registrar = screen.getByRole("button", {
      name: "Registrar salida temporal",
    });
    expect(registrar).toBeDisabled();
    fireEvent.change(
      screen.getByRole("textbox", { name: /Identificador de cuenta interna/i }),
      {
        target: { value: "9007199254740993" },
      },
    );
    fireEvent.click(registrar);
    await waitFor(() =>
      expect(apiMocks.createTemporaryExit).toHaveBeenCalledWith("8", {
        destino: "Centro de salud",
        usuarioAsignadoId: "9007199254740993",
        ninoIds: ["23"],
      }),
    );
  });

  it("descarta el destino y la asignación al cambiar de estancia", async () => {
    apiMocks.listAllActiveStays.mockResolvedValue({
      datos: [
        { id: "8", beneficiariaNombre: "Primera persona sintética" },
        { id: "9", beneficiariaNombre: "Segunda persona sintética" },
      ],
    });
    renderPage();
    await screen.findByRole("option", { name: /segunda persona sintética/i });

    const stay = screen.getByRole("combobox", { name: /estancia activa/i });
    const destination = screen.getByRole("textbox", { name: /destino/i });
    const assignment = screen.getByRole("combobox", {
      name: "Tipo de persona asignada",
    });
    const submit = screen.getByRole("button", {
      name: "Registrar salida temporal",
    });

    fireEvent.change(stay, { target: { value: "8" } });
    fireEvent.change(destination, { target: { value: "Destino de prueba" } });
    fireEvent.change(assignment, { target: { value: "interna" } });
    fireEvent.change(
      screen.getByRole("textbox", { name: /identificador de cuenta interna/i }),
      { target: { value: "42" } },
    );
    expect(submit).toBeEnabled();

    fireEvent.change(stay, { target: { value: "9" } });

    expect(destination).toHaveValue("");
    expect(assignment).toHaveValue("externa");
    expect(
      screen.getByRole("textbox", { name: /nombre de la persona externa/i }),
    ).toHaveValue("");
    expect(submit).toBeDisabled();
    expect(apiMocks.createTemporaryExit).not.toHaveBeenCalled();
  });

  it("permite al trabajador confirmar un retorno con su capacidad de registro", async () => {
    auth.can.mockImplementation((action, resource) =>
      action === "registrar" && resource === "movimientos_albergue",
    );
    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "Registrar retorno" }),
    );
    expect(screen.getByText(/confirmarás el retorno/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Registrar salida temporal" })).not.toBeInTheDocument();
    expect(apiMocks.registerShelterReturn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar retorno" }));

    await waitFor(() =>
      expect(apiMocks.registerShelterReturn).toHaveBeenCalledWith("8"),
    );
  });
});
