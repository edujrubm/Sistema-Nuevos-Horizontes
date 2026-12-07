import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  getAdministrationReport,
  getInstitutionalList,
  type AdministrationReport,
  type ReportRow,
} from "./reportes-api";
import { ApiError } from "@/shared/api/api-error";
import { PageHeader } from "@/shared/components/PageHeader";
import "./reportes.css";

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

type Tab = "resumen" | "consolidado" | "seguimiento" | "mingob";

function currentGuatemalaYear() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
  }).format(new Date());
}

function reportError(error: unknown) {
  return error instanceof ApiError
    ? error.body.mensaje
    : "No fue posible obtener el consolidado. Intenta nuevamente.";
}

function total(value: number | undefined) {
  return new Intl.NumberFormat("es-GT").format(value ?? 0);
}

function ReportTable({
  title,
  rows,
  total: totalValue,
  empty = "No hay datos para el período seleccionado.",
}: {
  title: string;
  rows: ReportRow[] | undefined;
  total?: number;
  empty?: string;
}) {
  return (
    <section className="panel report-table-panel">
      <h2>{title}</h2>
      {!rows?.length ? (
        <p className="report-empty">{empty}</p>
      ) : (
        <div className="table-panel">
          <table>
            <thead>
              <tr>
                <th scope="col">Categoría</th>
                <th scope="col">Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.grupo ?? row.categoria ?? ""}-${row.codigo ?? row.nombre}`}>
                  <td>
                    {row.nombre}
                    {row.requiereRevision ? (
                      <small className="report-review">Requiere revisión</small>
                    ) : null}
                  </td>
                  <td>{total(row.cantidad)}</td>
                </tr>
              ))}
            </tbody>
            {totalValue !== undefined ? (
              <tfoot>
                <tr>
                  <th scope="row">Total</th>
                  <td>{total(totalValue)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      )}
    </section>
  );
}

function Dashboard({ report, year }: { report?: AdministrationReport; year: string }) {
  const children = report?.hijasHijosGestacion;
  return (
    <div className="report-dashboard">
      <section className="report-metrics" aria-label="Indicadores del período">
        <article className="panel report-metric">
          <strong>{total(report?.mujeresAtendidas.total)}</strong>
          <span>Mujeres atendidas en general en {year}</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(report?.mujeresPrimeraAtencion.total)}</strong>
          <span>Mujeres atendidas por primera vez</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(children?.mujeres)}</strong>
          <span>Niñas vinculadas</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(children?.hombres)}</strong>
          <span>Niños vinculados</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(children?.gestacion)}</strong>
          <span>Mujeres en gestación</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(report?.accionesPrimeraAtencion.total)}</strong>
          <span>Acciones en primeras atenciones</span>
        </article>
      </section>
    </div>
  );
}

function ConsolidatedReport({ report }: { report: AdministrationReport }) {
  const simple = (title: string, rows: ReportRow[] | undefined, totalValue?: number) => (
    <ReportTable title={title} rows={rows} total={totalValue} />
  );
  return (
    <div className="report-grid">
      {simple("1. Mujeres atendidas", [{ nombre: "Mujeres atendidas", cantidad: report.mujeresAtendidas.total }], report.mujeresAtendidas.total)}
      {simple("2. Edad de mujeres atendidas", report.edades.filas, report.edades.total)}
      {simple(
        "3. Hijas e hijos de mujeres atendidas",
        [
          { nombre: "Niñas", cantidad: report.hijasHijosGestacion.mujeres },
          { nombre: "Niños", cantidad: report.hijasHijosGestacion.hombres },
          { nombre: "Sin clasificar", cantidad: report.hijasHijosGestacion.sinClasificar },
          { nombre: "Mujeres en gestación", cantidad: report.hijasHijosGestacion.gestacion },
        ],
      )}
      {simple("4. Estado civil", report.estadoCivil.filas, report.estadoCivil.total)}
      <ReportTable
        title="5. Escolaridad"
        rows={[
          { nombre: "Sabe leer y escribir", cantidad: report.escolaridad.sabeLeerEscribir },
          ...report.escolaridad.filas,
        ]}
        total={report.escolaridad.total}
      />
      {simple("6. Ocupación de mujeres atendidas", report.ocupaciones.filas, report.ocupaciones.total)}
      {simple("7. Etnia de mujeres atendidas", report.etnias.filas, report.etnias.total)}
      {simple("8. Nacionalidad", report.nacionalidades)}
      {simple("9. Procedencia", report.procedencias)}
      {simple("10. Área de residencia", report.areasResidencia.filas, report.areasResidencia.total)}
      {simple("11. Lugar de donde fue referida", report.origenReferencia.filas, report.origenReferencia.total)}
      {simple("12. Persona que agrede", report.personasAgresoras.filas, report.personasAgresoras.total)}
      {simple("13. Tipos de violencia", report.tiposViolencia.filas, report.tiposViolencia.total)}
      {simple("14. Motivo de la visita", report.motivosVisita.filas, report.motivosVisita.total)}
      {simple("15. Referencias externas", report.referenciasExternas.filas, report.referenciasExternas.total)}
      {simple("16. Referencia interna", report.referenciasInternas.filas, report.referenciasInternas.total)}
      {simple("17. Acciones a mujeres atendidas por primera vez", report.accionesPrimeraAtencion.filas, report.accionesPrimeraAtencion.total)}
    </div>
  );
}

function InstitutionalList({ tipo, year, month }: { tipo: "SEGUIMIENTO" | "MINGOB"; year: string; month: string }) {
  const query = useInfiniteQuery({ queryKey: ["reports", tipo, year, month], queryFn: ({ pageParam, signal }) => getInstitutionalList(tipo, year, month, pageParam, signal), initialPageParam: undefined as string | undefined, getNextPageParam: last => last.page.nextCursor ?? undefined });
  const rows = query.data?.pages.flatMap(page => page.data) ?? [];
  return <section className="panel report-table-panel"><h2>Listado {tipo === "SEGUIMIENTO" ? "de seguimiento" : "Mingob"}</h2>{query.isLoading ? <p className="status-message">Cargando listado…</p> : <div className="table-panel"><table><thead><tr><th>Beneficiaria</th><th>Fecha</th>{tipo === "SEGUIMIENTO" ? <><th>Área</th><th>Acción</th></> : <><th>Edad</th><th>Departamento</th><th>Municipio</th></>}</tr></thead><tbody>{rows.map(row => <tr key={row.id}><td>{row.nombre}</td><td>{row.fecha}</td>{tipo === "SEGUIMIENTO" ? <><td>{row.area ?? "Sin dato"}</td><td>{row.accion ?? "Sin dato"}</td></> : <><td>{row.edad ?? "Sin dato"}</td><td>{row.departamento ?? "Sin dato"}</td><td>{row.municipio ?? "Sin dato"}</td></>}</tr>)}</tbody></table>{!rows.length && <p className="report-empty">No hay registros para el período seleccionado.</p>}</div>}{query.hasNextPage && <button className="button secondary" type="button" onClick={() => query.fetchNextPage()}>Cargar más</button>}</section>;
}

export function ReportsPage() {
  const currentYear = currentGuatemalaYear();
  const [tab, setTab] = useState<Tab>("resumen");
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState("");
  const dashboard = useQuery({
    queryKey: ["reports", "administration", "dashboard", currentYear],
    queryFn: ({ signal }) => getAdministrationReport(currentYear, "", signal),
    enabled: tab === "resumen",
  });
  const report = useQuery({
    queryKey: ["reports", "administration", year, month],
    queryFn: ({ signal }) => getAdministrationReport(year, month, signal),
    enabled: tab === "consolidado" && /^\d{4}$/.test(year),
  });
  const activeQuery = tab === "resumen" ? dashboard : report;

  return (
    <section className="reports-page">
      <PageHeader
        title="Reportes institucionales"
        description="Indicadores consolidados de fichas confirmadas, calculados para América/Guatemala."
      />
      <div className="report-tabs" role="tablist" aria-label="Vistas de reportes">
        <button
          className={tab === "resumen" ? "active" : ""}
          type="button"
          role="tab"
          aria-selected={tab === "resumen"}
          onClick={() => setTab("resumen")}
        >
          Tablero
        </button>
        <button
          className={tab === "consolidado" ? "active" : ""}
          type="button"
          role="tab"
          aria-selected={tab === "consolidado"}
          onClick={() => setTab("consolidado")}
        >
          Consolidado institucional
        </button>
        <button className={tab === "seguimiento" ? "active" : ""} type="button" role="tab" aria-selected={tab === "seguimiento"} onClick={() => setTab("seguimiento")}>Seguimiento</button>
        <button className={tab === "mingob" ? "active" : ""} type="button" role="tab" aria-selected={tab === "mingob"} onClick={() => setTab("mingob")}>Mingob</button>
      </div>

      {tab !== "resumen" ? (
        <form className="panel report-filters" onSubmit={(event) => event.preventDefault()}>
          <label>
            Año
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={year}
              onChange={(event) => setYear(event.target.value.replace(/\D/g, ""))}
              aria-describedby="report-period-help"
              required
            />
          </label>
          <label>
            Mes
            <select value={month} onChange={(event) => setMonth(event.target.value)}>
              <option value="">Todo el año</option>
              {MONTHS.map((name, index) => (
                <option key={name} value={String(index + 1)}>{name}</option>
              ))}
            </select>
          </label>
          <p id="report-period-help">El año es obligatorio; el mes es opcional.</p>
        </form>
      ) : null}

      {activeQuery.isLoading ? <p className="status-message" role="status">Calculando indicadores…</p> : null}
      {activeQuery.error ? (
        <div className="alert error" role="alert">
          <strong>No fue posible cargar los reportes.</strong>
          <span>{reportError(activeQuery.error)}</span>
          <button className="button secondary" type="button" onClick={() => void activeQuery.refetch()}>
            Reintentar
          </button>
        </div>
      ) : null}
      {!activeQuery.isLoading && !activeQuery.error && tab === "resumen" ? (
        <Dashboard report={dashboard.data?.data} year={currentYear} />
      ) : null}
      {!activeQuery.isLoading && !activeQuery.error && tab === "consolidado" && report.data ? (
        <ConsolidatedReport report={report.data.data} />
      ) : null}
      {tab === "seguimiento" && /^\d{4}$/.test(year) ? <InstitutionalList tipo="SEGUIMIENTO" year={year} month={month} /> : null}
      {tab === "mingob" && /^\d{4}$/.test(year) ? <InstitutionalList tipo="MINGOB" year={year} month={month} /> : null}
    </section>
  );
}

