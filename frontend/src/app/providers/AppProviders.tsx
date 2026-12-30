import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type PropsWithChildren, useCallback, useState } from "react";
import { AuthProvider } from "@/modules/auth/AuthContext";

export function AppProviders({ children }: PropsWithChildren) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
          mutations: { retry: false },
        },
      }),
  );
  // Una nueva sesión debe volver a consultar los datos protegidos con sus permisos.
  const clearSessionQueries = useCallback(() => queryClient.clear(), [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider onSessionEnd={clearSessionQueries}>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
