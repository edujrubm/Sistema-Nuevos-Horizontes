import { useAuth, useCan } from "@/modules/auth/AuthContext";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";

import {
  getAdministrationReport,
  exportInstitutionalList,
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

type Tab = "resumen" | "consolidado" | "anual" | "mingob";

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
          <span>Hijas vinculadas</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(children?.hombres)}</strong>
          <span>Hijos vinculados</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(children?.gestacion)}</strong>
          <span>Mujeres en gestación</span>
        </article>
        <article className="panel report-metric">
          <strong>{total(report?.accionesPrimeraAtencion.total)}</strong>
          <span>Acciones realizadas en el primer contacto</span>
        </article>
      </section>
    </div>
  );
}

function ConsolidatedReport({ report }: { report: AdministrationReport }) {
  const simple = (title: string, rows: ReportRow[] | undefined, totalValue?: number) => (
    <ReportTable title={title} rows={rows} total={totalValue} />
  );
  const conSinDato = (bloque: { filas: ReportRow[]; sinDato: number }) => [
    ...bloque.filas,
    { codigo: "SIN_DATO", nombre: "Sin dato", cantidad: bloque.sinDato },
  ];
  return (
    <div className="report-grid">
      {simple("1. Mujeres atendidas", [{ nombre: "Mujeres atendidas", cantidad: report.mujeresAtendidas.total }], report.mujeresAtendidas.total)}
      {simple("2. Edad de mujeres atendidas", conSinDato(report.edades), report.edades.total)}
      {simple(
        "3. Hijas e hijos de mujeres atendidas",
        [
          { nombre: "Hijas", cantidad: report.hijasHijosGestacion.mujeres },
          { nombre: "Hijos", cantidad: report.hijasHijosGestacion.hombres },
          { nombre: "Sexo sin dato o sin clasificar", cantidad: report.hijasHijosGestacion.sinClasificar },
          { nombre: "Mujeres en gestación", cantidad: report.hijasHijosGestacion.gestacion },
          { nombre: "Gestación sin dato", cantidad: report.hijasHijosGestacion.gestacionSinDato },
        ],
      )}
      {simple("4. Estado civil", conSinDato(report.estadoCivil), report.estadoCivil.total)}
      {simple("5. Escolaridad", conSinDato(report.escolaridad), report.escolaridad.total)}
      {simple("Alfabetización", [
        { nombre: "Sabe leer y escribir", cantidad: report.escolaridad.sabeLeerEscribir },
        { nombre: "No sabe leer y escribir", cantidad: report.escolaridad.noSabeLeerEscribir },
        { nombre: "Sin dato", cantidad: report.escolaridad.alfabetismoSinDato },
      ], report.escolaridad.total)}
      {simple("6. Ocupación de mujeres atendidas", conSinDato(report.ocupaciones), report.ocupaciones.total)}
      {simple("7. Etnia de mujeres atendidas", conSinDato(report.etnias), report.etnias.total)}
      {simple("8. Nacionalidad", report.nacionalidades)}
      {simple("9. Procedencia", report.procedencias)}
      {simple("10. Área de residencia", report.areasResidencia.filas, report.areasResidencia.total)}
      {simple("11. Lugar de donde fue referida", report.origenReferencia.filas, report.origenReferencia.total)}
      {simple("12. Persona que agrede", report.personasAgresoras.filas, report.personasAgresoras.total)}
      {simple("13. Tipos de violencia", report.tiposViolencia.filas, report.tiposViolencia.total)}
      {simple("14. Motivo de la visita", report.motivosVisita.filas, report.motivosVisita.total)}
      {simple("15. Referencias externas", report.referenciasExternas.filas, report.referenciasExternas.total)}
      {simple("16. Referencia interna", report.referenciasInternas.filas, report.referenciasInternas.total)}
      {simple("17. Acciones realizadas en la primera atención", report.accionesPrimeraAtencion.filas, report.accionesPrimeraAtencion.total)}
    </div>
  );
}

const rangosMingob = [
  { codigo: "0_15", etiqueta: "0 a 13 años", intervalo: "0 a 15" },
  { codigo: "16_30", etiqueta: "13 a 30 Años", intervalo: "16 a 30" },
  { codigo: "31_60", etiqueta: "30 a 60 años", intervalo: "31 a 60" },
  { codigo: "61_MAS", etiqueta: "Mayores de 60 años", intervalo: "61 a más" },
] as const;

