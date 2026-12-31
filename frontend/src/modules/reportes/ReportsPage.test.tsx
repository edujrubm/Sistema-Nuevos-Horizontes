import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ role: "administrador_general" }));
vi.mock("@/modules/auth/AuthContext", () => ({
  useAuth: () => ({ session: { user: { role: auth.role } } }),
  useCan: () => true,
}));

const apiMocks = vi.hoisted(() => ({
  getAdministrationReport: vi.fn(),
  getInstitutionalList: vi.fn(),
}));
vi.mock("./reportes-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./reportes-api")>()),
  ...apiMocks,
}));

import { ReportsPage } from "./ReportsPage";

const report = {
  mujeresAtendidas: { total: 12 },
  mujeresPrimeraAtencion: { total: 4 },
  edades: { filas: [{ codigo: "21_25", nombre: "21 a 25", cantidad: 4 }], total: 12, sinDato: 0 },
  hijasHijosGestacion: { mujeres: 3, hombres: 2, sinClasificar: 0, gestacion: 1, gestacionSinDato: 2 },
  estadoCivil: { filas: [], total: 12, sinDato: 0 },
  escolaridad: { sabeLeerEscribir: 10, noSabeLeerEscribir: 1, alfabetismoSinDato: 1, filas: [], total: 12, sinDato: 0 },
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
    auth.role = "administrador_general";
    apiMocks.getAdministrationReport.mockResolvedValue({
      periodo: { anio: 2026, mes: null, inicio: "2026-01-01", finExclusivo: "2027-01-01", zonaHoraria: "America/Guatemala" },
      data: report,
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it("muestra las columnas MINGOB y marca el rango calculado", async () => {
    apiMocks.getInstitutionalList.mockResolvedValue({
      data: [{ id: "1", nombre: "Caso ficticio", fecha: "2026-01-01", edad: 16, rangoEdadMingob: "16_30" }],
      page: { nextCursor: null, hasMore: false },
    });
    renderPage();
    fireEvent.click(screen.getByRole("tab", { name: /mingob/i }));
    expect(await screen.findByRole("columnheader", { name: /13 a 30 Años.*16 a 30/i })).toBeInTheDocument();
    const fila = await screen.findByRole("row", { name: /Caso ficticio/ });
    expect(fila.querySelectorAll("td")[4]).toHaveTextContent("✓");
  });

  it("Dirección ve agregados y no solicita listados nominales", async () => {
    auth.role = "directora";
    renderPage();
    expect(await screen.findByText(/Mujeres atendidas en general en \d{4}/)).toBeVisible();
    expect(screen.queryByRole("tab", { name: "Listado anual" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Mingob" })).not.toBeInTheDocument();
    expect(apiMocks.getInstitutionalList).not.toHaveBeenCalled();
  });

  it("muestra el tablero del año vigente", async () => {
    renderPage();

    expect(await screen.findByText(/Mujeres atendidas en general en \d{4}/)).toBeInTheDocument();
    expect(screen.getByText("Mujeres atendidas por primera vez")).toBeInTheDocument();
    expect(screen.getByText("Acciones realizadas en el primer contacto")).toBeInTheDocument();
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
    expect(screen.getByRole("heading", { name: "Alfabetización" })).toBeInTheDocument();
    expect(screen.getAllByText("Sin dato").length).toBeGreaterThan(0);
    expect(screen.getByText("17. Acciones realizadas en la primera atención")).toBeInTheDocument();
  });
});

