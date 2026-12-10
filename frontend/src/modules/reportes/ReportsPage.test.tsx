import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({ getAdministrationReport: vi.fn() }));
vi.mock("./reportes-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./reportes-api")>()),
  ...apiMocks,
}));

import { ReportsPage } from "./ReportsPage";

const report = {
  mujeresAtendidas: { total: 12 },
  mujeresPrimeraAtencion: { total: 4 },
  edades: { filas: [{ codigo: "21_25", nombre: "21 a 25", cantidad: 4 }], total: 12, sinDato: 0 },
  hijasHijosGestacion: { mujeres: 3, hombres: 2, sinClasificar: 0, gestacion: 1 },
  estadoCivil: { filas: [], total: 12, sinDato: 0 },
  escolaridad: { sabeLeerEscribir: 10, filas: [], total: 12, sinDato: 0 },
  ocupaciones: { filas: [], total: 12, sinDato: 0 },
  etnias: { filas: [], total: 12, sinDato: 0 },
  nacionalidades: [],
  procedencias: [],
  areasResidencia: { filas: [], total: 0 },
  origenReferencia: { filas: [], total: 0 },
  personasAgresoras: { filas: [], total: 0 },
  tiposViolencia: { filas: [], total: 0 },
  motivosVisita: { filas: [], total: 0 },
  referenciasExternas: { filas: [], total: 0 },
  referenciasInternas: { filas: [], total: 0 },
  accionesPrimeraAtencion: { filas: [], total: 5 },
};

function renderPage() {
  return render(
    <QueryClientProvider
      client={new QueryClient({
        defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
      })}
    >
      <ReportsPage />
    </QueryClientProvider>,
  );
}

describe("ReportsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.getAdministrationReport.mockResolvedValue({
      periodo: { anio: 2026, mes: null, inicio: "2026-01-01", finExclusivo: "2027-01-01", zonaHoraria: "America/Guatemala" },
      data: report,
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it("muestra el tablero del año vigente", async () => {
    renderPage();

    expect(await screen.findByText(/Mujeres atendidas en general en \d{4}/)).toBeInTheDocument();
    expect(screen.getByText("Mujeres atendidas por primera vez")).toBeInTheDocument();
    expect(screen.getByText("Acciones en primeras atenciones")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Seguimiento" })).not.toBeInTheDocument();
    expect(apiMocks.getAdministrationReport).toHaveBeenCalledWith(
      expect.stringMatching(/^\d{4}$/),
      "",
      expect.any(AbortSignal),
    );
  });

  it("consulta el consolidado usando los filtros elegidos", async () => {
    renderPage();
    fireEvent.click(await screen.findByRole("tab", { name: "Consolidado institucional" }));
    fireEvent.change(screen.getByLabelText("Año"), { target: { value: "2025" } });
    fireEvent.change(screen.getByLabelText("Mes"), { target: { value: "11" } });

    await waitFor(() =>
      expect(apiMocks.getAdministrationReport).toHaveBeenCalledWith(
        "2025",
        "11",
        expect.any(AbortSignal),
      ),
    );
    expect(await screen.findByText("2. Edad de mujeres atendidas")).toBeInTheDocument();
    expect(screen.getByText("17. Acciones a mujeres atendidas por primera vez")).toBeInTheDocument();
  });
});