function InstitutionalList({ tipo, year, month }: { tipo: "ANUAL" | "MINGOB"; year: string; month: string }) {
  const query = useInfiniteQuery({ queryKey: ["reports", tipo, year, month], queryFn: ({ pageParam, signal }) => getInstitutionalList(tipo, year, month, pageParam, signal), initialPageParam: undefined as string | undefined, getNextPageParam: last => last.page.nextCursor ?? undefined });
  const permitidoExportar = useCan("exportar", "reportes_institucionales");
  const permitidoImprimir = useCan("imprimir", "reportes_institucionales");
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState<unknown>(null);
  async function descargar(formato: "excel" | "pdf" | "imprimir") {
    const vista = formato === "imprimir" ? window.open("", "_blank") : null;
    if (formato === "imprimir" && !vista) {
      setErrorExportacion(new Error("Permite las ventanas emergentes para abrir la vista de impresión."));
      return;
    }
    if (vista) vista.opener = null;
    setExportando(true);
    setErrorExportacion(null);
    try {
      const archivo = await exportInstitutionalList(tipo, year, month, formato);
      const url = URL.createObjectURL(archivo);
      if (vista) {
        vista.location.replace(url);
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return;
      }
      const enlace = document.createElement("a");
      enlace.href = url;
      enlace.download = `listado-${tipo.toLowerCase()}-${year}${month ? "-" + month.padStart(2, "0") : ""}.${formato === "pdf" ? "pdf" : "xml"}`;
      enlace.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      vista?.close();
      setErrorExportacion(error);
    } finally {
      setExportando(false);
    }
  }
  if (query.isError && !query.data) {
    return (
      <div className="alert error" role="alert">
        <span>{reportError(query.error)}</span>
        <button className="button secondary" type="button" onClick={() => void query.refetch()}>
          Reintentar
        </button>
      </div>
    );
  }
  const rows = query.data?.pages.flatMap(page => page.data) ?? [];
  return <section className="panel report-table-panel"><h2>Listado {tipo === "ANUAL" ? "anual" : "MINGOB"}</h2>
      {(permitidoExportar || permitidoImprimir) && <div className="actions">
        {permitidoExportar && <button type="button" disabled={exportando} onClick={() => void descargar("excel")}>Exportar Excel</button>}
        {permitidoExportar && <button type="button" disabled={exportando} onClick={() => void descargar("pdf")}>Exportar PDF</button>}
        {permitidoImprimir && <button type="button" disabled={exportando} onClick={() => void descargar("imprimir")}>Abrir para imprimir</button>}
      </div>}
      {errorExportacion != null && <p role="alert">{errorExportacion instanceof Error && !(errorExportacion instanceof ApiError) ? errorExportacion.message : reportError(errorExportacion)}</p>}
      {query.isLoading ? <p className="status-message">Cargando listado…</p> : <div className="table-panel"><table><thead><tr><th scope="col">N.º</th><th>Beneficiaria</th><th>Fecha de creación</th>{tipo === "MINGOB" ? rangosMingob.map(rango => (
              <th key={rango.codigo} scope="col">{rango.etiqueta}<br />{rango.intervalo}</th>
            )) : <th scope="col">Edad</th>}
            {tipo === "MINGOB" && <th scope="col">Edad sin dato</th>}
            <th>Departamento</th><th>Municipio</th></tr></thead><tbody>{rows.map((row, indice) => <tr key={row.id}><td>{indice + 1}</td><td>{row.nombre}</td><td>{row.fecha}</td>{tipo === "MINGOB" ? rangosMingob.map(rango => (
              <td key={rango.codigo}>{row.rangoEdadMingob === rango.codigo ? "✓" : ""}</td>
            )) : <td>{row.edad ?? "Sin dato"}</td>}
            {tipo === "MINGOB" && <td>{row.rangoEdadMingob == null ? "Sin dato" : ""}</td>}<td>{row.departamento ?? "Sin dato"}</td><td>{row.municipio ?? "Sin dato"}</td></tr>)}</tbody></table>{!rows.length && <p className="report-empty">No hay registros para el período seleccionado.</p>}</div>}{query.hasNextPage && <button className="button secondary" type="button" onClick={() => query.fetchNextPage()}>Cargar más</button>}</section>;
}

export function ReportsPage() {
  const { session } = useAuth();
  const puedeVerListados = Boolean(session && session.user.role !== "directora");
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
  const activeQuery = tab === "resumen" ? dashboard : tab === "consolidado" ? report : undefined;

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
        {puedeVerListados && (<button className={tab === "anual" ? "active" : ""} type="button" role="tab" aria-selected={tab === "anual"} onClick={() => setTab("anual")}>Listado anual</button>)}
        {puedeVerListados && (<button className={tab === "mingob" ? "active" : ""} type="button" role="tab" aria-selected={tab === "mingob"} onClick={() => setTab("mingob")}>Mingob</button>)}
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

      {activeQuery?.isLoading ? <p className="status-message" role="status">Calculando indicadores…</p> : null}
      {activeQuery?.error ? (
        <div className="alert error" role="alert">
          <strong>No fue posible cargar los reportes.</strong>
          <span>{reportError(activeQuery?.error)}</span>
          <button className="button secondary" type="button" onClick={() => void activeQuery.refetch()}>
            Reintentar
          </button>
        </div>
      ) : null}
      {!activeQuery?.isLoading && !activeQuery?.error && tab === "resumen" ? (
        <Dashboard report={dashboard.data?.data} year={currentYear} />
      ) : null}
      {!activeQuery?.isLoading && !activeQuery?.error && tab === "consolidado" && report.data ? (
        <ConsolidatedReport report={report.data.data} />
      ) : null}
      {puedeVerListados && tab === "anual" && /^\d{4}$/.test(year) ? <InstitutionalList tipo="ANUAL" year={year} month={month} /> : null}
      {puedeVerListados && tab === "mingob" && /^\d{4}$/.test(year) ? <InstitutionalList tipo="MINGOB" year={year} month={month} /> : null}
    </section>
  );
}

