import { describe, it, expect, vi, afterEach } from "vitest";
import {
  cargarDocumento,
  descargarDocumento,
  validarPdf,
  listarDocumentos,
} from "./api";
import {
  clearAuthSession,
  currentAccessToken,
  writeAuthSession,
} from "@/modules/auth/auth-storage";

afterEach(() => {
  clearAuthSession();
  vi.unstubAllGlobals();
});

function prepararSesionSintetica(accessToken = "token-sintetico") {
  writeAuthSession({
    accessToken,
    expiresAt: Date.now() + 60_000,
    mustChangePassword: false,
    user: {
      id: "1",
      username: "qa",
      employeeId: "1",
      employeeName: "Prueba",
      roleId: "1",
      role: "pruebas",
      areaId: null,
    },
  });
}
describe("Transporte documental", () => {
  it("rechaza vacío, imágenes y más de 20 MiB", () => {
    expect(
      validarPdf(new File([], "a.pdf", { type: "application/pdf" })),
    ).toMatch(/vacío/);
    expect(
      validarPdf(new File(["x"], "a.jpg", { type: "image/jpeg" })),
    ).toMatch(/PDF/);
    expect(
      validarPdf(
        new File([new Uint8Array(20 * 1024 * 1024 + 1)], "a.pdf", {
          type: "application/pdf",
        }),
      ),
    ).toMatch(/20 MB/);
  });
  it("mantiene el límite de tamaño exacto", () =>
    expect(
      validarPdf(
        new File([new Uint8Array(20 * 1024 * 1024)], "a.pdf", {
          type: "application/pdf",
        }),
      ),
    ).toBeUndefined());
  it("envía la sesión y permite al navegador definir el multipart", async () => {
    prepararSesionSintetica();
    const xhr = {
      open: vi.fn(),
      send: vi.fn(),
      setRequestHeader: vi.fn(),
      upload: {},
      status: 201,
      responseText: '{"id":"9"}',
      onload: () => {},
    };
    vi.stubGlobal(
      "XMLHttpRequest",
      vi.fn(function () {
        return xhr;
      }),
    );
    const body = new FormData();
    const promise = cargarDocumento(
      "100",
      body,
      vi.fn(),
      new AbortController().signal,
    );
    expect(xhr.setRequestHeader).toHaveBeenCalledWith(
      "Accept",
      "application/json",
    );
    expect(xhr.setRequestHeader).toHaveBeenCalledWith(
      "Authorization",
      "Bearer token-sintetico",
    );
    expect(xhr.setRequestHeader).not.toHaveBeenCalledWith(
      "Content-Type",
      expect.anything(),
    );
    xhr.onload();
    expect(await promise).toEqual({ id: "9" });
  });
  it("una cancelación produce resultado incierto, no éxito ni reintento", async () => {
    const xhr = {
      open: vi.fn(),
      send: vi.fn(),
      setRequestHeader: vi.fn(),
      upload: {},
      onabort: () => {},
      abort: () => xhr.onabort(),
    };
    vi.stubGlobal(
      "XMLHttpRequest",
      vi.fn(function () {
        return xhr;
      }),
    );
    const control = new AbortController();
    const p = cargarDocumento("100", new FormData(), vi.fn(), control.signal);
    control.abort();
    await expect(p).rejects.toMatchObject({
      body: { codigo: "RESULTADO_OPERACION_INCIERTO" },
    });
    expect(xhr.send).toHaveBeenCalledTimes(1);
  });
  it("envía la sesión al descargar el archivo PDF", async () => {
    prepararSesionSintetica();
    const pdf = new Blob(["%PDF"], { type: "application/pdf" });
    const fetch = vi.fn().mockResolvedValue(
      new Response(pdf, {
        headers: { "Content-Type": "application/pdf" },
      }),
    );
    vi.stubGlobal("fetch", fetch);

    await expect(descargarDocumento("9")).resolves.toMatchObject({
      type: "application/pdf",
    });
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/documentos/9/archivo",
      expect.objectContaining({
        headers: expect.any(Headers),
      }),
    );
    const headers = fetch.mock.calls[0][1].headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer token-sintetico");
    expect(headers.get("Accept")).toBe("application/pdf");
  });
  it("conserva la sesión renovada cuando una descarga anterior recibe 401", async () => {
    prepararSesionSintetica();
    vi.stubGlobal("fetch", vi.fn(async () => {
      prepararSesionSintetica("token-renovado");
      return new Response(null, { status: 401 });
    }));

    await expect(descargarDocumento("9")).rejects.toMatchObject({ estado: 401 });
    expect(currentAccessToken()).toBe("token-renovado");
  });
  it("codifica búsquedas sin modificar la ruta ni los IDs", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ datos: [] }) });
    vi.stubGlobal("fetch", fetch);
    await listarDocumentos("9007199254740993", {
      pagina: 2,
      buscar: "A&B",
      categoria: "Plan",
      estado: "VIGENTE",
    });
    expect(fetch.mock.calls[0][0]).toContain("buscar=A%26B");
    expect(fetch.mock.calls[0][0]).toContain("9007199254740993");
  });
});
