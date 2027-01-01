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
import { parseApiError } from "@/shared/api/api-error";
import { admissionPages, requiredSectionKeys } from "../config/admission-pages";

const apiMocks = vi.hoisted(() => ({
  getAdmission: vi.fn(),
  saveAdmissionPage: vi.fn(),
  confirmAdmission: vi.fn(),
}));

const permissions = vi.hoisted(() => ({ confirm: true }));
vi.mock("@/modules/auth/AuthContext", () => ({
  useCan: (action: string, resource: string) =>
    permissions.confirm && action === "confirmar" && resource === "ficha_inicial",
}));
vi.mock("@/shared/api/catalogs-api", () => ({
  getCountries: async () => ({
    data: [
      { id: "1", nombre: "Guatemala" },
      { id: "2", nombre: "Honduras" },
    ],
  }),
  getDepartments: async () => ({
    data: [{ id: "22", nombre: "Jutiapa" }],
  }),
  getMunicipalities: async () => ({
    data: [{ id: "2215", nombre: "Pasaco" }],
  }),
  getCatalog: async (catalog: string) => ({
    data: {
      "estados-civiles": [
        { id: "5", nombre: "Soltera" },
        { id: "1", nombre: "Divorciada" },
      ],
      etnias: [
        { id: "2", nombre: "Maya" },
        { id: "4", nombre: "Xinca" },
      ],
      ocupaciones: [
        { id: "2", nombre: "Comerciante" },
        { id: "9", nombre: "Estudiante" },
      ],
      parentescos: [
        { id: "1", nombre: "Madre" },
        { id: "2", nombre: "Otro" },
        { id: "3", nombre: "Hija/o" },
      ],
      "niveles-estudio": [
        { id: "3", nombre: "Primaria completa" },
        { id: "4", nombre: "Secundaria completa" },
      ],
    }[catalog] ?? [],
  }),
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
    permissions.confirm = true;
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

  it("oculta Confirmar ficha si solo está autorizada la captura", async () => {
    permissions.confirm = false;
    apiMocks.getAdmission.mockResolvedValue(
      admission(
        requiredSectionKeys.map((seccion) => ({
          seccion,
          contenido: { detalle: "Contenido sintético guardado" },
        })),
      ),
    );
    renderWizard();
    await screen.findByLabelText("Observaciones finales");
    expect(
      screen.queryByRole("button", { name: "Confirmar ficha" }),
    ).not.toBeInTheDocument();
  });

  it("muestra el estado confirmado en el encabezado", async () => {
    const confirmed = admission();
    apiMocks.getAdmission.mockResolvedValue({
      data: { ...confirmed.data, estado: "CONFIRMADA" },
    });
    renderWizard();

    expect(
      await screen.findByText(/Ficha confirmada TEST-FI-001/),
    ).toBeInTheDocument();
    expect(screen.getByText("Confirmada", { exact: true })).toBeVisible();
  });

  it("muestra como solo lectura el origen y la nacionalidad capturados al iniciar", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: {
            paisOrigenId: "1",
            departamentoOrigenId: "22",
            municipioOrigenId: "2215",
            nacionalidadPaisId: "2",
            sexoDeclarado: "F",
            nacionalidadDeclarada: "Hondureña",
          },
        },
      ]),
    );
    renderWizard(true);

    expect(
      await screen.findByText("País de nacionalidad: Honduras"),
    ).toBeInTheDocument();
    expect(
      await screen.findByText("Origen: Guatemala, Jutiapa, Pasaco"),
    ).toBeInTheDocument();
  });

  it("envía el identificador del catálogo que corresponde a cada etiqueta seleccionada", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: { sexoDeclarado: "F", nacionalidadDeclarada: "Guatemalteca" },
        },
        {
          seccion: "residencia",
          contenido: { direccionActual: "Dirección sintética" },
        },
        {
          seccion: "datos-generales",
          contenido: {
            estadoCivilDeclarado: "Soltera",
            estadoCivilId: "5",
            etniaDeclarada: "Maya",
            etniaId: "2",
            ocupacionDeclarada: "Comerciante",
            ocupacionId: "2",
            nivelEscolaridadDeclarado: "Primaria completa",
            nivelEstudioId: "3",
          },
        },
        {
          seccion: "salud",
          contenido: { enfermedadPermanente: false, enGestacion: "NINGUNA", tiposDiscapacidad: ["Ninguna"] },
        },
      ]),
    );
    renderWizard();
    await screen.findByRole("button", { name: /Familia/ });
    fireEvent.click(
      screen.getByRole("button", { name: /Datos y salud\s*Guardada/ }),
    );
    await screen.findByRole("heading", { name: "Datos generales" });
    fireEvent.change(screen.getByLabelText(/^Estado civil/), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText(/^Etnia/), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText(/^Ocupación/), {
      target: { value: "9" },
    });
    fireEvent.change(
      screen.getByLabelText(/^Nivel de escolaridad alcanzado/),
      { target: { value: "4" } },
    );
    fireEvent.change(screen.getByLabelText(/Sabe leer y escribir/), {
      target: { value: "false" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "datos-salud",
        expect.objectContaining({
          secciones: expect.objectContaining({
            "datos-generales": expect.objectContaining({
              estadoCivilDeclarado: "Divorciada",
              estadoCivilId: "1",
              etniaDeclarada: "Xinca",
              etniaId: "4",
              ocupacionDeclarada: "Estudiante",
              ocupacionId: "9",
              alfabetismo: false,
              nivelEscolaridadDeclarado: "Secundaria completa",
              nivelEstudioId: "4",
            }),
          }),
        }),
      ),
    );
  });

  it.each([
    ["identificacion.municipioOrigenId",
      "Falta el municipio de origen en Quetzaltenango. Revisa Identificación."],
    ["residencia.municipioResidenciaId",
      "Falta el municipio de residencia en Guatemala. Revisa Residencia y contacto."],
  ])("muestra el municipio que la API señala al confirmar: %s", async (campo, mensaje) => {
    apiMocks.getAdmission.mockResolvedValue(admission(requiredSectionKeys.map((seccion) => ({
      seccion,
      contenido: { detalle: "Contenido sintético guardado" },
    }))));
    apiMocks.confirmAdmission.mockRejectedValueOnce(parseApiError({
      codigo: "ESTADO_NO_PERMITIDO",
      mensaje: "El estado actual del registro no permite realizar esta acción.",
      errores: [{ campo, mensaje }],
      idSolicitud: "SOL-confirmacion-sintetica",
    }, 409));
    renderWizard();

    fireEvent.click(await screen.findByRole("button", { name: "Confirmar ficha" }));

    const aviso = await screen.findByRole("alert");
    expect(aviso).toHaveTextContent(mensaje);
    expect(aviso).toHaveTextContent("SOL-confirmacion-sintetica");
    expect(screen.getByText("Borrador", { exact: true })).toBeVisible();
    expect(apiMocks.confirmAdmission).toHaveBeenCalledWith("1", 1);
  });

  it("guarda identificación sin lugar de nacimiento y después avanza", async () => {
    apiMocks.saveAdmissionPage.mockImplementationOnce(async (_id, _pagina, payload) => {
      const persisted = admission(Object.entries(payload.secciones).map(
        ([seccion, contenido]) => ({ seccion, contenido: contenido as Record<string, unknown> }),
      ));
      apiMocks.getAdmission.mockResolvedValue({ data: { ...persisted.data, version: 2 } });
      return { data: { version: 2, seccionesGuardadas: ["identificacion"], hijos: [] } };
    });
    const wizard = renderWizard();
    expect(
      await screen.findByRole("heading", { name: "Datos de identificación" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Sexo/)).toBeRequired();
    expect(screen.getByLabelText(/^Nacionalidad declarada/)).toBeRequired();

    completeRequiredIdentification();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "identificacion",
        expect.objectContaining({
          secciones: {
            identificacion: expect.not.objectContaining({
              lugarNacimiento: expect.anything(),
            }),
          },
        }),
      ),
    );
    expect(
      await screen.findByRole("heading", { name: "Contacto y ubicación" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Identificación/ })).toHaveTextContent("Guardada");

    wizard.unmount();
    renderWizard();
    expect(await screen.findByRole("button", { name: /Identificación\s*Guardada/ })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: /Identificación\s*Guardada/ }));
    expect(screen.queryByLabelText("Lugar de nacimiento")).not.toBeInTheDocument();
  });

  it("omite lugarNacimiento heredado cuando actualiza Identificación", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: {
            lugarNacimiento: "Lugar heredado",
            sexoDeclarado: "F",
            nacionalidadDeclarada: "Guatemalteca",
          },
        },
      ]),
    );
    renderWizard();
    await screen.findByRole("heading", { name: "Contacto y ubicación" });
    fireEvent.click(
      screen.getByRole("button", { name: /Identificación\s*Guardada/ }),
    );
    fireEvent.change(
      await screen.findByLabelText("Observaciones de identificación"),
      { target: { value: "Actualización sintética" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "identificacion",
        expect.objectContaining({
          secciones: {
            identificacion: expect.not.objectContaining({
              lugarNacimiento: expect.anything(),
            }),
          },
        }),
      ),
    );
  });

  it("mantiene pendiente el primer guardado rechazado y conserva los campos", async () => {
    apiMocks.saveAdmissionPage.mockRejectedValueOnce(parseApiError({
      codigo: "DATOS_INVALIDOS",
      mensaje: "Revisa los datos antes de continuar.",
      errores: [],
      idSolicitud: "SOL-primer-guardado",
    }, 400));
    renderWizard();
    const observaciones = await screen.findByLabelText(
      "Observaciones de identificación",
    );
    fireEvent.change(observaciones, {
      target: { value: "Observación sintética pendiente" },
    });
    completeRequiredIdentification();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("SOL-primer-guardado");
    expect(screen.getByRole("button", { name: /Identificación/ })).toHaveTextContent("Pendiente");
    expect(screen.queryByRole("button", { name: /Identificación\s*Guardada/ })).not.toBeInTheDocument();
    expect(observaciones).toHaveValue("Observación sintética pendiente");
    expect(screen.getByRole("button", { name: "Siguiente" })).toBeEnabled();
  });

  it("mantiene los cambios pendientes cuando falla Actualizar una página guardada", async () => {
    apiMocks.getAdmission.mockResolvedValue(admission([{
      seccion: "identificacion",
      contenido: {
        observacionesIdentificacion: "Valor guardado",
        sexoDeclarado: "F",
        nacionalidadDeclarada: "Guatemalteca",
      },
    }]));
    apiMocks.saveAdmissionPage.mockRejectedValueOnce(parseApiError({
      codigo: "VERSION_DESACTUALIZADA",
      mensaje: "La ficha cambió desde que fue consultada.",
      errores: [],
      idSolicitud: "SOL-actualizacion",
    }, 409));
    renderWizard();
    fireEvent.click(await screen.findByRole("button", { name: /Identificación\s*Guardada/ }));
    const observaciones = screen.getByLabelText(
      "Observaciones de identificación",
    );
    fireEvent.change(observaciones, {
      target: { value: "Cambio sin guardar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("SOL-actualizacion");
    expect(screen.getByRole("button", { name: /Identificación\s*Cambios pendientes/ })).toBeVisible();
    expect(observaciones).toHaveValue("Cambio sin guardar");
    expect(screen.getByRole("button", { name: "Actualizar" })).toBeEnabled();
    expect(screen.queryByText("Página actualizada correctamente.")).not.toBeInTheDocument();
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
            observacionesIdentificacion: "Observación guardada",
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
    expect(
      await screen.findByDisplayValue("Observación guardada"),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByLabelText("Observaciones de identificación"),
      { target: { value: "Cambio pendiente" } },
    );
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

    fireEvent.change(
      screen.getByLabelText("Observaciones de identificación"),
      { target: { value: "Observación sintética" } },
    );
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
              observacionesIdentificacion: "Observación sintética",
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

  it("limita el teléfono a ocho dígitos y muestra el detalle de otra relación", async () => {
    apiMocks.getAdmission.mockResolvedValue(admission([
      { seccion: "identificacion", contenido: { sexoDeclarado: "F" } },
    ]));
    renderWizard();
    const phone = await screen.findByLabelText("Teléfono de casa");
    fireEvent.change(phone, { target: { value: "502a123456789" } });
    expect(phone).toHaveValue("50212345");
    expect(phone).toHaveAttribute("maxlength", "8");
    const personaEnlace = screen.getByRole("checkbox", { name: "Hay una persona enlace" });
    expect(personaEnlace).not.toBeChecked();
    expect(screen.queryByLabelText("Relación con persona enlace")).not.toBeInTheDocument();
    fireEvent.click(personaEnlace);
    await screen.findByRole("option", { name: "Madre" });
    const parentesco = screen.getByLabelText("Relación con persona enlace");
    for (const opcion of ["Madre", "Hija/o"]) {
      fireEvent.change(parentesco, { target: { value: opcion } });
      expect(parentesco).toHaveValue(opcion);
    }
    fireEvent.click(screen.getByRole("checkbox", { name: "Otro" }));
    expect(parentesco).toBeDisabled();
    expect(screen.getByLabelText(/^Especificar otra relación/)).toBeRequired();
  });

  it("recupera la persona enlace guardada y permite retirarla sin bloquear el guardado", async () => {
    apiMocks.getAdmission.mockResolvedValue(admission([
      { seccion: "identificacion", contenido: { sexoDeclarado: "F" } },
      { seccion: "residencia", contenido: {
        paisResidenciaId: "1", departamentoResidenciaId: "22", municipioResidenciaId: "2215",
        direccionActual: "Dirección ficticia", areaResidencial: "URBANA",
        personaEnlace: "Persona ficticia", relacionPersonaEnlace: "Otro",
        otraRelacionPersonaEnlace: "Amistad", telefonoPersonaEnlace: "00000000",
      } },
    ]));
    renderWizard();
    fireEvent.click(await screen.findByRole("button", { name: /Residencia\s*Guardada/ }));
    const casilla = await screen.findByRole("checkbox", { name: "Hay una persona enlace" });
    expect(casilla).toBeChecked();
    expect(screen.getByLabelText("Nombre de persona enlace")).toHaveValue("Persona ficticia");
    fireEvent.click(casilla);
    expect(screen.queryByLabelText("Nombre de persona enlace")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/^Especificar otra relación/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));
    await waitFor(() => expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
      "1", "residencia", expect.objectContaining({ secciones: { residencia: expect.objectContaining({
        tienePersonaEnlace: false, direccionActual: "Dirección ficticia",
      }) } }),
    ));
    expect(apiMocks.saveAdmissionPage.mock.lastCall?.[2].secciones.residencia).not.toHaveProperty("personaEnlace");
    expect(apiMocks.saveAdmissionPage.mock.lastCall?.[2].secciones.residencia).not.toHaveProperty("relacionPersonaEnlace");
  });

  it("guarda sin acompañante tras desmarcarlo y ofrece Otro dentro de Sexo", async () => {
    renderWizard();
    await screen.findByRole("heading", { name: "Datos de identificación" });
    completeRequiredIdentification();
    const sexo = screen.getByLabelText(/^Sexo/);
    expect(screen.getByRole("option", { name: "Otro" })).toBeInTheDocument();
    fireEvent.change(sexo, { target: { value: "O" } });
    expect(screen.queryByLabelText(/^Persona acompañante$/)).not.toBeInTheDocument();
    const casilla = screen.getByRole("checkbox", { name: "Hay una persona acompañante" });
    fireEvent.click(casilla);
    fireEvent.change(screen.getByLabelText(/^Persona acompañante$/), { target: { value: "Persona ficticia" } });
    fireEvent.click(casilla);
    expect(screen.queryByLabelText(/^Persona acompañante$/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    await waitFor(() => expect(apiMocks.saveAdmissionPage).toHaveBeenCalled());
    const datos = apiMocks.saveAdmissionPage.mock.lastCall?.[2].secciones.identificacion;
    expect(datos).toMatchObject({ sexoDeclarado: "O", tieneAcompanante: false });
    expect(datos).not.toHaveProperty("personaAcompanante");
    expect(datos).not.toHaveProperty("parentescoAcompanante");
  });

  it("oculta el número cuando la persona agresora está sin documento", async () => {
    apiMocks.getAdmission.mockResolvedValue(admission(
      admissionPages.slice(0, 3).flatMap((page) => page.sections.map(({ key }) => ({
        seccion: key,
        contenido: { detalle: "Dato sintético" },
      }))),
    ));
    renderWizard();
    expect(await screen.findByLabelText("Número de documento")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Tipo de documento"), { target: { value: "SIN_DOCUMENTO" } });
    expect(screen.queryByLabelText("Número de documento")).not.toBeInTheDocument();
  });

  it("mantiene una sola selección de discapacidad vigente", async () => {
    apiMocks.getAdmission.mockResolvedValue(
      admission([
        {
          seccion: "identificacion",
          contenido: {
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

    const disability = await screen.findByLabelText(/^Discapacidad/);
    expect(screen.getByLabelText(/^Condición de gestación/)).toBeRequired();
    expect(screen.getByLabelText(/^¿Tiene una enfermedad permanente/)).toBeRequired();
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

  it.each([
    ["Psicología", "Área Psicológica"],
    ["Trabajo Social", "Área Social"],
  ])("guarda %s con el valor del catálogo y conserva su etiqueta al reabrir", async (label, value) => {
    const previousSections = admissionPages
      .slice(0, 6)
      .flatMap((page) => page.sections)
      .map(({ key }) => ({ seccion: key, contenido: { detalle: "Guardado" } }));
    apiMocks.getAdmission.mockResolvedValue(admission(previousSections));
    const wizard = renderWizard();
    const origin = await screen.findByRole("combobox", {
      name: /Institución o medio que refirió/,
    });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(screen.getByText("Especifica la institución o medio que refirió.")).toBeVisible();
    expect(apiMocks.saveAdmissionPage).not.toHaveBeenCalled();
    fireEvent.change(origin, { target: { value: "Juzgado de la Niñez" } });
    fireEvent.change(origin, { target: { value: "Otros Juzgados" } });
    const internal = screen.getByRole("combobox", {
      name: "Referencia interna",
    });
    const option = screen.getByRole<HTMLOptionElement>("option", { name: label });
    fireEvent.change(internal, { target: { value: option.value } });
    const external = screen.getByRole("combobox", { name: "Referencia externa" });
    fireEvent.change(external, { target: { value: "CAIMUS" } });
    fireEvent.change(external, { target: { value: "ASCAN" } });
    fireEvent.change(external, { target: { value: "Otra" } });
    fireEvent.change(screen.getByLabelText(/^Especificar otra referencia externa/), {
      target: { value: "Entidad sintética" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Siguiente" }));

    const reference = {
      origenes: ["Juzgado de la Niñez", "Otros Juzgados"],
      referenciasInternas: [value],
    };
    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "referencias",
        expect.objectContaining({
          secciones: {
            referencias: reference,
            "apoyo-recibido": { externas: ["CAIMUS", "ASCAN", "Otra"], otraExterna: "Entidad sintética" },
          },
        }),
      ),
    );

    wizard.unmount();
    apiMocks.getAdmission.mockResolvedValue(admission([
      ...previousSections,
      { seccion: "referencias", contenido: reference },
    ]));
    renderWizard();
    expect(await screen.findByRole("button", { name: `Quitar ${label}` })).toBeVisible();
  });

  it("envía una lista vacía al seleccionar Ninguna y recupera la selección guardada", async () => {
    const savedContent: Record<string, Record<string, unknown>> = {
      referencias: { origen: "Juzgado de la Niñez" },
      "apoyo-recibido": { externas: ["CAIMUS"] },
    };
    const sections = requiredSectionKeys.map((seccion) => ({
      seccion,
      contenido: savedContent[seccion] ?? { detalle: "Guardado" },
    }));
    apiMocks.getAdmission.mockResolvedValue(admission(sections));
    apiMocks.saveAdmissionPage.mockResolvedValueOnce({
      data: {
        id: "1",
        estado: "BORRADOR",
        version: 2,
        pagina: "referencias",
        seccionesGuardadas: ["referencias", "apoyo-recibido"],
        hijos: [],
      },
    });
    const wizard = renderWizard();
    const referencesStep = await screen.findByRole("button", {
      name: /Referencias.*Guardada/,
    });
    fireEvent.click(referencesStep);
    const external = screen.getByRole("combobox", { name: "Referencia externa" });
    expect(screen.getByRole("button", { name: "Quitar CAIMUS" })).toBeVisible();
    fireEvent.change(external, { target: { value: "Ninguna" } });
    fireEvent.click(screen.getByRole("button", { name: "Actualizar" }));

    await waitFor(() =>
      expect(apiMocks.saveAdmissionPage).toHaveBeenCalledWith(
        "1",
        "referencias",
        expect.objectContaining({
          secciones: {
            referencias: { origenes: ["Juzgado de la Niñez"] },
            "apoyo-recibido": { externas: [] },
          },
        }),
      ),
    );

    wizard.unmount();
    const reopened = admission(sections.map((section) =>
      section.seccion === "apoyo-recibido"
        ? { ...section, contenido: { externas: [] } }
        : section,
    ));
    apiMocks.getAdmission.mockResolvedValue({
      data: { ...reopened.data, version: 2, sinReferenciaExterna: true },
    });
    renderWizard();
    fireEvent.click(await screen.findByRole("button", { name: /Referencias.*Guardada/ }));
    expect(screen.getByRole("button", { name: "Quitar Ninguna" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Actualizar" })).toBeDisabled();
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
      await screen.findByText("¿Quién realizó la entrevista? Persona creadora"),
    ).toBeInTheDocument();
    expect(
      screen.queryByLabelText("¿Quién realizó la entrevista?"),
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
