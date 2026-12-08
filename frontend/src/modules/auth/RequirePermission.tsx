import type { PropsWithChildren } from "react";
import { useAuth } from "./AuthContext";

/** Refleja capacidades del servidor; la API mantiene la autorización definitiva. */
export function RequirePermission({ action, resource, children }: PropsWithChildren<{ action: string; resource: string }>) {
  const { can, permissionsLoading } = useAuth();
  if (permissionsLoading) return <p role="status">Consultando permisos…</p>;
  if (!can(action, resource)) return <p role="alert">No tienes permiso para acceder a esta sección.</p>;
  return children;
}
