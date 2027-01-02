import { renderWithQueryClient as render } from "@/test-utils/render-query";
import { ApiError } from "@/shared/api/api-error";
import { BusquedaGuarderia } from "./components/BusquedaGuarderia";
import { responsablesApi } from "./api/responsables-api";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { CapacidadesContext } from "@/app/capacidades";
import { BeneficiariaContext } from "@/shared/context/area-record-context";
import { soloLectura, type Capacidades, type Ficha } from "@/shared/types/api";

import { guarderiaApi } from "./api/guarderia-api";
import { guarderiaRoutes } from "./routes";
import { AppLayout } from "@/app/layouts/AppLayout";
import * as auth from "@/modules/auth/AuthContext";
const { AuthProvider } = auth;
import {
  GuarderiaChildrenPage,
  GuarderiaEditorPage,
  GuarderiaListPage,
} from "./index";

const caps = Object.fromEntries(
  Object.keys(soloLectura).map((k) => [k, true]),
) as unknown as Capacidades;
const draft: Ficha = {
  id: "20",
  tipo: "GUARDERIA",
  ninoId: "101",
  estado: "BORRADOR",
  version: 3,
  profesionalId: "67",
  fechaAtencion: "2026-11-13T16:00:00Z",
  detalle: { padeceEnfermedad: false },
};
const children = [
  {
    ninoId: "100",
    nombre: "Mateo sintético",
    fechaNac: "2019-03-10",
    expedienteId: "1",
    inscrito: true,
  },
  {
    ninoId: "101",
    nombre: "Sofía sintética",
    fechaNac: "2020-09-22",
    expedienteId: "1",
    inscrito: false,
  },
];
function mount(
  path = "/beneficiarias/100/guarderia/fichas/20",
  capabilities = caps,
) {
  vi.spyOn(auth, "useCan").mockImplementation(() => capabilities === caps);
  vi.spyOn(auth, "useEmployeeId").mockReturnValue("67");
  const router = createMemoryRouter(
    [
      {
        path: "/beneficiarias/:beneficiariaId/guarderia",
        element: <GuarderiaChildrenPage />,
      },
      {
        path: "/beneficiarias/:beneficiariaId/guarderia/nueva",
        element: <GuarderiaEditorPage />,
      },
      {
        path: "/beneficiarias/:beneficiariaId/guarderia/fichas/:fichaId",
        element: <GuarderiaEditorPage />,
      },
      {
        path: "/beneficiarias/:beneficiariaId/guarderia/:hijoId",
        element: <GuarderiaListPage />,
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <CapacidadesContext.Provider value={capabilities}>
      <BeneficiariaContext.Provider
        value={{
          id: "100",
          nombre: "Beneficiaria sintética",
          cuiEnmascarado: "***0123",
          fechaNacimiento: null,
          ocupacionId: null,
          estadoCivilId: null,
          residencia: { direccionActual: "Dirección ficticia del expediente" },
          fichaInicial: null,
        }}
      >
        <RouterProvider router={router} />
      </BeneficiariaContext.Provider>
    </CapacidadesContext.Provider>,
  );
  return router;
}
beforeEach(() => {
  vi.spyOn(responsablesApi, "listar").mockResolvedValue({ datos: [], total: 0, pagina: 1, limite: 20, version: 3 });
  vi.spyOn(guarderiaApi, "children").mockResolvedValue({
    datos: children,
    puedeRegistrarHijo: true,
    total: 2,
    pagina: 1,
    limite: 25,
  });
  vi.spyOn(guarderiaApi, "catalogs").mockResolvedValue({
    etnias: [{ id: "1", nombre: "Etnia del catálogo" }],
    escolaridades: [{ id: "2", nombre: "Escolaridad del catálogo" }],
  });
  vi.spyOn(guarderiaApi, "get").mockResolvedValue(
    draft as Awaited<ReturnType<typeof guarderiaApi.get>>,
  );
});
describe("Guardería: vistas propias", () => {
  it("mantiene navegación de Guardería sin ofrecer acciones de admisión", () => {
    const useAuth = auth.useAuth;
    vi.spyOn(auth, "useAuth").mockImplementation(() => ({
      ...useAuth(),
      can: (action, resource) => action === "inscribir" && resource === "datos_infantiles",
    }));
    const router = createMemoryRouter(
      [
        {
          element: <AppLayout />,
          children: [
            {
              path: "/beneficiarias/:id/guarderia",
              element: <p>Vista Guardería</p>,
            },
          ],
        },
      ],
      { initialEntries: ["/beneficiarias/100/guarderia"] },
    );
    render(
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>,
    );
    expect(
      screen.getByRole("link", { name: "Guardería" }),
    ).toHaveAttribute("href", "/beneficiarias/100/guarderia");
    expect(
      screen.queryByRole("link", { name: "Nueva ficha inicial" }),
    ).not.toBeInTheDocument();
  });
  it("descarta desde el listado únicamente con un motivo explícito", async () => {
    vi.spyOn(guarderiaApi, "list").mockResolvedValue({
      datos: [{ ...draft, ninoId: "100" }],
      pagina: 1,
      limite: 25,
      total: 1,
      child: children[0],
    });
    const discard = vi
      .spyOn(guarderiaApi, "discard")
      .mockResolvedValue({ data: { ...draft, estado: "DESCARTADO" } });
    mount("/beneficiarias/100/guarderia/100");
    const discardButton = await screen.findByRole("button", {
      name: "Descartar borrador",
    });
    expect(screen.getByText("Guardería", { selector: "td" })).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Volver al expediente" }),
    ).toHaveAttribute("href", "/beneficiarias/100");
    expect(
      screen.queryByRole("link", { name: "Ficha social" }),
    ).not.toBeInTheDocument();
    await userEvent.click(discardButton);
    expect(
      screen.getByRole("button", { name: "Descartar definitivamente" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Motivo del descarte"), {
      target: { value: "Duplicado sintético" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Descartar definitivamente" }),
    );
    await waitFor(() =>
      expect(discard).toHaveBeenCalledWith("20", 3, "Duplicado sintético"),
    );
  });
  it("ofrece las tres acciones del niño y abre el panel de responsables sin crear ficha", async () => {
    vi.mocked(guarderiaApi.children).mockResolvedValueOnce({
      datos: [{ ...children[0], puedeDesvincular: true }],
      total: 1, pagina: 1, limite: 25, puedeRegistrarHijo: true, admisionConfirmada: false,
    });
    const responsables = vi.spyOn(guarderiaApi, "responsablesDelNino").mockResolvedValue({ datos: [] });
    mount("/beneficiarias/100/guarderia");
    expect(await screen.findByRole("button", { name: "Agregar hija o hijo" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Editar información" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Quitar" })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Nueva ficha" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Administrar responsables" }));
    expect(await screen.findByText("No hay personas autorizadas registradas.")).toBeVisible();
    expect(responsables).toHaveBeenCalledWith("100", "100", expect.any(AbortSignal));
  });

  it("abre el listado por hijo y el editor nuevo mediante las rutas de producción", async () => {
    const child = { ...children[1], puedeInscribir: true };
    vi.mocked(guarderiaApi.children).mockResolvedValue({
      datos: [child], total: 1, pagina: 1, limite: 25, admisionConfirmada: true,
    });
    vi.spyOn(guarderiaApi, "list").mockResolvedValue({
      datos: [], total: 0, pagina: 1, limite: 25, child,
    });
    vi.spyOn(auth, "useCan").mockReturnValue(true);
    vi.spyOn(auth, "useEmployeeId").mockReturnValue("67");
    const router = createMemoryRouter(
      [{ path: "/beneficiarias/:beneficiariaId", children: guarderiaRoutes }],
      { initialEntries: ["/beneficiarias/100/guarderia"] },
    );
    render(<RouterProvider router={router} />);
    await userEvent.click(await screen.findByRole("link", { name: "Ver fichas" }));
    await userEvent.click(await screen.findByRole("button", { name: "Nueva ficha" }));
    expect(await screen.findByRole("button", { name: "Guardar borrador" })).toBeVisible();
    expect(router.state.location).toMatchObject({
      pathname: "/beneficiarias/100/guarderia/nueva",
      search: expect.stringContaining("ninoId=101"),
    });
  });

  it("permite especificar Otro en el parentesco de un responsable", async () => {
    vi.mocked(guarderiaApi.children).mockResolvedValueOnce({
      datos: [{ ...children[0], puedeDesvincular: true }],
      total: 1, pagina: 1, limite: 20,
    });
    vi.spyOn(guarderiaApi, "responsablesDelNino").mockResolvedValue({ datos: [] });
    const guardar = vi.spyOn(guarderiaApi, "guardarResponsableDelNino").mockResolvedValue({ guardado: true });
    mount("/beneficiarias/100/guarderia");
    await userEvent.click(await screen.findByRole("button", { name: "Administrar responsables" }));
    await userEvent.click(await screen.findByRole("button", { name: "Agregar responsable" }));
    expect(screen.getByRole("option", { name: "Tutora/or legal" })).toBeVisible();
    await userEvent.selectOptions(screen.getByLabelText(/Parentesco/), "Otro");
    for (const [campo, value] of [
      [/Nombre completo/, "Beatriz Morales"], [/Número de documento/, "0000000713333"],
      [/Especifica el vínculo/, "Madrina"], [/Teléfono/, "55550234"],
    ] as const) {
      fireEvent.change(screen.getByLabelText(campo), { target: { value } });
    }
    await userEvent.click(screen.getByRole("button", { name: "Guardar responsable" }));
    await waitFor(() => expect(guardar).toHaveBeenCalledWith("100", "100", expect.objectContaining({ relacion: "Madrina" }), undefined));
  });

  it("muestra las tres acciones únicamente en coincidencias de hijos", async () => {
    vi.spyOn(guarderiaApi, "buscar").mockResolvedValue({
      datos: [
        { tipo: "beneficiaria", id: "9", beneficiariaId: "9", nombre: "María García", ninoId: null, nombreNino: null, nombreBeneficiaria: null },
        { tipo: "hijo", id: "37", beneficiariaId: "9", nombre: "Carlos García", ninoId: "37", nombreNino: "Carlos García", nombreBeneficiaria: "María García" },
        { tipo: "responsable", id: "4", beneficiariaId: "9", nombre: "Luisa García", ninoId: "37", nombreNino: "Carlos García", nombreBeneficiaria: "María García" },
      ],
      total: 3, pagina: 1, limite: 20,
    });
    const router = createMemoryRouter([{ path: "/", element: <BusquedaGuarderia /> }]);
    render(<RouterProvider router={router} />);
    fireEvent.change(screen.getByLabelText("Nombre o documento de identificación"), { target: { value: "García" } });
    expect(screen.queryByRole("button", { name: "Buscar en Guardería" })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "Editar información" })).toHaveAttribute("href", "/beneficiarias/9/guarderia?nino=37&accion=editar");
    expect(screen.getAllByRole("link", { name: "Administrar responsables" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Quitar" })).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Ver responsable" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver hijos en Guardería" })).toBeVisible();
  });

  it("permite al trabajador enviar una edición con motivo", async () => {
    vi.mocked(guarderiaApi.children).mockResolvedValueOnce({
      datos: [{ ...children[0], puedeDesvincular: true }],
      total: 1, pagina: 1, limite: 25, puedeAprobarDesvinculacion: false,
    });
    const editar = vi.spyOn(guarderiaApi, "editarHijo").mockResolvedValue({ estado: "PENDIENTE" });
    mount("/beneficiarias/100/guarderia");
    await userEvent.click(await screen.findByRole("button", { name: "Editar información" }));
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: "Mateo Morales" } });
    fireEvent.change(screen.getByLabelText(/Motivo del cambio/), { target: { value: "Confirmación del apellido" } });
    await userEvent.click(screen.getByRole("button", { name: "Solicitar edición" }));
    expect(await screen.findByText("La edición se envió a coordinación.")).toBeVisible();
    expect(editar).toHaveBeenCalledWith("100", "100", {
      nombre: "Mateo Morales", cui: null, fechaNacimiento: "2019-03-10", motivo: "Confirmación del apellido",
    });
  });
  it("crea para el niño elegido y normaliza el profesional sin cambiar la zona horaria", async () => {
    const create = vi.spyOn(guarderiaApi, "create").mockResolvedValue(draft);
    mount("/beneficiarias/100/guarderia/nueva?ninoId=101");
    const date = await screen.findByLabelText("Fecha de atención");
    fireEvent.change(date, { target: { value: "2026-11-13" } });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Guardar borrador" }),
      ).toBeEnabled(),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith(
        "100",
        expect.objectContaining({
          ninoId: "101",
          profesionalId: "67",
          fechaAtencion: "2026-11-13T06:00:00.000Z",
        }),
      ),
    );
  });
  it("muestra los datos básicos y permite capturar responsables en un borrador existente", async () => {
    mount();
    expect(await screen.findByText("2020-09-22")).toBeVisible();
    expect(screen.getByLabelText("Fecha de atención")).toHaveValue("2026-11-13");
    await userEvent.click(screen.getByRole("button", { name: "Siguiente página" }));
    expect(screen.getByRole("group", { name: "Agregar responsable" })).toBeVisible();
    expect(screen.queryByLabelText("Fecha de atención")).not.toBeInTheDocument();
    expect(screen.queryByText("Escolaridad y salud")).not.toBeInTheDocument();
    expect(screen.queryByText("Madre y padre")).not.toBeInTheDocument();
    expect(screen.queryByText("Situación familiar")).not.toBeInTheDocument();
  });

  it("guarda solo la cabecera del borrador y conserva por omisión el detalle histórico", async () => {
    const save = vi.spyOn(guarderiaApi, "save").mockResolvedValue(draft);
    mount();
    fireEvent.change(await screen.findByLabelText("Fecha de atención"), { target: { value: "2026-11-14" } });
    await userEvent.click(screen.getByRole("button", { name: "Guardar borrador" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("20", 3, {}, "2026-11-14T06:00:00.000Z", "67"));
  });
  it("exige revisión explícita para confirmar y deja la ficha en consulta", async () => {
    const confirm = vi
      .spyOn(guarderiaApi, "confirm")
      .mockResolvedValue({ ...draft, estado: "CONFIRMADO", version: 4 });
    mount();
    await screen.findByLabelText("Fecha de atención");
    await userEvent.click(
      screen.getByRole("button", { name: "Siguiente página" }),
    );
    expect(confirm).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "Revisar y confirmar" }),
    );
    expect(confirm).not.toHaveBeenCalled();
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar definitivamente" }),
    );
    await waitFor(() => expect(confirm).toHaveBeenCalledWith("20", 3));
    expect(
      await screen.findByText(
        "La información se muestra en modo de solo lectura.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Guardar borrador" }),
    ).not.toBeInTheDocument();
  });
  it.each(["NO_BORRADOR", "NO_CONFIRMADO"])(
    "conserva la lectura sin habilitar edición ni PDF para el estado %s",
    async (estado) => {
      vi.mocked(guarderiaApi.get).mockResolvedValueOnce({
        ...draft,
        expedienteId: "10",
        estado,
        detalle: { numeroFicha: "Ficha sintética de consulta" },
      });
      mount();
      await screen.findByLabelText("Fecha de atención");

      expect(screen.queryByRole("button", { name: "Guardar borrador" })).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Revisar y confirmar" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Adjuntar PDF" })).not.toBeInTheDocument();
    },
  );

  it("bloquea otro guardado tras un conflicto sin perder el borrador", async () => {
    const save = vi.spyOn(guarderiaApi, "save").mockRejectedValue(
      new ApiError({
        estado: 409,
        codigo: "VERSION_DESACTUALIZADA",
        mensaje: "Conflicto",
        errores: [],
        idSolicitud: "no-disponible",
      }),
    );
    mount();
    fireEvent.change(await screen.findByLabelText("Fecha de atención"), {
      target: { value: "2026-11-15" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Guardar borrador" }),
      ).toBeDisabled(),
    );
    expect(screen.getByLabelText("Fecha de atención")).toHaveValue("2026-11-15");

    const get = vi.mocked(guarderiaApi.get);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      const consultas = get.mock.calls.length;
      get.mockRejectedValueOnce(new Error("Sin conexión"));
      await userEvent.click(screen.getByRole("button", { name: "Volver a intentar" }));
      await waitFor(() => expect(get).toHaveBeenCalledTimes(consultas + 1));
      expect(await screen.findByLabelText("Fecha de atención")).toHaveValue("2026-11-15");
      expect(screen.getByRole("button", { name: "Guardar borrador" })).toBeDisabled();

      get.mockResolvedValueOnce({
        ...draft,
        expedienteId: "10",
        version: draft.version + 1,
        fechaAtencion: "2026-11-16T06:00:00Z",
      });
      await userEvent.click(screen.getByRole("button", { name: "Volver a intentar" }));
      await waitFor(() => expect(screen.getByLabelText("Fecha de atención")).toHaveValue("2026-11-16"));
      expect(screen.queryByRole("button", { name: "Volver a intentar" })).not.toBeInTheDocument();
      expect(save).toHaveBeenCalledTimes(1);
    } finally {
      confirm.mockRestore();
    }
  });
});

it("detiene el avance y señala la fecha obligatoria", async () => {
  mount();
  fireEvent.change(await screen.findByLabelText("Fecha de atención"), { target: { value: "" } });
  await userEvent.click(screen.getByRole("button", { name: "Siguiente página" }));
  expect(screen.getByLabelText("Fecha de atención")).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByText("Ingresa una fecha de atención válida.")).toBeVisible();
});
