import { legalRoutes } from "../../modules/legal/routes";
import { socialRoutes } from "../../modules/social/routes";
import { guarderiaRoutes } from "../../modules/guarderia/routes";
import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, type RouteObject } from "react-router-dom";

import { AppLayout } from "../layouts/AppLayout";
import { NotFoundPage } from "@/shared/components/NotFoundPage";
import { LoginPage } from "@/modules/auth/LoginPage";
import { ChangePasswordPage } from "@/modules/auth/ChangePasswordPage";
import { RequireAuth } from "@/modules/auth/RequireAuth";
import { RequireSection, SessionHome } from "@/modules/auth/SectionAccess";
import type { Section } from "@/modules/auth/section-access";

const AreaRecordsLayout = lazy(() =>
  import("../AreaRecordsLayout").then((m) => ({
    default: m.AreaRecordsLayout,
  })),
);
const DocumentsPage = lazy(() =>
  import("../../modules/documentos/DocumentsPage").then((m) => ({
    default: m.DocumentsPage,
  })),
);
const EditorFicha = lazy(() =>
  import("../../modules/formularios/EditorFicha").then((m) => ({
    default: m.EditorFicha,
  })),
);
const Evolucion = lazy(() =>
  import("../../modules/evolucion/Evolucion").then((m) => ({
    default: m.Evolucion,
  })),
);

const BeneficiariesPage = lazy(() =>
  import("@/modules/beneficiaries/pages/BeneficiariesPage").then((module) => ({
    default: module.BeneficiariesPage,
  })),
);
const BeneficiaryProfilePage = lazy(() =>
  import("@/modules/beneficiaries/pages/BeneficiaryProfilePage").then(
    (module) => ({ default: module.BeneficiaryProfilePage }),
  ),
);
const StartAdmissionPage = lazy(() =>
  import("@/modules/admission/pages/StartAdmissionPage").then((module) => ({
    default: module.StartAdmissionPage,
  })),
);
const AdmissionWizardPage = lazy(() =>
  import("@/modules/admission/pages/AdmissionWizardPage").then((module) => ({
    default: module.AdmissionWizardPage,
  })),
);
const AdmissionListPage = lazy(() =>
  import("@/modules/admission/pages/AdmissionListPage").then((module) => ({
    default: module.AdmissionListPage,
  })),
);
const PsychologyBeneficiaryPage = lazy(() =>
  import("@/modules/psychology/pages/PsychologyBeneficiaryPage").then(
    (module) => ({ default: module.PsychologyBeneficiaryPage }),
  ),
);
const PsychologyChildPage = lazy(() =>
  import("@/modules/psychology/pages/PsychologyChildPage").then((module) => ({
    default: module.PsychologyChildPage,
  })),
);
const MedicineBeneficiaryPage = lazy(() =>
  import("@/modules/medicine/pages/MedicineBeneficiaryPage").then((module) => ({
    default: module.MedicineBeneficiaryPage,
  })),
);
const MedicineChildPage = lazy(() =>
  import("@/modules/medicine/pages/MedicineChildPage").then((module) => ({
    default: module.MedicineChildPage,
  })),
);
const ShelterDashboardPage = lazy(() =>
  import("@/modules/albergue/pages/ShelterDashboardPage").then((module) => ({
    default: module.ShelterDashboardPage,
  })),
);
const ShelterEntryPage = lazy(() =>
  import("@/modules/albergue/pages/ShelterEntryPage").then((module) => ({
    default: module.ShelterEntryPage,
  })),
);
const ShelterMovementsPage = lazy(() =>
  import("@/modules/albergue/pages/ShelterMovementsPage").then((module) => ({
    default: module.ShelterMovementsPage,
  })),
);
const ShelterClosurePage = lazy(() =>
  import("@/modules/albergue/pages/ShelterClosurePage").then((module) => ({
    default: module.ShelterClosurePage,
  })),
);
const ShelterHistoryPage = lazy(() =>
  import("@/modules/albergue/pages/ShelterHistoryPage").then((module) => ({
    default: module.ShelterHistoryPage,
  })),
);
const ReportsPage = lazy(() =>
  import("@/modules/reportes/ReportsPage").then((module) => ({
    default: module.ReportsPage,
  })),
);

