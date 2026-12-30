import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import {
  deactivateBeneficiary,
  getBeneficiary,
  getRestrictedNarratives,
  narrativeTitles,
  listBeneficiaryChildren,
  reactivateBeneficiary,
} from "../api/beneficiaries-api";
import { useAuth, useCan } from "@/modules/auth/AuthContext";
import { canOpenSection, type Section } from "@/modules/auth/section-access";
import { getAdmissionSummary } from "@/modules/admission/api/admission-api";
import { ApiError } from "@/shared/api/api-error";
import { PageHeader } from "@/shared/components/PageHeader";

const caseLinks = [
  { path: "documentos", label: "Documentos", section: "documentos" },
  { path: "social", label: "Trabajo Social", section: "social" },
  { path: "legal", label: "Legal", section: "legal" },
  { path: "referencias", label: "Referencias", section: "referencias" },
  { path: "guarderia", label: "Guardería", section: "guarderia" },
  { path: "evolucion", label: "Evolución", section: "evolucion" },
] satisfies ReadonlyArray<{ path: string; label: string; section: Section }>;

function displayDate(value?: string | null) {
  if (!value) return "No registrada";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}/${month}/${year}` : value;
}

function yesNoUnknown(value?: boolean | null) {
  if (value === true) return "Sí";
  if (value === false) return "No";
  return "No registrado";
}

export function BeneficiaryProfilePage() {
  const { id = "" } = useParams();
  const perfilCompartido = useCan("consultar", "perfil_compartido");
  const expedienteCompleto = useCan("consultar", "expediente_completo");
  const canInactivate = useCan("inactivar", "expedientes");
  const canReactivate = useCan("restaurar", "expedientes");
  const { can, permissionsLoading } = useAuth();
  const visible = (section: Section) =>
    !permissionsLoading && canOpenSection(can, section);
  const canReadChildren =
    !permissionsLoading && can("consultar", "datos_infantiles");
  const visibleCaseLinks = caseLinks.filter(({ section }) => visible(section));
  const queryClient = useQueryClient();
  const [statusAction, setStatusAction] = useState<
    "inactivar" | "reactivar" | null
  >(null);
  const [statusReason, setStatusReason] = useState("");
  const beneficiaryQuery = useQuery({
    queryKey: ["beneficiary", id],
    queryFn: ({ signal }) => getBeneficiary(id, signal),
    enabled: !!id,
  });
  const childrenQuery = useQuery({
    queryKey: ["beneficiary", id, "children"],
    queryFn: ({ signal }) => listBeneficiaryChildren(id, signal),
    enabled: !!id && canReadChildren,
  });
  const error =
    beneficiaryQuery.error instanceof ApiError
      ? beneficiaryQuery.error.body
      : undefined;
  const beneficiary = beneficiaryQuery.data;
  const canReadAdmission = !!id && beneficiary?.expediente?.activo === true && visible("fichas");
  const fichaQuery = useQuery({
    queryKey: ["admission-summary", id],
    queryFn: ({ signal }) => getAdmissionSummary(id, signal),
    enabled: canReadAdmission,
    retry: false,
  });
  const changeStatus = useMutation({
    mutationFn: () => {
      if (!beneficiary?.expediente || !statusAction)
        throw new Error("El estado del expediente no está disponible.");
      const input = {
        version: beneficiary.expediente.version,
        motivo: statusReason.trim(),
      };
      return statusAction === "inactivar"
        ? deactivateBeneficiary(id, input)
        : reactivateBeneficiary(id, input);
    },
    onSuccess: async () => {
      setStatusAction(null);
      setStatusReason("");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["beneficiary", id] }),
        queryClient.invalidateQueries({ queryKey: ["beneficiaries"] }),
        queryClient.invalidateQueries({ queryKey: ["admission-summary", id] }),
      ]);
    },
  });
  const changeStatusError =
    changeStatus.error instanceof ApiError
      ? changeStatus.error.body
      : changeStatus.isError
        ? {
            mensaje: "No fue posible cambiar el estado del expediente.",
            errores: [],
          }
        : undefined;

  if (beneficiaryQuery.isLoading)
    return (
      <p className="status-message" role="status">
        Cargando expediente…
      </p>
    );
  if (error || !beneficiary) {
    return (
      <section>
        <PageHeader
          title="Expediente de beneficiaria"
          description="No fue posible recuperar la información solicitada."
        />
        <div className="alert error" role="alert">
          <strong>
            {error?.mensaje ?? "El expediente no está disponible."}
          </strong>
          {error?.idSolicitud && <small>Solicitud: {error.idSolicitud}</small>}
        </div>
        <Link className="button secondary" to="/beneficiarias">
          Volver al listado
        </Link>
      </section>
    );
  }

  const ficha = canReadAdmission && !fichaQuery.isError ? fichaQuery.data?.data : null;
  const expediente = beneficiary.expediente;
  const childrenError =
    childrenQuery.error instanceof ApiError
      ? childrenQuery.error.body
      : undefined;
  return (
    <section>
      <PageHeader
        title={beneficiary.nombre}
        description="Consulta general del expediente. Los datos sensibles se muestran de forma minimizada."
        action={
          <Link className="button secondary" to="/beneficiarias">
            Volver al listado
          </Link>
        }
      />

      {visibleCaseLinks.length > 0 && (
        <nav className="profile-actions" aria-label="Áreas del expediente">
          {visibleCaseLinks.map(({ path, label }) => (
            <Link
              key={path}
              className="button secondary"
              to={`/beneficiarias/${id}/${path}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      )}
      {(perfilCompartido || expedienteCompleto) && (
        <NarrativasRestringidas key={id} id={id} />
      )}
      <div className="profile-summary">
        <article className="panel profile-card">
          <div className="card-heading">
            <div>
              <h2>Datos generales</h2>
              <p>Información de identificación autorizada.</p>
            </div>
            <span
              className={`status ${expediente?.activo === false ? "inactive" : "active"}`}
            >
              {expediente?.activo === false
                ? "Expediente inactivo"
                : "Expediente activo"}
            </span>
          </div>
          {expediente &&
            ((expediente.activo && canInactivate) ||
              (!expediente.activo && canReactivate)) && (
              <div className="card-actions">
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => {
                    changeStatus.reset();
                    setStatusReason("");
                    setStatusAction(
                      expediente.activo ? "inactivar" : "reactivar",
                    );
                  }}
                >
                  {expediente.activo
                    ? "Inactivar expediente"
                    : "Reactivar expediente"}
                </button>
              </div>
            )}
          {statusAction &&
            (statusAction === "inactivar" ? canInactivate : canReactivate) && (
              <form
                className="child-create-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (statusReason.trim().length >= 3) changeStatus.mutate();
                }}
              >
                <label className="field" htmlFor="status-change-reason">
                  Motivo
                  <textarea
                    id="status-change-reason"
                    value={statusReason}
                    minLength={3}
                    maxLength={500}
                    required
                    onChange={(event) => setStatusReason(event.target.value)}
                  />
                </label>
                {changeStatusError && (
                  <div className="alert error" role="alert">
                    <strong>{changeStatusError.mensaje}</strong>
                    {changeStatusError.errores.map((item) => (
                      <span key={`${item.campo}-${item.mensaje}`}>
                        {item.mensaje}
                      </span>
                    ))}
                  </div>
                )}
                <div className="card-actions">
                  <button
                    className="button secondary"
                    type="button"
                    onClick={() => setStatusAction(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    className="button primary"
                    type="submit"
                    disabled={
                      changeStatus.isPending || statusReason.trim().length < 3
                    }
                  >
                    {changeStatus.isPending
                      ? "Guardando…"
                      : statusAction === "inactivar"
                        ? "Confirmar inactivación"
                        : "Confirmar reactivación"}
                  </button>
                </div>
              </form>
            )}
          <dl className="detail-grid">
            <div>
              <dt>Nombre completo</dt>
              <dd>{beneficiary.nombre}</dd>
            </div>
            <div>
              <dt>DPI/CUI</dt>
              <dd>{beneficiary.cuiEnmascarado ?? "No registrado"}</dd>
            </div>
            <div>
              <dt>Fecha de nacimiento</dt>
              <dd>{displayDate(beneficiary.fechaNacimiento)}</dd>
            </div>
            <div>
              <dt>Alfabetismo</dt>
              <dd>{yesNoUnknown(beneficiary.alfabetismo)}</dd>
            </div>
          </dl>
          <div className="card-actions">
            {visible("psicologia") && (
              <Link
                className="button secondary"
                to={`/beneficiarias/${beneficiary.id}/psicologia`}
              >
                Abrir Psicología
              </Link>
            )}
            {visible("medicina") && (
              <Link
                className="button secondary"
                to={`/beneficiarias/${beneficiary.id}/medicina`}
              >
                Abrir Medicina
              </Link>
            )}
            {visible("psicologia") && (
              <Link
                className="button secondary"
                to={`/beneficiarias/${beneficiary.id}/psicologia-infantil`}
              >
                Abrir Psicología infantil
              </Link>
            )}
            {visible("medicina") && (
              <Link
                className="button secondary"
                to={`/beneficiarias/${beneficiary.id}/medicina-infantil`}
              >
                Abrir Medicina infantil
              </Link>
            )}
          </div>
        </article>

        <article className="panel profile-card">
          <div className="card-heading">
            <div>
              <h2>Ficha inicial</h2>
              <p>Estado del proceso de admisión.</p>
            </div>
            {ficha && (
              <span
                className={`status ${ficha.estado === "BORRADOR" ? "draft" : "active"}`}
              >
                {ficha.estado === "BORRADOR" ? "Borrador" : "Confirmada"}
              </span>
            )}
          </div>
          {ficha ? (
            <>
              <dl className="detail-grid">
                <div>
                  <dt>Correlativo</dt>
                  <dd>{ficha.correlativo ?? "Pendiente"}</dd>
                </div>
                <div>
                  <dt>Fecha de entrevista</dt>
                  <dd>{displayDate(ficha.fecha)}</dd>
                </div>
                <div className="full">
                  <dt>Lugar</dt>
                  <dd>{ficha.lugar ?? "No registrado"}</dd>
                </div>
              </dl>
              <div className="card-actions">
                <Link className="button primary" to={`/fichas/${ficha.id}`}>
                  {ficha.estado === "BORRADOR"
                    ? "Continuar ficha inicial"
                    : "Consultar ficha inicial"}
                </Link>
              </div>
            </>
          ) : canReadAdmission && fichaQuery.isPending ? (
            <p className="muted-message" role="status">Consultando ficha inicial…</p>
          ) : canReadAdmission && fichaQuery.isError ? (
            <p className="muted-message" role="alert">No fue posible consultar la ficha inicial.</p>
          ) : (
            <p className="muted-message">
              Este expediente todavía no tiene una ficha inicial disponible.
            </p>
          )}
        </article>
      </div>

      {canReadChildren && (
        <article className="panel profile-card children-card">
          <div className="card-heading">
            <div>
              <h2>Hijas e hijos vinculados</h2>
              <p>Registros asociados al expediente de la beneficiaria.</p>
            </div>
            {childrenQuery.data && (
              <span className="count-badge">
                {childrenQuery.data.data.length}
              </span>
            )}
          </div>
          {childrenQuery.isLoading && (
            <p className="status-message" role="status">
              Cargando registros vinculados…
            </p>
          )}
          {childrenError && (
            <div className="alert error" role="alert">
              <strong>{childrenError.mensaje}</strong>
            </div>
          )}
          {childrenQuery.data?.data.length === 0 && (
            <p className="muted-message">
              No hay hijas o hijos registrados en este expediente.
            </p>
          )}
          {!!childrenQuery.data?.data.length && (
            <div className="table-panel">
              <table>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Fecha de nacimiento</th>
                    <th>Género</th>
                    <th>Reconocimiento</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {childrenQuery.data.data.map((child) => (
                    <tr key={child.id}>
                      <td>{child.nombre}</td>
                      <td>{displayDate(child.fechaNacimiento)}</td>
                      <td>{child.genero ?? "No registrado"}</td>
                      <td>{yesNoUnknown(child.reconocido)}</td>
                      <td>
                        <span
                          className={`status ${child.activo ? "active" : "inactive"}`}
                        >
                          {child.activo ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}
    </section>
  );
}

function NarrativasRestringidas({ id }: { id: string }) {
  const [visible, setVisible] = useState(false);
  const consulta = useMutation({
    mutationFn: () => getRestrictedNarratives(id, AbortSignal.timeout(20_000)),
  });

  return (
    <section className="panel">
      <button
        type="button"
        className="button secondary"
        aria-expanded={visible}
        disabled={consulta.isPending}
        onClick={() => {
          if (visible) {
            setVisible(false);
            consulta.reset();
          } else {
            setVisible(true);
            consulta.mutate();
          }
        }}
      >
        {visible
          ? "Ocultar narrativas"
          : "Consultar narrativas de la ficha inicial"}
      </button>
      {visible && consulta.isPending && (
        <p role="status">Consultando narrativas…</p>
      )}
      {visible && consulta.isError && (
        <p role="alert">
          Las narrativas no están disponibles para este expediente.
        </p>
      )}
      {visible && consulta.data?.data.length === 0 && (
        <p>No hay narrativas registradas.</p>
      )}
      {visible &&
        consulta.data?.data.map(({ seccion, contenido }) => (
          <article key={seccion}>
            <h3>{narrativeTitles[seccion]}</h3>
            {Object.entries(contenido).map(([campo, texto]) => (
              <p key={campo}>{texto}</p>
            ))}
          </article>
        ))}
    </section>
  );
}
