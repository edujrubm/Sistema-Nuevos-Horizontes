import { ApiError } from "@/shared/api/api-error";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  professionalId: "3",
  getBeneficiary: vi.fn(),
  listAreaForms: vi.fn(),
  listAreaFormTypes: vi.fn(),
  getAreaForm: vi.fn(),
  createAreaForm: vi.fn(),
  updateAreaForm: vi.fn(),
  confirmAreaForm: vi.fn(),
  discardAreaForm: vi.fn(),
}));

vi.mock("@/modules/auth/AuthContext", () => ({
  useAuth: () => ({ can: () => true, permissionsLoading: false, session: { user: { id: "4", employeeId: apiMocks.professionalId } } }),
}));
vi.mock("@/modules/beneficiaries/api/beneficiaries-api", () => ({
  getBeneficiary: apiMocks.getBeneficiary,
}));
vi.mock("@/modules/area-forms/api/area-forms-api", () => ({
  listAreaForms: apiMocks.listAreaForms,
  listAreaFormTypes: apiMocks.listAreaFormTypes,
  getAreaForm: apiMocks.getAreaForm,
  createAreaForm: apiMocks.createAreaForm,
  updateAreaForm: apiMocks.updateAreaForm,
  confirmAreaForm: apiMocks.confirmAreaForm,
  discardAreaForm: apiMocks.discardAreaForm,
}));

import { PsychologyBeneficiaryPage } from "./PsychologyBeneficiaryPage";

