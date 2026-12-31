import type { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router-dom";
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
  const location = useLocation();
  if (permissionsLoading) return <p role="status">Consultando permisos…</p>;
  if (!canOpenSection(can, section)) {
    if ((location.state as { resumingAfterLogin?: boolean } | null)?.resumingAfterLogin)
      return <Navigate to="/" replace />;
    return <p role="alert">No tienes permiso para acceder a esta sección.</p>;
  }
  return children;
}

export function SessionHome() {
  const { can, permissionsLoading, session } = useAuth();
  if (permissionsLoading) return <p role="status">Consultando permisos…</p>;
  // La preferencia de inicio no sustituye la comprobación de capacidades.
  if (
    ["coordinador_albergue", "trabajador_albergue"].includes(session?.user.role ?? "") &&
    canOpenSection(can, "albergue")
  ) return <Navigate to="/albergue" replace />;
  const first = [...admissionNavigation, ...shelterNavigation].find(
    ({ section }) => canOpenSection(can, section),
  );
  return first ? (
    <Navigate to={first.to} replace />
  ) : (
    <p>No hay secciones disponibles para tu cuenta.</p>
  );
}
