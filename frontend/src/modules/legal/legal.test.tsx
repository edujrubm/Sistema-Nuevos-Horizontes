import { renderWithQueryClient as render } from "@/test-utils/render-query";
import { ApiError } from "@/shared/api/api-error";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router-dom";
import { CapacidadesContext } from "@/app/capacidades";
import { BeneficiariaContext } from "@/shared/context/area-record-context";

import { api as records } from "@/shared/api/area-records";
import { soloLectura, type Capacidades, type Ficha } from "@/shared/types/api";
import { legalApi } from "./api/legal-api";
import { LegalEditorPage } from "./pages/LegalEditorPage";
import { LegalListPage } from "./pages/LegalListPage";
import { AppLayout } from "@/app/layouts/AppLayout";
import * as auth from "@/modules/auth/AuthContext";
const { AuthProvider } = auth;

const caps: Capacidades = Object.fromEntries(
  Object.keys(soloLectura).map((key) => [key, true]),
) as unknown as Capacidades;
const record: Ficha = {
  id: "12",
  tipo: "LEGAL",
  estado: "BORRADOR",
  version: 1,
  profesionalId: "1",
  fechaAtencion: "2026-11-12T16:00:00Z",
  creadoEn: "2026-11-12T17:00:00Z",
  detalle: { demandadoNombreDeclarado: "Parte sintética" },
};
function mount(
  path: string,
  reference = false,
  list = false,
  capabilities = caps,
) {
  const element = (
    <CapacidadesContext.Provider value={capabilities}>
      <BeneficiariaContext.Provider
        value={{
          id: "100",
          nombre: "Actora sintética",
          cuiEnmascarado: null,
          fechaNacimiento: null,
          ocupacionId: null,
          estadoCivilId: null,
          residencia: null,
          fichaInicial: null,
        }}
      >
        {list ? (
          <LegalListPage reference={reference} />
        ) : (
          <LegalEditorPage reference={reference} />
        )}
      </BeneficiariaContext.Provider>
    </CapacidadesContext.Provider>
  );
  const router = createMemoryRouter(
    [
      { path: "/beneficiarias/:beneficiariaId/legal/nueva", element },
      { path: "/beneficiarias/:beneficiariaId/legal/:fichaId", element },
      { path: "/beneficiarias/:beneficiariaId/legal", element },
      { path: "/beneficiarias/:beneficiariaId/referencias/:fichaId", element },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
describe("Legal: formularios y rutas propias", () => {

  it("habilita la captura con la capacidad efectiva de gestionar fichas legales", () => {
    vi.spyOn(auth, "useCan").mockImplementation(
      (accion, recurso) => accion === "gestionar" && recurso === "fichas_legales",
    );
    mount("/beneficiarias/100/legal/nueva", false, false, soloLectura);
    expect(screen.getByRole("textbox", { name: "Demandado" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeInTheDocument();
  });

  it("presenta navegación de Legal sin opciones de admisión", () => {
    const useAuth = auth.useAuth;
    vi.spyOn(auth, "useAuth").mockImplementation(() => ({
      ...useAuth(),
      can: (action, resource) => action === "consultar" && resource === "fichas_legales",
    }));
    const router = createMemoryRouter(
      [
        {
          element: <AppLayout />,
          children: [
            {
              path: "/beneficiarias/:id/legal",
              element: <p>Vista de prueba</p>,
            },
          ],
        },
      ],
      { initialEntries: ["/beneficiarias/100/legal"] },
    );
    render(
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>,
    );
    const sidebar = within(screen.getByLabelText("Navegación principal"));
    expect(sidebar.getByRole("link", { name: "Ficha Legal" })).toHaveAttribute(
      "href",
      "/beneficiarias/100/legal",
    );
    expect(
      sidebar.getByRole("link", { name: "Referencias legales" }),
    ).toHaveAttribute("href", "/beneficiarias/100/referencias");
    expect(
      sidebar.queryByRole("link", { name: "Nueva ficha inicial" }),
    ).not.toBeInTheDocument();
  });
  it("crea LEGAL mediante el motor común, nunca SOCIAL", async () => {
    const create = vi.spyOn(records, "crearFicha").mockResolvedValue(record);
    await legalApi.create("100", false, {
      fechaAtencion: record.fechaAtencion,
      profesionalId: "1",
      detalle: {},
    });
    expect(create).toHaveBeenCalledWith(
      "100",
      expect.objectContaining({ tipo: "LEGAL" }),
    );
  });
  it("permite crear una ficha desde la ruta nueva y reabrirla", async () => {
    const create = vi.spyOn(legalApi, "create").mockResolvedValue(record);
    vi.spyOn(legalApi, "get").mockResolvedValue(record);
    const router = mount("/beneficiarias/100/legal/nueva");
    await screen.findByLabelText("Fecha de atención");
    fireEvent.change(screen.getByLabelText("Fecha de atención"), {
      target: { value: "2026-11-12T10:00" },
    });
    fireEvent.change(screen.getByLabelText("Identificador del profesional"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("Demandado"), {
      target: { value: "Parte sintética" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        "100",
        false,
        expect.objectContaining({ fechaAtencion: "2026-11-12T16:00:00.000Z" }),
      ),
    );
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(
        "/beneficiarias/100/legal/12",
      ),
    );
  });
  it("conserva los cambios si falla el guardado", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue(record);
    vi.spyOn(legalApi, "save").mockRejectedValue(
      new ApiError({
        estado: 503,
        codigo: "BASE_DATOS_NO_DISPONIBLE",
        mensaje: "El servicio no está disponible.",
        errores: [],
        idSolicitud: "no-disponible",
      }),
    );
    mount("/beneficiarias/100/legal/12");
    const input = await screen.findByLabelText("Demandado");
    fireEvent.change(input, {
      target: { value: "Cambio que debe conservarse" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await screen.findByRole("alert");
    expect(input).toHaveValue("Cambio que debe conservarse");
  });
  it("muestra cuatro secciones y confirma solo después de guardar y revisar", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue(record);
    const save = vi
      .spyOn(legalApi, "save")
      .mockResolvedValue({ ...record, version: 2 });
    const confirm = vi
      .spyOn(legalApi, "confirm")
      .mockResolvedValue({ ...record, estado: "CONFIRMADO", version: 3 });
    mount("/beneficiarias/100/legal/12");
    fireEvent.change(await screen.findByLabelText("Demandado"), {
      target: { value: "Parte sintética modificada" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "4 Diligenciamiento" }),
    );
    expect(
      screen.queryByRole("button", { name: "Siguiente página" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Revisar y confirmar" }),
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Revisar y confirmar" }),
      ).toBeEnabled(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Revisar y confirmar" }),
    );
    expect(confirm).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar definitivamente" }),
    );
    await waitFor(() => expect(confirm).toHaveBeenCalledWith("12", false, 2));
    await screen.findByText(
      "La información se muestra en modo de solo lectura.",
    );
  });
  it("no ofrece escrituras sin capacidades", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue(record);
    mount("/beneficiarias/100/legal/12", false, false, soloLectura);
    await screen.findByText("Parte sintética");
    expect(
      screen.queryByRole("button", { name: "Guardar borrador" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Revisar y confirmar" }),
    ).not.toBeInTheDocument();
  });
  it.each(["NO_BORRADOR", "NO_CONFIRMADO"])(
    "mantiene en solo lectura una referencia con el estado desconocido %s",
    async (estado) => {
      vi.spyOn(legalApi, "get").mockResolvedValue({
        ...record,
        tipo: "REFERENCIA_LEGAL",
        estado,
        detalle: { destino: "Entidad sintética", motivoReferencia: "Prueba" },
      });
      mount("/beneficiarias/100/referencias/12", true);
      await screen.findByText("Entidad sintética");

      expect(screen.queryByRole("button", { name: "Guardar borrador" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Revisar y confirmar" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Iniciar corrección" })).not.toBeInTheDocument();
    },
  );

  it("bloquea guardar después de un conflicto y conserva el texto", async () => {
    const get = vi.spyOn(legalApi, "get").mockResolvedValue(record);
    const save = vi.spyOn(legalApi, "save").mockRejectedValue(
      new ApiError({
        estado: 409,
        codigo: "VERSION_DESACTUALIZADA",
        mensaje: "Otra persona modificó este registro.",
        errores: [],
        idSolicitud: "no-disponible",
      }),
    );
    mount("/beneficiarias/100/legal/12");
    fireEvent.change(await screen.findByLabelText("Demandado"), {
      target: { value: "Texto local" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await screen.findByRole("alert");
    expect(screen.getByText("Texto local")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Guardar borrador" }),
    ).toBeDisabled();

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      get.mockRejectedValueOnce(new Error("Sin conexión"));
      await userEvent.click(screen.getByRole("button", { name: "Volver a intentar" }));
      await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
      expect(await screen.findByText("Texto local")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();

      get.mockResolvedValueOnce({
        ...record,
        version: 2,
        detalle: { demandadoNombreDeclarado: "Versión vigente" },
      });
      await userEvent.click(screen.getByRole("button", { name: "Volver a intentar" }));
      await waitFor(() => expect(screen.getByLabelText("Demandado")).toHaveValue("Versión vigente"));
      expect(screen.queryByRole("button", { name: "Volver a intentar" })).not.toBeInTheDocument();
      expect(save).toHaveBeenCalledTimes(1);
    } finally {
      confirm.mockRestore();
    }
  });
  it("permite corregir referencias confirmadas con motivo", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue({
      ...record,
      tipo: "REFERENCIA_LEGAL",
      estado: "CONFIRMADO",
      detalle: { destino: "Entidad sintética", motivoReferencia: "Prueba" },
    });
    const save = vi.spyOn(legalApi, "save").mockResolvedValue(record);
    mount("/beneficiarias/100/referencias/12", true);
    await userEvent.click(
      await screen.findByRole("button", { name: "Iniciar corrección" }),
    );
    fireEvent.change(screen.getByLabelText("Origen"), {
      target: { value: "Origen sintético" },
    });
    expect(
      screen.getByRole("button", { name: "Guardar borrador" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Motivo de la corrección"), {
      target: { value: "Corrección documentada" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        "12",
        true,
        1,
        "Corrección documentada",
        expect.objectContaining({ origen: "Origen sintético" }),
      ),
    );
  });
  it("impide enviar una corrección que elimina el destino de la referencia", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue({
      ...record,
      tipo: "REFERENCIA_LEGAL",
      estado: "CONFIRMADO",
      detalle: { destino: "Entidad sintética", motivoReferencia: "Prueba" },
    });
    const save = vi.spyOn(legalApi, "save");
    mount("/beneficiarias/100/referencias/12", true);
    await userEvent.click(
      await screen.findByRole("button", { name: "Iniciar corrección" }),
    );
    fireEvent.change(screen.getByLabelText("Motivo de la corrección"), {
      target: { value: "Corrección documentada" },
    });
    const destino = screen.getByLabelText(/destino/i);
    fireEvent.change(destino, { target: { value: "   " } });

    expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();
    expect(screen.getByText("Completa el destino y el motivo de la referencia.")).toBeVisible();
    const form = destino.closest("form");
    if (!form) throw new Error("Formulario de referencia no encontrado");
    fireEvent.submit(form);
    expect(save).not.toHaveBeenCalled();
  });

  it("conserva el motivo cuando falla el descarte desde el listado", async () => {
    vi.spyOn(legalApi, "list").mockResolvedValue({
      datos: [record],
      pagina: 1,
      limite: 20,
      total: 1,
    });
    vi.spyOn(legalApi, "discard").mockRejectedValue(
      new ApiError({
        estado: 503,
        codigo: "BASE_DATOS_NO_DISPONIBLE",
        mensaje: "No disponible.",
        errores: [],
        idSolicitud: "no-disponible",
      }),
    );
    mount("/beneficiarias/100/legal", false, true);
    await userEvent.click(
      await screen.findByRole("button", { name: "Descartar borrador" }),
    );
    fireEvent.change(screen.getByLabelText("Motivo del descarte"), {
      target: { value: "Borrador duplicado" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Descartar definitivamente" }),
    );
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Motivo del descarte")).toHaveValue(
      "Borrador duplicado",
    );
  });
  it("impide presentar una ficha de otra área como Legal", async () => {
    vi.spyOn(records, "ficha").mockResolvedValue({ ...record, tipo: "SOCIAL" });
    await expect(
      legalApi.get("12", false, new AbortController().signal, "100"),
    ).rejects.toMatchObject({ codigo: "REGISTRO_NO_ENCONTRADO" });
  });
});

describe("Legal: protección de escrituras y estado del editor", () => {
  it.each(["RESPUESTA_NO_RECIBIDA", "RESULTADO_OPERACION_INCIERTO"])(
    "bloquea repetir una creación con resultado incierto: %s",
    async (codigo) => {
      const crear = vi.spyOn(legalApi, "create").mockRejectedValue(
        new ApiError({
          estado: 503,
          codigo: codigo,
          mensaje: "Consulta el listado antes de volver a guardar.",
          errores: [],
          idSolicitud: "no-disponible",
        }),
      );
      mount("/beneficiarias/100/legal/nueva");
      fireEvent.change(await screen.findByLabelText("Fecha de atención"), {
        target: { value: "2026-11-12T10:00" },
      });
      fireEvent.change(screen.getByLabelText("Identificador del profesional"), {
        target: { value: "1" },
      });
      fireEvent.change(screen.getByLabelText("Demandado"), {
        target: { value: "Texto sintético conservado" },
      });
      await userEvent.click(
        screen.getByRole("button", { name: "Guardar borrador" }),
      );
      await screen.findByRole("alert");
      const guardar = screen.getByRole("button", { name: "Guardar borrador" });
      expect(guardar).toBeDisabled();
      expect(
        screen.getByText("Texto sintético conservado"),
      ).toBeInTheDocument();
      await userEvent.click(guardar);
      expect(crear).toHaveBeenCalledTimes(1);
    },
  );

  it("retira el aviso de solo consulta mientras se corrige una referencia", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue({
      ...record,
      tipo: "REFERENCIA_LEGAL",
      estado: "CONFIRMADO",
      detalle: {
        destino: "Destino sintético",
        motivoReferencia: "Motivo sintético",
      },
    });
    mount("/beneficiarias/100/referencias/12", true);
    await userEvent.click(
      await screen.findByRole("button", { name: "Iniciar corrección" }),
    );
    expect(screen.getByLabelText("Origen")).toBeEnabled();
    expect(
      screen.queryByText("Registro en modo de consulta."),
    ).not.toBeInTheDocument();
  });
});

describe("Legal: errores de campo y profesional de prueba", () => {
  it("señala el profesional y enfoca el campo desde el resumen sin perder datos", async () => {
    vi.spyOn(legalApi, "create").mockRejectedValue(
      new ApiError({
        estado: 400,
        codigo: "DATOS_INVALIDOS",
        mensaje: "Revisa los datos señalados.",
        errores: [
          {
            campo: "profesionalId",
            mensaje: "El profesional seleccionado no existe.",
          },
        ],
        idSolicitud: "SOL-prueba-campo",
      }),
    );
    mount("/beneficiarias/100/legal/nueva");
    fireEvent.change(await screen.findByLabelText("Fecha de atención"), {
      target: { value: "2026-11-13T10:00" },
    });
    fireEvent.change(screen.getByLabelText("Identificador del profesional"), {
      target: { value: "99999" },
    });
    fireEvent.change(screen.getByLabelText("Demandado"), {
      target: { value: "Texto sintético conservado" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    const enlace = await screen.findByRole("link", {
      name: /Identificador del profesional: El profesional seleccionado no existe/,
    });
    const campo = screen.getByLabelText("Identificador del profesional");
    expect(campo).toHaveAttribute("aria-invalid", "true");
    expect(campo).toHaveAccessibleDescription(
      "El profesional seleccionado no existe.",
    );
    expect(screen.getByLabelText("Demandado")).toHaveValue(
      "Texto sintético conservado",
    );
    expect(screen.getByText("Solicitud: SOL-prueba-campo")).toBeInTheDocument();
    await userEvent.click(enlace);
    await waitFor(() => expect(campo).toHaveFocus());
  });

  it("abre la sección de un campo inválido y conserva los datos de otras secciones", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue(record);
    vi.spyOn(legalApi, "save").mockRejectedValue(
      new ApiError({
        estado: 400,
        codigo: "DATOS_INVALIDOS",
        mensaje: "Revisa los datos señalados.",
        errores: [
          {
            campo: "detalle.inicioProcesoFecha",
            mensaje: "Ingresa una fecha válida.",
          },
        ],
        idSolicitud: "no-disponible",
      }),
    );
    mount("/beneficiarias/100/legal/12");
    fireEvent.change(await screen.findByLabelText("Demandado"), {
      target: { value: "Texto sintético conservado" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await userEvent.click(
      await screen.findByRole("link", {
        name: "Fecha de inicio: Ingresa una fecha válida.",
      }),
    );
    const fecha = await screen.findByLabelText("Fecha de inicio");
    expect(fecha).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(fecha).toHaveFocus());
    await userEvent.click(
      screen.getByRole("button", { name: "1 Partes y fecha" }),
    );
    expect(screen.getByLabelText("Demandado")).toHaveValue(
      "Texto sintético conservado",
    );
  });

  it("acepta 0067 y envía el identificador numérico canónico 67", async () => {
    const crear = vi
      .spyOn(legalApi, "create")
      .mockResolvedValue({ ...record, profesionalId: "67" });
    vi.spyOn(legalApi, "get").mockResolvedValue({
      ...record,
      profesionalId: "67",
    });
    mount("/beneficiarias/100/legal/nueva");
    fireEvent.change(await screen.findByLabelText("Fecha de atención"), {
      target: { value: "2026-11-13T10:00" },
    });
    fireEvent.change(screen.getByLabelText("Identificador del profesional"), {
      target: { value: "0067" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(() =>
      expect(crear).toHaveBeenCalledWith(
        "100",
        false,
        expect.objectContaining({ profesionalId: "67" }),
      ),
    );
  });
  it("agrupa varios mensajes del mismo campo en un único enlace", async () => {
    vi.spyOn(legalApi, "get").mockResolvedValue(record);
    vi.spyOn(legalApi, "save").mockRejectedValue(
      new ApiError({
        estado: 400,
        codigo: "DATOS_INVALIDOS",
        mensaje: "Revisa los datos señalados.",
        errores: [
          { campo: "detalle.juzgado", mensaje: "Ingresa texto válido." },
          { campo: "detalle.juzgado", mensaje: "Revisa este campo." },
        ],
        idSolicitud: "no-disponible",
      }),
    );
    mount("/beneficiarias/100/legal/12");
    fireEvent.change(await screen.findByLabelText("Demandado"), {
      target: { value: "Cambio sintético" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    const enlaces = await screen.findAllByRole("link", {
      name: "Juzgado: Ingresa texto válido. Revisa este campo.",
    });
    expect(enlaces).toHaveLength(1);
  });
});

it("señala la cabecera inválida sin perder el borrador ni enviar una petición", async () => {
  const create = vi.spyOn(legalApi, "create");
  mount("/beneficiarias/100/legal/nueva");
  const attention = await screen.findByLabelText("Fecha de atención");
  expect(attention).not.toHaveValue("");
  fireEvent.change(attention, { target: { value: "" } });
  fireEvent.change(
    await screen.findByLabelText("Identificador del profesional"),
    { target: { value: "0" } },
  );
  await userEvent.click(
    screen.getByRole("button", { name: "Guardar borrador" }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("Fecha de atención")).toHaveAttribute(
      "aria-invalid",
      "true",
    ),
  );
  expect(
    screen.getByLabelText("Identificador del profesional"),
  ).toHaveAttribute("aria-invalid", "true");
  expect(create).not.toHaveBeenCalled();
});
