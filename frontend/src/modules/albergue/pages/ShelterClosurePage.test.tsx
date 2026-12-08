import { ApiError } from "@/shared/api/api-error";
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
  closeShelterStay: vi.fn(),
  getShelterStay: vi.fn(),
  listAllActiveStays: vi.fn(),
  registerShelterBirth: vi.fn(),
}));
vi.mock("../api/albergue-api", () => apiMocks);
import { ShelterClosurePage } from "./ShelterClosurePage";

function renderPage(mode: "egreso" | "nacimiento" = "egreso") {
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
        <ShelterClosurePage mode={mode} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ShelterClosurePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.listAllActiveStays.mockResolvedValue({
      datos: [
        {
          id: "8",
          beneficiariaId: "16",
          fechaIngreso: "2026-11-09",
          fechaEgreso: null,
          estadoAlbergueId: "1",
        },
        { id: "9", beneficiariaId: "17", fechaEgreso: null },
      ],
    });
    apiMocks.closeShelterStay.mockResolvedValue({ id: "8" });
    apiMocks.registerShelterBirth.mockResolvedValue({ id: "24" });
  });
  afterEach(cleanup);

  it("exige una confirmación explícita antes del egreso", async () => {
    renderPage();
    await screen.findByRole("option", {
      name: /Estancia de albergue.*Expediente #16/,
    });
    fireEvent.change(
      screen.getByRole("combobox", { name: /estancia activa/i }),
      { target: { value: "8" } },
    );
    expect(
      screen.getByRole("button", { name: "Confirmar egreso definitivo" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Motivo del egreso/), {
      target: { value: "Fin de atención" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", { name: /confirmo que deseo/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar egreso definitivo" }),
    );
    await waitFor(() =>
      expect(apiMocks.closeShelterStay).toHaveBeenCalledWith(
        "8",
        "Fin de atención",
      ),
    );
  });

  it("consulta la estancia exacta y no repite un egreso sin respuesta", async () => {
    apiMocks.closeShelterStay.mockRejectedValueOnce(new ApiError({
      estado: 0,
      codigo: "RESPUESTA_NO_RECIBIDA",
      mensaje: "Sin confirmación",
      errores: [],
      idSolicitud: "no-disponible",
    }));
    apiMocks.getShelterStay.mockRejectedValueOnce(new Error("Sin conexión"));
    renderPage();
    await screen.findByRole("option", { name: /Expediente #16/ });
    const select = screen.getByRole("combobox", { name: /estancia activa/i });
    fireEvent.change(select, { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText(/motivo del egreso/i), {
      target: { value: "Motivo sintético" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /confirmo que deseo/i }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar egreso definitivo" }));

    const consultar = await screen.findByRole("button", { name: "Consultar estado de la estancia" });
    fireEvent.click(consultar);
    await screen.findByText("No se pudo consultar la estancia.");
    expect(select).toBeDisabled();
    expect(screen.getByLabelText(/motivo del egreso/i)).toHaveValue("Motivo sintético");

    apiMocks.getShelterStay.mockResolvedValueOnce({ id: "8", fechaEgreso: "2026-12-08" });
    fireEvent.click(consultar);
    await screen.findByText("La estancia ya está egresada.");
    await waitFor(() => expect(consultar).not.toBeInTheDocument());
    expect(apiMocks.getShelterStay).toHaveBeenLastCalledWith("8", expect.anything());
    expect(apiMocks.closeShelterStay).toHaveBeenCalledTimes(1);
  });

  it("limpia el motivo y la confirmación al elegir otro egreso", async () => {
    renderPage();
    await screen.findByRole("option", { name: /Expediente #17/ });
    const stay = screen.getByRole("combobox", { name: /estancia activa/i });
    fireEvent.change(stay, { target: { value: "8" } });
    const motivo = screen.getByLabelText(/Motivo del egreso/);
    const confirmacion = screen.getByRole("checkbox", { name: /confirmo que deseo/i });
    const submit = screen.getByRole("button", { name: "Confirmar egreso definitivo" });
    fireEvent.change(motivo, { target: { value: "Motivo sintético" } });
    fireEvent.click(confirmacion);
    expect(submit).toBeEnabled();

    fireEvent.change(stay, { target: { value: "9" } });

    expect(motivo).toHaveValue("");
    expect(confirmacion).not.toBeChecked();
    expect(submit).toBeDisabled();
    expect(apiMocks.closeShelterStay).not.toHaveBeenCalled();
  });

  it("limpia los datos del nacimiento y la confirmación al elegir otra estancia", async () => {
    renderPage("nacimiento");
    await screen.findByRole("option", { name: /Expediente #17/ });
    const stay = screen.getByRole("combobox", { name: /estancia activa/i });
    const name = screen.getByRole("textbox", { name: /^Nombre/ });
    const birthDate = screen.getByLabelText(/Fecha de nacimiento/);
    const confirmacion = screen.getByRole("checkbox", { name: /confirmo el registro/i });
    const submit = screen.getByRole("button", { name: "Registrar nacimiento" });

    fireEvent.change(stay, { target: { value: "8" } });
    fireEvent.change(name, { target: { value: "Nacimiento sintético" } });
    fireEvent.change(birthDate, { target: { value: "2026-11-09" } });
    fireEvent.click(confirmacion);
    expect(submit).toBeEnabled();

    fireEvent.change(stay, { target: { value: "9" } });

    expect(name).toHaveValue("");
    expect(birthDate).toHaveValue("");
    expect(confirmacion).not.toBeChecked();
    expect(submit).toBeDisabled();
    expect(apiMocks.registerShelterBirth).not.toHaveBeenCalled();
  });
});
