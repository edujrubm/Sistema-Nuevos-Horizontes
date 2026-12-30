import type { PropsWithChildren } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import {
  admissionNavigation,
  canOpenSection,
  shelterNavigation,
  type Section,
} from "./section-access";

export function RequireSection({
  section,
  children,
}: PropsWithChildren<{ section: Section }>) {
  const { can, permissionsLoading } = useAuth();
  if (permissionsLoading) return <p role="status">Consultando permisos…</p>;
  if (!canOpenSection(can, section))
    return <p role="alert">No tienes permiso para acceder a esta sección.</p>;
  return children;
}

export function SessionHome() {
  const { can, permissionsLoading } = useAuth();
  if (permissionsLoading) return <p role="status">Consultando permisos…</p>;
  const first = [...admissionNavigation, ...shelterNavigation].find(
    ({ section }) => canOpenSection(can, section),
  );
  return first ? (
    <Navigate to={first.to} replace />
  ) : (
    <p>No hay secciones disponibles para tu cuenta.</p>
  );
}
