import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import {
  getShelterSummary,
  listShelterHistory,
  listShelterStays,
  type ShelterStay,
} from "../api/albergue-api";
import { ApiError } from "@/shared/api/api-error";
import { PageHeader } from "@/shared/components/PageHeader";

function apiMessage(error: unknown) {
  return error instanceof ApiError ? error.body.mensaje : undefined;
}

function displayDate(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("es-GT", { dateStyle: "medium" }).format(date);
}

function StayState({ stay }: { stay: ShelterStay }) {
  if (stay.fechaEgreso)
    return <span className="status inactive">Egresada</span>;
  return <span className="status active">Estancia activa</span>;
}

function childCount(count: number) {
  return `${count} ${count === 1 ? "hija o hijo" : "hijas e hijos"}`;
}

function companionDetails(stay: ShelterStay) {
  const vinculados = stay.acompanantes ?? [];
  const activos = vinculados.filter((child) => !child.fechaEgreso);

  if (stay.fechaEgreso) {
    return vinculados.length > 0
      ? [
          `Acompañantes en el egreso (${childCount(vinculados.length)}): ${vinculados.map((child) => child.nombre).join(", ")}`,
        ]
      : ["Egresó sin hijas ni hijos acompañantes"];
  }

  if (stay.salidaPendiente) {
    const salieron = activos.filter((child) => child.salidaTemporal);
    const permanecen = activos.filter((child) => !child.salidaTemporal);
    return [
      salieron.length > 0
        ? `Acompañantes en la salida (${childCount(salieron.length)}): ${salieron.map((child) => child.nombre).join(", ")}`
        : "Salió sin hijas ni hijos acompañantes",
      ...(permanecen.length > 0
        ? [
            `Acompañantes que permanecen en Albergue (${childCount(permanecen.length)}): ${permanecen.map((child) => child.nombre).join(", ")}`,
          ]
        : []),
      ...(stay.personaAsignadaNombre
        ? [`Responsable de salida: ${stay.personaAsignadaNombre}`]
        : []),
    ];
  }

  return activos.length > 0
    ? [
        `Acompañantes en Albergue (${childCount(activos.length)}): ${activos.map((child) => child.nombre).join(", ")}`,
      ]
    : ["Sin hijas ni hijos acompañantes en Albergue"];
}

