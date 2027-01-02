import { renderWithQueryClient as render } from "@/test-utils/render-query";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { AuthProvider } from "@/modules/auth/AuthContext";
import { BeneficiariaContext } from "@/shared/context/area-record-context";
import { GuarderiaEditorPage } from "./index";
import { writeAuthSession } from "@/modules/auth/auth-storage";

// Solo el ejecutor de PostgreSQL desechable proporciona este destino.
it.skipIf(!process.env.GUARDERIA_LIVE_API)(
  "React guarda y recupera la ficha mediante HTTP y PostgreSQL reales",
  async () => {
    expect(process.env.GUARDERIA_LIVE_API).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/,
    );
    const accessToken = process.env.GUARDERIA_LIVE_TOKEN;
    expect(accessToken).toBeTruthy();
    if (!accessToken) throw new Error("La prueba requiere una sesión del laboratorio.");
    writeAuthSession({
      accessToken,
      expiresAt: Date.now() + 60_000,
      mustChangePassword: false,
      user: {
        id: "1", username: "laboratorio-local", employeeId: "1",
        employeeName: "Empleado sintético", roleId: "", role: "trabajador_guarderia", areaId: null,
      },
    });
    const consultar = (url: string) => fetch(url, {
      headers: { Authorization: "Bearer " + accessToken },
    });
    const persona = await consultar(
      process.env.GUARDERIA_LIVE_API + "/beneficiarias/100",
    ).then((r) => r.json());
    const router = createMemoryRouter(
      [
        {
          path: "/beneficiarias/:beneficiariaId/guarderia/nueva",
          element: <GuarderiaEditorPage />,
        },
        {
          path: "/beneficiarias/:beneficiariaId/guarderia/fichas/:fichaId",
          element: <GuarderiaEditorPage />,
        },
      ],
      { initialEntries: ["/beneficiarias/100/guarderia/nueva?ninoId=101"] },
    );
    render(
      <AuthProvider>
        <BeneficiariaContext.Provider value={persona}>
          <RouterProvider router={router} />
        </BeneficiariaContext.Provider>
      </AuthProvider>,
    );
    const save = await screen.findByRole("button", {
      name: "Guardar borrador",
    });
    const fecha = screen.getByLabelText("Fecha de atención");
    await waitFor(() => expect(fecha).toBeEnabled(), { timeout: 15000 });
    fireEvent.change(screen.getByLabelText("Fecha de atención"), {
      target: { value: "2026-11-13" },
    });
    expect(save).toBeEnabled();
    await userEvent.click(save);
    await waitFor(
      () =>
        expect(router.state.location.pathname).toMatch(
          /\/guarderia\/fichas\/\d+$/,
        ),
      { timeout: 15000 },
    );
    expect(
      await screen.findByDisplayValue("2026-11-13"),
    ).toBeVisible();
    const id = router.state.location.pathname.split("/").at(-1);
    const response = await consultar(
      process.env.GUARDERIA_LIVE_API + "/formularios-area/" + id,
    );
    expect(response.status).toBe(200);
    const { data } = await response.json();
    expect(data).toMatchObject({
      tipo: "GUARDERIA",
      ninoId: "101",
      profesionalId: "1",
    });
    await userEvent.click(
      await screen.findByRole("button", { name: "Siguiente página" }),
    );
    await screen.findByText("No hay responsables registrados en esta ficha.");
    for (const [label, value] of [
      ["Nombre completo", "Elena ficticia de QA"],
      ["DPI/CUI", "0000000000012"],
      ["Teléfono", "55550012"],
    ])
      await userEvent.type(screen.getByRole("textbox", { name: new RegExp(label) }), value);
    await screen.findByRole("option", { name: "Madre" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: /Relación o parentesco/ }), "Madre");
    expect(
      screen.getByRole("button", { name: "Guardar borrador" }),
    ).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar responsable" }),
    );
    await screen.findByText(
      "Responsable guardado. Está autorizado para dejar y recoger al niño.",
    );
    const lista = await consultar(
      process.env.GUARDERIA_LIVE_API +
        `/guarderia/beneficiarias/100/fichas/${id}/responsables`,
    ).then((r) => r.json());
    expect(lista.datos).toEqual([
      expect.objectContaining({
        nombre: "Elena ficticia de QA",
        cui: "0000000000012",
        relacion: "Madre",
        formularioId: id,
      }),
    ]);
    // La página principal debe consumir la versión nueva, sin falso conflicto.
    await userEvent.click(
      screen
        .getAllByRole("button", { name: "Anterior" })
        .find((button) => !button.hasAttribute("disabled"))!,
    );
    fireEvent.change(screen.getByLabelText("Fecha de atención"), {
      target: { value: "2026-11-14" },
    });
    await userEvent.click(
      screen.getByRole("button", { name: "Guardar borrador" }),
    );
    await waitFor(
      async () => {
        const actual = await consultar(
          process.env.GUARDERIA_LIVE_API + "/formularios-area/" + id,
        ).then((r) => r.json());
        expect(actual.data.version).toBeGreaterThan(lista.version);
      },
      { timeout: 15000 },
    );
    const revisar = screen.getByRole("button", { name: "Revisar y confirmar" });
    await waitFor(() => expect(revisar).toBeEnabled());
    await userEvent.click(revisar);
    await userEvent.click(screen.getByRole("button", { name: "Confirmar definitivamente" }));
    await screen.findByText("La información se muestra en modo de solo lectura.");
    const confirmed = await consultar(
      process.env.GUARDERIA_LIVE_API + "/formularios-area/" + id,
    );
    expect(confirmed.status).toBe(200);
    expect((await confirmed.json()).data).toMatchObject({
      estado: "CONFIRMADO",
      ninoId: "101",
    });
  },
  30000,
);
