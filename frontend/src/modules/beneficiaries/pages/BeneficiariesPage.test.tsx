import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const apiMocks = vi.hoisted(() => ({
  listBeneficiaries: vi.fn(),
  searchBeneficiaryMatches: vi.fn(),
}));

vi.mock("../api/beneficiaries-api", () => apiMocks);

import { BeneficiariesPage } from "./BeneficiariesPage";

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <BeneficiariesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("BeneficiariesPage", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("busca por nombre con filtros paginados", async () => {
    apiMocks.listBeneficiaries.mockResolvedValue({
      data: [],
      page: { nextCursor: null, hasMore: false },
    });
    apiMocks.searchBeneficiaryMatches.mockResolvedValue({ data: [] });
    renderPage();

    fireEvent.change(screen.getByLabelText("Buscar por nombre o DPI/CUI"), {
      target: { value: "Persona de prueba" },
    });

    await waitFor(() =>
      expect(apiMocks.listBeneficiaries).toHaveBeenCalledWith(
        "Persona de prueba",
        undefined,
        expect.any(AbortSignal),
      ),
    );
    expect(apiMocks.searchBeneficiaryMatches).not.toHaveBeenCalled();
  });

  it("busca el CUI completo mediante POST sin incorporarlo a la URL", async () => {
    apiMocks.listBeneficiaries.mockResolvedValue({
      data: [],
      page: { nextCursor: null, hasMore: false },
    });
    apiMocks.searchBeneficiaryMatches.mockResolvedValue({ data: [] });
    renderPage();

    fireEvent.change(screen.getByLabelText("Buscar por nombre o DPI/CUI"), {
      target: { value: "123 4567-890123" },
    });

    await waitFor(() =>
      expect(apiMocks.searchBeneficiaryMatches).toHaveBeenCalledWith(
        { cui: "1234567890123" },
        expect.any(AbortSignal),
      ),
    );
  });
});