function lazyPage(page: ReactNode) {
  return (
    <Suspense
      fallback={
        <p className="status-message" role="status">
          Cargando pantalla…
        </p>
      }
    >
      {page}
    </Suspense>
  );
}

function permittedPage(section: Section, page: ReactNode) {
  return <RequireSection section={section}>{lazyPage(page)}</RequireSection>;
}

export const appRoutes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  {
    path: "/cambiar-contrasena",
    element: (
      <RequireAuth>
        <ChangePasswordPage />
      </RequireAuth>
    ),
  },
  {
    path: "/",
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <SessionHome /> },
      { path: "beneficiarias", element: permittedPage("beneficiarias", <BeneficiariesPage />) },
      {
        path: "beneficiarias/:beneficiaryId/documentos",
        element: permittedPage("documentos", <DocumentsPage />),
      },
      {
        path: "beneficiarias/:id",
        element: permittedPage("beneficiarias", <BeneficiaryProfilePage />),
      },
      {
        path: "beneficiarias/:beneficiaryId/psicologia",
        element: permittedPage("psicologia", <PsychologyBeneficiaryPage />),
      },
      {
        path: "beneficiarias/:beneficiaryId/psicologia-infantil",
        element: permittedPage("psicologia", <PsychologyChildPage />),
      },
      {
        path: "beneficiarias/:beneficiaryId/medicina",
        element: permittedPage("medicina", <MedicineBeneficiaryPage />),
      },
      {
        path: "beneficiarias/:beneficiaryId/medicina-infantil",
        element: permittedPage("medicina", <MedicineChildPage />),
      },
      { path: "albergue", element: permittedPage("albergue", <ShelterDashboardPage />) },
      { path: "albergue/ingreso", element: permittedPage("ingreso", <ShelterEntryPage />) },
      {
        path: "albergue/movimientos",
        element: permittedPage("movimientos", <ShelterMovementsPage />),
      },
      { path: "albergue/cierres", element: permittedPage("egreso", <ShelterClosurePage />) },
      {
        path: "albergue/nacimientos",
        element: permittedPage("nacimiento", <ShelterClosurePage mode="nacimiento" />),
      },
      { path: "albergue/historial", element: permittedPage("albergue", <ShelterHistoryPage />) },
      { path: "reportes", element: permittedPage("reportes", <ReportsPage />) },
      { path: "fichas/nueva", element: permittedPage("fichas", <StartAdmissionPage />) },
      {
        path: "fichas/borradores",
        element: permittedPage("fichas", <AdmissionListPage status="BORRADOR" />),
      },
      {
        path: "fichas/confirmadas",
        element: permittedPage("fichas", <AdmissionListPage status="CONFIRMADA" />),
      },
      { path: "fichas/:id", element: permittedPage("fichas", <AdmissionWizardPage />) },
      {
        path: "beneficiarias/:beneficiariaId",
        element: lazyPage(<AreaRecordsLayout />),
        children: [
          ...legalRoutes.map((route) => ({
            ...route, element: <RequireSection section={route.path?.startsWith("referencias") ? "referencias" : "legal"}>{route.element}</RequireSection>,
          })),
          ...socialRoutes.map((route) => ({
            ...route, element: <RequireSection section="social">{route.element}</RequireSection>,
          })),
          ...guarderiaRoutes.map((route) => ({
            ...route, element: <RequireSection section="guarderia">{route.element}</RequireSection>,
          })),
          { path: "fichas/:fichaId", element: lazyPage(<EditorFicha />) },
          { path: "evolucion", element: permittedPage("evolucion", <Evolucion />) },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(appRoutes);
