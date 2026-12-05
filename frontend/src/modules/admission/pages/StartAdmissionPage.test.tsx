import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

vi.mock("@/shared/api/catalogs-api", () => ({
  getCatalog: vi.fn().mockResolvedValue({ data: [] }),
  getCountries: vi.fn().mockResolvedValue({ data: [] }),
  getDepartments: vi.fn().mockResolvedValue({ data: [] }),
  getMunicipalities: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock("../api/admission-api", () => ({ startAdmission: vi.fn() }));
vi.mock("@/modules/beneficiaries/api/beneficiaries-api", () => ({
  searchBeneficiaryMatches: vi.fn(),
}));

import { StartAdmissionPage } from "./StartAdmissionPage";

afterEach(cleanup);

it("destaca la verificación durante el año posterior a los 18", () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <StartAdmissionPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByRole("note")).toHaveTextContent(
    "Durante el año posterior a cumplir 18, verifica la información de la persona y de su acompañante, si existe.",
  );
});