export function ShelterDashboardPage() {
  const [filters, setFilters] = useState({
    pagina: 1,
    estado: "ACTIVAS",
    presencia: "SITIO",
    buscar: "",
  });
  const summaryQuery = useQuery({
    queryKey: ["shelter", "summary"],
    queryFn: ({ signal }) => getShelterSummary(signal),
  });
  const staysQuery = useQuery({
    queryKey: ["shelter", "stays", filters],
    queryFn: ({ signal }) => listShelterStays(signal, filters),
  });
  const recent = useQuery({
    queryKey: ["shelter", "recent"],
    queryFn: ({ signal }) =>
      listShelterHistory({ pagina: 1, tipo: "", desde: "", hasta: "" }, signal),
  });
  const error = summaryQuery.error ?? staysQuery.error;
  const isLoading = summaryQuery.isLoading || staysQuery.isLoading;
  const summary = summaryQuery.data;
  const stays = staysQuery.data?.datos ?? [];

  return (
    <section>
      <PageHeader
        title="Albergue"
        description="Consulta la concurrencia y las estancias activas de las beneficiarias."
        action={
          <Link className="button primary" to="/albergue/ingreso">
            Registrar ingreso
          </Link>
        }
      />

      {isLoading ? (
        <p className="status-message" role="status">
          Cargando información de Albergue…
        </p>
      ) : null}

      {error ? (
        <div className="alert error" role="alert">
          <strong>No fue posible cargar la información de Albergue.</strong>
          <span>{apiMessage(error) ?? "Inténtalo nuevamente."}</span>
          <button
            className="button secondary"
            type="button"
            onClick={() => {
              void summaryQuery.refetch();
              void staysQuery.refetch();
            }}
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {summary ? (
        <div className="shelter-metrics" aria-label="Resumen de ocupación">
          <article className="panel shelter-metric">
            <strong>
              {summary.personasActivas ?? summary.estanciasActivas}
            </strong>
            <span>Personas activas</span>
          </article>
          <article className="panel shelter-metric">
            <strong>{summary.estanciasActivas}</strong>
            <span>Usuarias</span>
          </article>
          <article className="panel shelter-metric warning">
            <strong>{summary.salidasTemporalesPendientes}</strong>
            <span>Retornos pendientes</span>
          </article>
          <article className="panel shelter-metric">
            <strong>{summary.menoresActivos ?? "—"}</strong>
            <span>Hijas, hijos e infantes</span>
          </article>
        </div>
      ) : null}

      {!isLoading && !error && stays.length === 0 ? (
        <div className="empty-state panel">
          <h2>Sin estancias registradas</h2>
          <p>No hay estancias para mostrar con los criterios actuales.</p>
        </div>
      ) : null}

      <div className="shelter-concurrency-layout">
        <div>
          <section
            className="panel table-panel"
            aria-labelledby="shelter-stays-title"
          >
            <div className="panel-section-header">
              <div>
                <h2 id="shelter-stays-title">Estancias registradas</h2>
                <p>
                  Consulta las usuarias según su situación actual en Albergue.
                </p>
                <label>
                  Buscar por nombre o DPI/CUI
                  <input
                    value={filters.buscar}
                    onChange={(e) =>
                      setFilters({
                        ...filters,
                        buscar: e.target.value,
                        pagina: 1,
                      })
                    }
                  />
                </label>
              </div>
            </div>
            <div className="shelter-tabs">
              {[
                { estado: "ACTIVAS", presencia: "SITIO", texto: "En sitio" },
                {
                  estado: "ACTIVAS",
                  presencia: "SALIDA",
                  texto: "Con salida registrada",
                },
                {
                  estado: "FINALIZADAS",
                  presencia: "TODOS",
                  texto: "Egresadas",
                },
                { estado: "TODAS", presencia: "TODOS", texto: "Todos" },
              ].map((tab) => (
                <button
                  type="button"
                  className={
                    filters.estado === tab.estado &&
                    filters.presencia === tab.presencia
                      ? "active"
                      : ""
                  }
                  key={tab.texto}
                  onClick={() =>
                    setFilters({
                      ...filters,
                      estado: tab.estado,
                      presencia: tab.presencia,
                      pagina: 1,
                    })
                  }
                >
                  {tab.texto}
                </button>
              ))}
            </div>
            {stays.length === 0 && !staysQuery.isLoading ? (
              <p className="empty-state">
                No hay estancias para mostrar con los criterios actuales.
              </p>
            ) : null}
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Estancia</th>
                    <th>Beneficiaria</th>
                    <th>Ingreso</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {stays.map((stay) => {
                    const detallesAcompanantes = companionDetails(stay);

                    return (
                      <tr key={stay.id}>
                        <td>Estancia de albergue</td>
                        <td>
                          {stay.beneficiariaNombre ||
                            `Expediente vinculado #${stay.beneficiariaId}`}
                          <small className="shelter-companions">
                            {detallesAcompanantes.map((detail) => (
                              <span key={detail}>{detail}</span>
                            ))}
                          </small>
                        </td>
                        <td>{displayDate(stay.fechaIngreso)}</td>
                        <td>
                          {stay.salidaPendiente ? (
                            <span className="status draft">
                              Salida temporal
                            </span>
                          ) : (
                            <StayState stay={stay} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="form-actions">
              <span>
                {staysQuery.data?.paginacion.total ?? 0} estancias · Página{" "}
                {filters.pagina}
              </span>
              <button
                className="button secondary"
                disabled={filters.pagina === 1 || staysQuery.isFetching}
                onClick={() =>
                  setFilters({ ...filters, pagina: filters.pagina - 1 })
                }
              >
                Anterior
              </button>
              <button
                className="button secondary"
                disabled={
                  !staysQuery.data ||
                  filters.pagina >= staysQuery.data.paginacion.totalPaginas ||
                  staysQuery.isFetching
                }
                onClick={() =>
                  setFilters({ ...filters, pagina: filters.pagina + 1 })
                }
              >
                Siguiente
              </button>
            </div>
          </section>
        </div>
        <aside className="shelter-right">
          <section className="panel shelter-occupancy">
            <h2>Ocupación actual</h2>
            <div
              className="shelter-total"
              style={{
                background: `conic-gradient(#5b2a9d ${summary?.personasActivas ? (summary.estanciasActivas / summary.personasActivas) * 100 : 0}%, #c9b6df 0)`,
              }}
            >
              <span>{summary?.personasActivas ?? "—"}</span>
            </div>
            <p>personas activas</p>
            <p>Beneficiarias: {summary?.estanciasActivas ?? "—"}</p>
            <p>Infantes: {summary?.menoresActivos ?? "—"}</p>
            <small>
              El conteo incluye estancias activas. No representa habitaciones ni
              camas.
            </small>
          </section>
          <section className="panel">
            <h2>Movimientos recientes</h2>
            {recent.isLoading && <p>Cargando…</p>}
            {recent.error && (
              <p role="alert">
                No fue posible consultar los movimientos recientes.
              </p>
            )}
            {recent.data?.datos.slice(0, 3).map((e) => (
              <article className="shelter-recent" key={e.id}>
                <strong>
                  {{
                    INGRESO: "Nuevo ingreso",
                    SALIDA_TEMPORAL: "Salida temporal registrada",
                    RETORNO: "Retorno confirmado",
                    EGRESO: "Egreso registrado",
                    NACIMIENTO: "Nacimiento registrado",
                  }[e.tipo] || e.tipo}
                </strong>
                <p>{e.beneficiariaNombre}</p>
                <small>
                  {new Intl.DateTimeFormat("es-GT", {
                    timeZone: "America/Guatemala",
                    dateStyle: "short",
                    timeStyle: "short",
                  }).format(new Date(e.fecha))}{" "}
                  · {e.responsable}
                </small>
              </article>
            ))}
          </section>
          {summary && summary.salidasTemporalesPendientes > 0 && (
            <div className="alert warning">
              <strong>
                {summary.salidasTemporalesPendientes} retornos pendientes
              </strong>
              <p>
                Las beneficiarias conservan su estancia activa durante la salida
                temporal.
              </p>
              <Link to="/albergue/movimientos">Revisar</Link>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
