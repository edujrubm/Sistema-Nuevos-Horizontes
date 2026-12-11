import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { ApiError } from "@/shared/api/api-error";
const mocks = vi.hoisted(() => ({
  contextoDocumentos: vi.fn(),
  listarDocumentos: vi.fn(),
  versionesDocumentos: vi.fn(),
  cargarDocumento: vi.fn(),
  anularDocumento: vi.fn(),
  descargarDocumento: vi.fn(),
}));
vi.mock("./api", async (original) => ({
  ...(await original<typeof import("./api")>()),
  ...mocks,
}));
vi.mock("@/modules/beneficiaries/api/beneficiaries-api", () => ({
  getBeneficiary: vi
    .fn()
    .mockResolvedValue({ id: "100", nombre: "Beneficiaria sintética" }),
}));
import { DocumentsCase } from "./DocumentsPage";
const doc = {
  id: "9007199254740993",
  formularioId: "2",
  categoria: "Constancia",
  nombreDocumento: "<img src=x onerror=alert(1)>",
  tamanoBytes: "1024",
  versionDocumento: 1,
  versionRegistro: 2,
  cargadoEn: "2026-11-11T12:00:00Z",
  fechaDocumento: null,
  descripcion: null,
  estado: "VIGENTE",
  anuladoEn: null,
  cargadoPor: "1",
};
function page(initialSocialForm?: string, initialGuarderiaForm?: string) {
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
        <DocumentsCase
          id="100"
          initialSocialForm={initialSocialForm}
          initialGuarderiaForm={initialGuarderiaForm}
        />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.contextoDocumentos.mockResolvedValue({
    area: "Legal",
    formularios: [{ id: "2", tipo: "LEGAL" }],
    categorias: ["Constancia"],
    resumen: {
      documentosActivos: 1,
      versionesConservadas: 2,
      documentosAnulados: 0,
      tamanoBytes: "1024",
    },
    capacidades: { cargar: true, anular: true },
  });
  mocks.listarDocumentos.mockResolvedValue({
    datos: [doc],
    total: 1,
    pagina: 1,
    limite: 20,
  });
  mocks.versionesDocumentos.mockResolvedValue({ datos: [doc], total: 1 });
  mocks.cargarDocumento.mockResolvedValue(doc);
  mocks.anularDocumento.mockResolvedValue({ ...doc, anuladoEn: "2026-11-11" });
});
async function preparar() {
  page();
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "+ Agregar documento" }),
    ).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "+ Agregar documento" }));
  fireEvent.change(screen.getByLabelText("Ficha correspondiente"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Tipo de documento"), {
    target: { value: "Constancia" },
  });
  fireEvent.change(screen.getByLabelText("Fecha del documento"), {
    target: { value: "2026-11-11" },
  });
  await userEvent.upload(
    screen.getByLabelText("Archivo PDF"),
    new File(["%PDF-test"], "prueba.pdf", { type: "application/pdf" }),
  );
}
describe("Documentos funcionales", () => {
  it("precarga y bloquea la ficha Social confirmada recibida desde su editor", async () => {
    mocks.contextoDocumentos.mockResolvedValue({
      area: "Trabajo Social",
      formularios: [{ id: "20", tipo: "SOCIAL", estadoCodigo: "CONFIRMADO" }],
      categorias: [],
      resumen: {},
      capacidades: { cargar: true, anular: false },
    });
    page("20");
    await screen.findByText(
      "Carga vinculada a la ficha social #20.",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "+ Agregar documento" }),
    );
    expect(screen.getByLabelText("Ficha correspondiente")).toHaveValue("20");
    expect(screen.getByLabelText("Ficha correspondiente")).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Tipo de documento"), {
      target: { value: "Ficha firmada" },
    });
    fireEvent.change(screen.getByLabelText("Fecha del documento"), {
      target: { value: "2026-11-13" },
    });
    await userEvent.upload(
      screen.getByLabelText("Archivo PDF"),
      new File(["%PDF-test"], "firmado.pdf", { type: "application/pdf" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar documento" }),
    );
    await waitFor(() => expect(mocks.cargarDocumento).toHaveBeenCalled());
    expect(mocks.cargarDocumento.mock.calls[0][1].get("formularioId")).toBe(
      "20",
    );
  });
  it("una ficha fuera del contexto autorizado no permite iniciar carga dirigida", async () => {
    page("999999");
    await screen.findByText(
      "La ficha social solicitada no está confirmada o no pertenece a las fichas autorizadas del área.",
    );
    expect(
      screen.getByRole("button", { name: "+ Agregar documento" }),
    ).toBeDisabled();
  });
  it("un borrador Social no permite cargar su copia firmada", async () => {
    mocks.contextoDocumentos.mockResolvedValue({
      area: "Trabajo Social",
      formularios: [{ id: "20", tipo: "SOCIAL", estadoCodigo: "BORRADOR" }],
      categorias: [],
      resumen: {},
      capacidades: { cargar: true, anular: false },
    });
    page("20");
    await screen.findByText(
      "La ficha social solicitada no está confirmada o no pertenece a las fichas autorizadas del área.",
    );
    expect(
      screen.getByRole("button", { name: "+ Agregar documento" }),
    ).toBeDisabled();
  });
  it.each(["SOCIAL", "GUARDERIA"])(
    "no habilita la carga dirigida de %s para un estado con sufijo CONFIRMADO",
    async (tipo) => {
      mocks.contextoDocumentos.mockResolvedValue({
        area: "Área sintética",
        formularios: [{ id: "20", tipo, estadoCodigo: "NO_CONFIRMADO" }],
        categorias: [],
        resumen: {},
        capacidades: { cargar: true, anular: false },
      });
      page(tipo === "SOCIAL" ? "20" : undefined, tipo === "GUARDERIA" ? "20" : undefined);

      await screen.findByText(/solicitada no está confirmada/);
      expect(screen.getByRole("button", { name: "+ Agregar documento" })).toBeDisabled();
      expect(mocks.cargarDocumento).not.toHaveBeenCalled();
    },
  );

  it("muestra nombre como texto seguro, datos del área y conserva bigint", async () => {
    page();
    expect(await screen.findByText(doc.nombreDocumento)).toBeInTheDocument();
    expect(document.querySelector("img")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Versiones" }));
    await waitFor(() =>
      expect(mocks.versionesDocumentos).toHaveBeenCalledWith(
        doc.id,
        expect.any(AbortSignal),
      ),
    );
  });

  it("descarga la versión vigente como PDF sin exponer una URL permanente", async () => {
    const objectUrl = vi.fn(() => "blob:documento-sintetico");
    const revokeObjectUrl = vi.fn();
    const originalUrl = globalThis.URL;
    vi.stubGlobal("URL", {
      ...originalUrl,
      createObjectURL: objectUrl,
      revokeObjectURL: revokeObjectUrl,
    });
    const anchorClick = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const pdf = new Blob(["%PDF-sintetico"], { type: "application/pdf" });
    mocks.descargarDocumento.mockResolvedValueOnce(pdf);

    try {
      page();
      await screen.findByText(doc.nombreDocumento);
      fireEvent.click(screen.getByRole("button", { name: "Consultar" }));

      await waitFor(() => expect(mocks.descargarDocumento).toHaveBeenCalledWith(doc.id));
      expect(objectUrl).toHaveBeenCalledWith(pdf);
      expect(anchorClick).toHaveBeenCalledOnce();
      expect(revokeObjectUrl).not.toHaveBeenCalled();
    } finally {
      anchorClick.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("envía multipart y espera confirmación; no fuerza Content-Type JSON", async () => {
    await preparar();
    fireEvent.click(screen.getByRole("button", { name: "Guardar documento" }));
    await screen.findByText("Documento guardado correctamente.");
    const args = mocks.cargarDocumento.mock.calls[0];
    expect(args[0]).toBe("100");
    expect(args[1].get("formularioId")).toBe("2");
    expect(args[1].get("archivo")).toBeInstanceOf(File);
  });
  it("100% enviado no equivale a documento guardado; permite cancelar", async () => {
    let signal: AbortSignal | undefined;
    mocks.cargarDocumento.mockImplementation((_id, _form, progress, s) => {
      signal = s;
      progress(100);
      return new Promise(() => {});
    });
    await preparar();
    fireEvent.click(screen.getByRole("button", { name: "Guardar documento" }));
    expect(
      await screen.findByText(
        "Archivo enviado. Esperando confirmación del servidor…",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Documento guardado correctamente/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar envío" }));
    expect(signal?.aborted).toBe(true);
  });
  it("valida PDF y tamaño antes de solicitar la carga", async () => {
    await preparar();
    fireEvent.change(screen.getByLabelText("Archivo PDF"), {
      target: {
        files: [new File(["image"], "foto.png", { type: "image/png" })],
      },
    });
    expect(
      screen.getByRole("button", { name: "Guardar documento" }),
    ).toBeDisabled();
    expect(mocks.cargarDocumento).not.toHaveBeenCalled();
  });
  it("un error de conexión bloquea repetir hasta consultar el estado", async () => {
    mocks.cargarDocumento.mockRejectedValue(
      new ApiError({
        estado: 0,
        codigo: "RESULTADO_OPERACION_INCIERTO",
        mensaje: "Sin confirmación",
        errores: [],
        idSolicitud: "",
      }),
    );
    await preparar();
    fireEvent.click(screen.getByRole("button", { name: "Guardar documento" }));
    await screen.findByText("Carga sin confirmación");
    expect(
      screen.getByRole("button", { name: "Guardar documento" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Consultar estado de documentos" }),
    );
    await waitFor(() =>
      expect(mocks.listarDocumentos.mock.calls.length).toBeGreaterThan(1),
    );
  });
  it("exige motivo y versión vigente para anular sin borrado físico", async () => {
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Anular" }));
    expect(
      screen.getByRole("button", { name: "Confirmar anulación" }),
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Motivo de anulación"), {
      target: { value: "Archivo incorrecto" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar anulación" }),
    );
    await waitFor(() =>
      expect(mocks.anularDocumento).toHaveBeenCalledWith(
        doc,
        "Archivo incorrecto",
      ),
    );
  });
  it("envía una sola anulación si se confirma dos veces en el mismo ciclo", async () => {
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Anular" }));
    fireEvent.change(screen.getByLabelText("Motivo de anulación"), {
      target: { value: "Motivo sintético" },
    });
    const confirmar = screen.getByRole("button", { name: "Confirmar anulación" });

    act(() => {
      confirmar.click();
      confirmar.click();
    });

    await screen.findByText("Documento anulado. Se conserva el archivo y su historial.");
    expect(mocks.anularDocumento).toHaveBeenCalledTimes(1);
  });

  it("consulta la versión exacta tras una anulación sin respuesta", async () => {
    mocks.anularDocumento.mockRejectedValueOnce(new ApiError({
      estado: 0,
      codigo: "RESPUESTA_NO_RECIBIDA",
      mensaje: "Sin confirmación",
      errores: [],
      idSolicitud: "no-disponible",
    }));
    mocks.versionesDocumentos.mockRejectedValueOnce(new Error("Sin conexión"));
    page();
    fireEvent.click(await screen.findByRole("button", { name: "Anular" }));
    fireEvent.change(screen.getByLabelText("Motivo de anulación"), {
      target: { value: "Motivo sintético" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirmar anulación" }));
    await screen.findByText("Anulación sin confirmación");
    expect(screen.getByRole("button", { name: "Anular" })).toBeDisabled();

    const consultar = screen.getByRole("button", { name: "Consultar estado de documentos" });
    fireEvent.click(consultar);
    await screen.findByText(/comprueba la conexión/i);
    expect(screen.getByRole("button", { name: "Anular" })).toBeDisabled();

    const anulado = { ...doc, estado: "ANULADO", anuladoEn: "2026-11-11" };
    mocks.versionesDocumentos.mockResolvedValueOnce({ datos: [anulado], total: 1 });
    mocks.listarDocumentos.mockResolvedValue({ datos: [anulado], total: 1, pagina: 1, limite: 20 });
    fireEvent.click(consultar);

    await screen.findByText("El documento ya está anulado.");
    expect(mocks.versionesDocumentos).toHaveBeenCalledWith(doc.id);
    expect(mocks.anularDocumento).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Anular" })).not.toBeInTheDocument();
  });

  it("la nueva versión conserva ficha y exige motivo", async () => {
    page();
    fireEvent.click(
      await screen.findByRole("button", { name: "Nueva versión" }),
    );
    expect(screen.getByLabelText("Ficha correspondiente")).toBeDisabled();
    expect(screen.getByLabelText("Motivo del cambio")).toBeRequired();
  });

  it("envía una nueva versión con archivo, ficha y motivo de cambio", async () => {
    const uploaded = new File(["%PDF-version-2"], "actualizacion.pdf", {
      type: "application/pdf",
    });
    mocks.cargarDocumento.mockResolvedValueOnce({
      ...doc,
      id: "9007199254740994",
      versionDocumento: 2,
    });
    page();

    fireEvent.click(await screen.findByRole("button", { name: "Nueva versión" }));
    fireEvent.change(screen.getByLabelText("Fecha del documento"), {
      target: { value: "2026-12-09" },
    });
    fireEvent.change(screen.getByLabelText("Motivo del cambio"), {
      target: { value: "Se adjunta copia legible" },
    });
    await userEvent.upload(screen.getByLabelText("Archivo PDF"), uploaded);
    fireEvent.click(screen.getByRole("button", { name: "Guardar documento" }));

    await screen.findByText("Documento guardado correctamente.");
    const [beneficiaryId, form] = mocks.cargarDocumento.mock.calls[0];
    expect(beneficiaryId).toBe("100");
    expect(form.get("documentoAnteriorId")).toBe(doc.id);
    expect(form.get("formularioId")).toBe(doc.formularioId);
    expect(form.get("motivoCambio")).toBe("Se adjunta copia legible");
    expect(form.get("archivo")).toBeInstanceOf(File);
    expect((form.get("archivo") as File).name).toBe("actualizacion.pdf");
  });

  it("filtra en servidor y reinicia página", async () => {
    page();
    await screen.findByText(doc.nombreDocumento);
    fireEvent.change(screen.getByLabelText("Buscar documento"), {
      target: { value: "Constancia" },
    });
    await waitFor(() =>
      expect(mocks.listarDocumentos).toHaveBeenLastCalledWith(
        "100",
        expect.objectContaining({ buscar: "Constancia", pagina: 1 }),
        expect.any(AbortSignal),
      ),
    );
  });
});

it("no presenta mensajes técnicos en inglés al fallar la red", async () => {
  mocks.listarDocumentos.mockRejectedValue(
    new Error("Failed to fetch SQL password"),
  );
  page();
  expect(
    await screen.findByRole("button", { name: "Reintentar consulta" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText("Failed to fetch SQL password"),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Comprueba la conexión");
});

it("vincula el PDF a la ficha confirmada de Guardería sin permitir cambiarla", async () => {
  mocks.contextoDocumentos.mockResolvedValue({
    area: "Guardería",
    formularios: [{ id: "30", tipo: "GUARDERIA", estadoCodigo: "CONFIRMADO" }],
    categorias: ["Constancia"],
    resumen: {},
    capacidades: { cargar: true, anular: false },
  });
  page(undefined, "30");
  await screen.findByText("Carga vinculada a la ficha de Guardería #30.");
  await userEvent.click(
    screen.getByRole("button", { name: "+ Agregar documento" }),
  );
  expect(screen.getByLabelText("Ficha correspondiente")).toHaveValue("30");
  expect(screen.getByLabelText("Ficha correspondiente")).toBeDisabled();
});
it("bloquea una ficha dirigida de Guardería ajena al contexto", async () => {
  page(undefined, "999");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "+ Agregar documento" }),
    ).toBeDisabled(),
  );
  expect(mocks.cargarDocumento).not.toHaveBeenCalled();
});

it("los PDF vigentes no necesitan aprobación, incluso ante metadatos históricos", async () => {
  mocks.listarDocumentos.mockResolvedValue({datos:[{...doc,estadoRevisionCodigo:"BORRADOR"}],total:1,pagina:1,limite:20});
  page();
  await screen.findByText(doc.nombreDocumento);
  expect(screen.queryByText("Pendientes de revisión")).not.toBeInTheDocument();
  expect(screen.queryByRole("option",{name:"Borrador"})).not.toBeInTheDocument();
  expect(screen.queryByText("Borrador",{selector:"span"})).not.toBeInTheDocument();
  expect(screen.getByText("Vigente",{selector:"span"})).toBeVisible();
});
