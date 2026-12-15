import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";

const { startAdmission, searchBeneficiaryMatches } = vi.hoisted(() => ({
  startAdmission: vi.fn(),
  searchBeneficiaryMatches: vi.fn(),
}));
vi.mock("../api/admission-api", () => ({ startAdmission }));
vi.mock("@/modules/beneficiaries/api/beneficiaries-api", () => ({
  searchBeneficiaryMatches,
}));
vi.mock("@/shared/api/catalogs-api", () => ({
  getCountries: async () => ({ data: [
    { id: "1", nombre: "Guatemala" },
    { id: "2", nombre: "Honduras" },
  ] }),
  getCatalog: async () => ({ data: [] }),
  getDepartments: async () => ({ data: [{ id: "3", nombre: "Departamento de ensayo" }] }),
  getMunicipalities: async () => ({ data: [{ id: "4", nombre: "Municipio de ensayo" }] }),
}));

import { StartAdmissionPage } from "./StartAdmissionPage";

it("envía el país de nacionalidad independientemente del país de origen", async () => {
  startAdmission.mockResolvedValue({ data: { fichaInicial: { id: "1" } } });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter><StartAdmissionPage /></MemoryRouter>
    </QueryClientProvider>,
  );

  await screen.findAllByRole("option", { name: "Honduras" });
  const change = (label: RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change(/Nombre completo/, "Persona sintética");
  change(/^DPI\/CUI/, "0000000099001");
  const documentType = screen.getByRole("combobox", {
    name: /^Tipo de documento/,
  });
  expect(
    screen.queryByRole("option", { name: "Otro" }),
  ).not.toBeInTheDocument();
  const otherDocument = screen.getByRole("checkbox", { name: "Otro" });
  fireEvent.click(otherDocument);
  expect(documentType).toBeDisabled();
  expect(otherDocument).toBeChecked();
  fireEvent.click(otherDocument);
  expect(documentType).toHaveValue("DPI_CUI");
  fireEvent.click(otherDocument);
  change(/Número o identificador/, "Documento de prueba");
  change(/Especificar otro tipo/, "Tipo de prueba");
  change(/Fecha de nacimiento/, "1990-01-02");
  change(/Fecha de atención/, "2026-01-02");
  change(/País de nacionalidad/, "2");
  change(/País de origen/, "1");
  await screen.findByRole("option", { name: "Departamento de ensayo" });
  change(/Departamento de origen/, "3");
  await screen.findByRole("option", { name: "Municipio de ensayo" });
  change(/Municipio de origen/, "4");
  expect(screen.getByLabelText(/País de nacionalidad/)).toHaveValue("2");

  fireEvent.click(
    screen.getByRole("button", { name: "Crear borrador y continuar" }),
  );
  await waitFor(() =>
    expect(startAdmission).toHaveBeenCalledWith(
      expect.objectContaining({
        tipoDocumento: "OTRO",
        documentoAlternativo: "Documento de prueba",
        otroTipoDocumento: "Tipo de prueba",
        nacionalidadPaisId: "2",
        paisOrigenId: "1",
        departamentoOrigenId: "3",
        municipioOrigenId: "4",
      }),
    ),
  );
  expect(startAdmission.mock.lastCall?.[0]).not.toHaveProperty("cui");
});

it("busca coincidencias por nombre o DPI/CUI sin poner el documento en la URL", async () => {
  searchBeneficiaryMatches.mockResolvedValue({ data: [] });
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StartAdmissionPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", {
      name: "Buscar coincidencias existentes: Nombre o DPI/CUI",
    }),
  );
  const searchInput = screen.getByLabelText("Nombre o DPI/CUI");

  fireEvent.change(searchInput, { target: { value: "Persona de prueba" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() =>
    expect(searchBeneficiaryMatches).toHaveBeenLastCalledWith({
      nombre: "Persona de prueba",
    }),
  );

  fireEvent.change(searchInput, { target: { value: "123 4567-890123" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
  await waitFor(() =>
    expect(searchBeneficiaryMatches).toHaveBeenLastCalledWith({
      cui: "1234567890123",
    }),
  );
});