const areaForm = {
  id: "15",
  expedienteId: "10",
  ninoId: null,
  areaId: "2",
  area: "Psicología",
  tipo: "PSICOLOGIA_MUJER",
  estado: "BORRADOR",
  fechaAtencion: "2026-11-06T12:00:00.000Z",
  profesionalId: "3",
  capturadoPor: "4",
  creadoEn: "2026-11-06T12:00:00.000Z",
  actualizadoEn: "2026-11-06T12:00:00.000Z",
  version: 2,
  detalle: {},
  examenMental: null,
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/beneficiarias/7/psicologia"]}>
        <Routes>
          <Route
            path="/beneficiarias/:beneficiaryId/psicologia"
            element={<PsychologyBeneficiaryPage />}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PsychologyBeneficiaryPage", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.getBeneficiary.mockResolvedValue({
      id: "7",
      nombre: "Beneficiaria de prueba",
      version: 1,
      expediente: { id: "10", activo: true, version: 1 },
      fichaInicial: null,
    });
    apiMocks.listAreaForms.mockResolvedValue({
      data: [areaForm],
      page: { nextCursor: null, hasMore: false },
    });
    apiMocks.listAreaFormTypes.mockResolvedValue({
      data: [
        {
          codigo: "PSICOLOGIA_MUJER",
          descripcion: "Psicología para beneficiaria",
          areaId: "2",
          area: "Psicología",
          detalle: "psicologia_mujer",
          requiereNino: false,
          admiteExamenMental: true,
          campos: [],
        },
      ],
      estados: {
        codigos: {
          borrador: "BORRADOR",
          confirmado: "CONFIRMADO",
          descartado: "DESCARTADO",
        },
        catalogo: [],
        listo: true,
      },
    });
    apiMocks.getAreaForm.mockResolvedValue({ data: areaForm });
    apiMocks.updateAreaForm.mockResolvedValue({
      data: {
        ...areaForm,
        version: 3,
        detalle: { motivoConsulta: "Atención inicial" },
      },
    });
    apiMocks.discardAreaForm.mockResolvedValue({
      data: { ...areaForm, estado: "DESCARTADO", version: 3 },
    });
  });

  it("crea una ficha de beneficiaria con el identificador de la sesión", async () => {
    apiMocks.listAreaForms.mockResolvedValue({
      data: [],
      page: { nextCursor: null, hasMore: false },
    });
    apiMocks.createAreaForm.mockResolvedValue({ data: areaForm });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: "Nueva ficha" }));
    fireEvent.change(screen.getByRole("combobox", { name: /tipo de ficha/i }), {
      target: { value: "PSICOLOGIA_MUJER" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Crear borrador" }));

    await waitFor(() =>
      expect(apiMocks.createAreaForm).toHaveBeenCalledWith(
        "7",
        expect.objectContaining({
          tipo: "PSICOLOGIA_MUJER",
          profesionalId: "3",
          detalle: {},
        }),
      ),
    );
  });

  it("muestra el rechazo del catálogo y bloquea el alta hasta poder consultarlo", async () => {
    apiMocks.listAreaFormTypes.mockRejectedValue(new Error("Acceso denegado"));
    renderPage();

    expect(
      await screen.findByText("No fue posible cargar las variantes de Psicología."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Nueva ficha" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reintentar catálogo" })).toBeEnabled();
  });

  it("lista, abre y guarda un borrador psicológico", async () => {
    renderPage();

    expect(
      await screen.findByText("Beneficiaria de prueba", { exact: false }),
    ).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Continuar" }));

    expect(
      await screen.findByRole("heading", { name: "PSICOLOGIA_MUJER" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Revisar y confirmar" }),
    ).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /motivo e historia/i }));
    fireEvent.change(
      screen.getByRole("textbox", { name: "Motivo de consulta" }),
      {
        target: { value: "Atención inicial" },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar borrador" }));

    await waitFor(() =>
      expect(apiMocks.updateAreaForm).toHaveBeenCalledWith(
        "15",
        expect.objectContaining({
          version: 2,
          motivo: "Guardado de borrador",
          detalle: expect.objectContaining({
            motivoConsulta: "Atención inicial",
          }),
        }),
      ),
    );
  });

  it.each(["VERSION_DESACTUALIZADA", "RESPUESTA_NO_RECIBIDA"])(
    "conserva el borrador si falla la recarga después de %s",
    async (codigo) => {
      apiMocks.updateAreaForm.mockRejectedValueOnce(new ApiError({
        estado: codigo === "VERSION_DESACTUALIZADA" ? 409 : 0,
        codigo,
        mensaje: "Conflicto",
        errores: [],
        idSolicitud: "no-disponible",
      }));
      renderPage();
      fireEvent.click(await screen.findByRole("button", { name: "Continuar" }));
      fireEvent.click(await screen.findByRole("button", { name: /motivo e historia/i }));
      const campo = () => screen.getByRole("textbox", { name: "Motivo de consulta" });
      fireEvent.change(campo(), { target: { value: "Borrador local sintético" } });
      fireEvent.click(screen.getByRole("button", { name: "Guardar borrador" }));
      const recargar = await screen.findByRole("button", { name: "Recargar versión" });

      apiMocks.getAreaForm.mockRejectedValueOnce(new Error("Sin conexión"));
      fireEvent.click(recargar);
      await waitFor(() => expect(apiMocks.getAreaForm).toHaveBeenCalledTimes(2));
      expect(campo()).toHaveValue("Borrador local sintético");
      expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();

      apiMocks.getAreaForm.mockResolvedValueOnce({
        data: { ...areaForm, version: 3, detalle: { motivoConsulta: "Versión vigente" } },
      });
      fireEvent.click(recargar);
      await waitFor(() => expect(campo()).toHaveValue("Versión vigente"));
      expect(screen.queryByRole("button", { name: "Recargar versión" })).not.toBeInTheDocument();
      expect(apiMocks.updateAreaForm).toHaveBeenCalledTimes(1);
    },
  );

  it("descarta lógicamente un borrador con motivo", async () => {
    renderPage();

    fireEvent.click(
      await screen.findByRole("button", { name: "Descartar borrador" }),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Motivo del descarte" }),
      { target: { value: "Ficha iniciada por equivocación" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Descartar definitivamente" }),
    );

    await waitFor(() =>
      expect(apiMocks.discardAreaForm).toHaveBeenCalledWith(
        "15",
        2,
        "Ficha iniciada por equivocación",
      ),
    );
  });
});
