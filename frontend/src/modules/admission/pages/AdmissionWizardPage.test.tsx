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
  getAdmission: vi.fn(),
  saveAdmissionPage: vi.fn(),
  confirmAdmission: vi.fn(),
}));

vi.mock("../api/admission-api", () => apiMocks);

import { AdmissionWizardPage } from "./AdmissionWizardPage";

function admission(
  secciones: Array<{
    seccion: string;
    contenido: Record<string, unknown>;
  }> = [],
) {
  return {
    data: {
      id: "1",
      expedienteId: "10",
      correlativo: "TEST-FI-001",
      lugar: "Centro de ensayo",
      fecha: "2026-11-05",
      estado: "BORRADOR" as const,
      version: 1,
      actualizadoEn: "2026-11-05T12:00:00.000Z",
      hijos: [],
      secciones: secciones.map((section, index) => ({
        id: String(index + 1),
        version: 1,
        actualizadoEn: "2026-11-05T12:00:00.000Z",
        ...section,
      })),
    },
  };
}

function renderWizard(startAtFirstPage = false) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter
        initialEntries={[
          {
            pathname: "/fichas/1",
            state: startAtFirstPage ? { startAtFirstPage: true } : undefined,
          },
        ]}
      >
        <Routes>
          <Route path="/fichas/:id" element={<AdmissionWizardPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function completeRequiredIdentification() {
  fireEvent.change(screen.getByLabelText(/Sexo/), {
    target: { value: "F" },
  });
  fireEvent.change(screen.getByLabelText(/Nacionalidad declarada/), {
    target: { value: "Guatemalteca" },
  });
}

describe("AdmissionWizardPage", () => {
  afterEach(cleanup);

  beforeEach(() => {
    vi.clearAllMocks();
    window.scrollTo = vi.fn();
    apiMocks.getAdmission.mockResolvedValue(admission());
    apiMocks.saveAdmissionPage.mockResolvedValue({
      data: {
        id: "1",
        estado: "BORRADOR",
        version: 2,
        pagina: "identificacion",
        seccionesGuardadas: ["identificacion"],
        hijos: [],
      },
    });
  });

  it("guarda la primera visita al presionar Siguiente y después avanza", async () => {
    renderWizard();
    expect(
      await screen.findByRole("heading", { name: "Datos de identificación" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Sexo/)).toBeRequired();
    expect(screen.getByLabelText(/^Nacionalidad declarada/)).toBeRequired();

    fireEvent.change(screen.getByLabelText("Lugar de nacimiento"), {
      target: { value: "Guatemala" },
    });
    completeRequiredIdentification();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "identificacion",
        expect.objectContaining({
          secciones: {
            identificacion: expect.objectContaining({
              lugarNacimiento: "Guatemala",
            }),
          },
        }),
      ),
    );
    expect(
      await screen.findByRole("heading", { name: "Contacto y ubicación" }),
    ).toBeInTheDocument();
  });

  it("impide avanzar si una sección de la página está vacía", async () => {
    renderWizard();
    expect(
      await screen.findByRole("heading", { name: "Datos de identificación" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(
      await screen.findByText("Completa la página antes de continuar."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ingresa al menos un dato en esta sección."),
    ).toBeInTheDocument();
    expect(apiMocks.saveAdmissionPage).not.toHaveBeenCalled();
  });

  it("advierte si una página guardada cambió y se intenta avanzar sin Actualizar", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: {
            lugarNacimiento: "Guatemala",
            sexoDeclarado: "F",
            nacionalidadDeclarada: "Guatemalteca",
          },
        },
      ]),
    );
    renderWizard();
    expect(
      await screen.findByRole("heading", { name: "Contacto y ubicación" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Identificación/ }));
    expect(await screen.findByDisplayValue("Guatemala")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Lugar de nacimiento"), {
      target: { value: "Quetzaltenango" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(
      await screen.findByText(
        "Los cambios de esta página todavía no están actualizados.",
      ),
    ).toBeInTheDocument();
    expect(apiMocks.saveAdmissionPage).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Actualizar" })).toBeEnabled();
  });

  it("abre el paso uno inmediatamente después de crear el borrador", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: {
            tipoDocumento: "DPI_CUI",
            sexoDeclarado: "F",
            nacionalidadDeclarada: "Guatemalteca",
          },
        },
      ]),
    );

    renderWizard(true);

    expect(
      await screen.findByRole("heading", { name: "Datos de identificación" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Paso 1 de 8")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Actualizar" }),
    ).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Lugar de nacimiento"), {
      target: { value: "Quetzaltenango" },
    });
    expect(
      screen.queryByRole("button", { name: "Actualizar" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "identificacion",
        expect.objectContaining({
          secciones: {
            identificacion: expect.objectContaining({
              lugarNacimiento: "Quetzaltenango",
            }),
          },
        }),
      ),
    );
    expect(
      screen.queryByText(
        "Los cambios de esta página todavía no están actualizados.",
      ),
    ).not.toBeInTheDocument();
  });

  it("mantiene una sola selección de discapacidad vigente", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: {
            lugarNacimiento: "Guatemala",
            sexoDeclarado: "F",
            nacionalidadDeclarada: "Guatemalteca",
          },
        },
        {
          seccion: "residencia",
          contenido: { direccionActual: "Dirección de prueba" },
        },
        {
          seccion: "salud",
          contenido: {
            tiposDiscapacidad: ["Otra discapacidad"],
            otraDiscapacidad: "Detalle sintético guardado",
          },
        },
      ]),
    );

    renderWizard();

    const disability = await screen.findByLabelText("Discapacidad");
    const other = screen.getByRole("checkbox", { name: "Otra discapacidad" });
    expect(other).toBeChecked();
    expect(
      screen.getByRole("textbox", { name: /Especificar otra discapacidad/ }),
    ).toHaveValue("Detalle sintético guardado");
    fireEvent.click(other);
    fireEvent.change(disability, {
      target: { value: "Discapacidad visual" },
    });
    expect(disability).toHaveValue("Discapacidad visual");

    fireEvent.change(disability, { target: { value: "Ninguna" } });
    expect(disability).toHaveValue("Ninguna");

    fireEvent.change(disability, {
      target: { value: "Discapacidad auditiva" },
    });
    expect(disability).toHaveValue("Discapacidad auditiva");

    expect(
      screen.queryByRole("option", { name: "Otra discapacidad" }),
    ).not.toBeInTheDocument();
    fireEvent.click(other);
    expect(disability).toBeDisabled();
    expect(
      screen.getByRole("textbox", { name: /Especificar otra discapacidad/ }),
    ).toBeVisible();
    fireEvent.click(other);
    expect(disability).toBeEnabled();
    expect(disability).toHaveValue("");
  });

  it("muestra la entrevistadora como dato derivado y no la reenvía al guardar", async () => {
    apiMocks.confirmAdmission.mockResolvedValue(admission());
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        { seccion: "identificacion", contenido: { dato: "capturado" } },
        { seccion: "residencia", contenido: { dato: "capturado" } },
        { seccion: "datos-generales", contenido: { dato: "capturado" } },
        { seccion: "salud", contenido: { dato: "capturado" } },
        { seccion: "agresores", contenido: { dato: "capturado" } },
        { seccion: "motivo-consulta", contenido: { dato: "capturado" } },
        { seccion: "tipos-violencia", contenido: { dato: "capturado" } },
        { seccion: "objetos-agresion", contenido: { dato: "capturado" } },
        { seccion: "situaciones-riesgo", contenido: { dato: "capturado" } },
        { seccion: "referencias", contenido: { dato: "capturado" } },
        { seccion: "apoyo-recibido", contenido: { dato: "capturado" } },
        {
          seccion: "analisis-riesgo",
          contenido: { analisis: "Historia y análisis" },
        },
        { seccion: "plan-seguridad", contenido: { plan: "Plan vigente" } },
        {
          seccion: "entrevista-inicial",
          contenido: { detalle: "Evaluación y entrevista" },
        },
        { seccion: "seguimiento", contenido: { detalle: "Seguimiento" } },
        {
          seccion: "observaciones",
          contenido: {
            detalle: "Observación previa",
            entrevistador: "Persona creadora",
          },
        },
        { seccion: "episodio-reciente", contenido: { relato: "Alias previo" } },
        { seccion: "evaluacion", contenido: { detalle: "Alias previo" } },
      ]),
    );
    renderWizard();

    expect(
      await screen.findByText("Nombre de quien entrevista: Persona creadora"),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("Nombre de quien entrevista"),
    ).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Observaciones finales"), {
      target: { value: "Observación actualizada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar ficha" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "entrevista-cierre",
        expect.objectContaining({
          secciones: {
            "analisis-riesgo": { analisis: "Historia y análisis" },
            "plan-seguridad": { plan: "Plan vigente" },
            "entrevista-inicial": { detalle: "Evaluación y entrevista" },
            seguimiento: { detalle: "Seguimiento" },
            observaciones: { detalle: "Observación actualizada" },
          },
        }),
      ),
    );
  });
});
