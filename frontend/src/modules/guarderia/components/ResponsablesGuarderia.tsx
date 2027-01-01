import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getCatalog } from "@/shared/api/catalogs-api";
import { ApiError } from "@/shared/api/api-error";
import { useEffect, useRef, useState } from "react";
import { consultaDesdeQuery } from "@/shared/api/query-result";

import { Cargando, ErrorVista, Paginacion } from "@/shared/components/feedback";
import {
  responsablesApi,
  type DatosResponsable,
  type ResponsableGuarderia,
} from "../api/responsables-api";
const vacio: DatosResponsable = {
  nombre: "",
  cui: "",
  tipoDocumento: "DPI_CUI",
  numeroDocumento: "",
  relacion: "",
  telefono: "",
};
const campos = [
  ["nombre", "Nombre completo", 200],
  ["telefono", "Teléfono", 25],
] as const;
/** Conserva la captura al cambiar de sección y comparte la versión de la ficha. */
export function ResponsablesGuarderia({
  beneficiariaId,
  fichaId,
  version,
  editable,
  visible,
  onSaved,
  onReload,
  onDirty,
}: {
  beneficiariaId: string;
  fichaId: string;
  version: number;
  editable: boolean;
  visible: boolean;
  onSaved: (version: number) => void;
  onReload: () => Promise<boolean>;
  onDirty: (dirty: boolean) => void;
}) {
  const [pagina, setPagina] = useState(1);
  const remoteQuery = useQuery({
    queryKey: [
      "guarderia",
      "beneficiaria",
      beneficiariaId,
      "ficha",
      fichaId,
      "responsables",
      pagina,
    ],
    queryFn: ({ signal }) =>
      visible
        ? responsablesApi.listar(beneficiariaId, fichaId, pagina, signal)
        : Promise.resolve(null),
    enabled: Boolean(visible),
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const parentescos = useQuery({
    queryKey: ["catalogs", "parentescos"],
    queryFn: ({ signal }) => getCatalog("parentescos", signal),
    enabled: editable && visible,
  });
  const consulta = consultaDesdeQuery(remoteQuery);
  const [datos, setDatos] = useState<DatosResponsable>({ ...vacio });
  const [id, setId] = useState<string>();
  const [motivo, setMotivo] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  useEffect(() => onDirty(dirty), [dirty, onDirty]);
  const blocked =
    error instanceof ApiError &&
    [
      "VERSION_DESACTUALIZADA",
      "RESPUESTA_NO_RECIBIDA",
      "RESULTADO_OPERACION_INCIERTO",
    ].includes(error.body.codigo);
  function cancelar() {
    setDatos({ ...vacio });
    setId(undefined);
    setMotivo("");
    setDirty(false);
    setError(undefined);
  }
  async function consultarFicha() {
    if (lock.current || remoteQuery.isFetching) return;
    lock.current = true;
    setBusy(true);
    try {
      const result = await remoteQuery.refetch();
      if (result.isSuccess && result.data && await onReload()) cancelar();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function editar(r: ResponsableGuarderia) {
    setDatos({
      nombre: r.nombre,
      cui: r.cui ?? "",
      tipoDocumento: r.tipoDocumento ?? "DPI_CUI",
      numeroDocumento: r.numeroDocumento ?? "",
      relacion: r.relacion,
      telefono: r.telefono,
    });
    setId(r.id);
    setMotivo("");
    setDirty(true);
    setMessage("");
    setError(undefined);
  }
  const mutationClient = useQueryClient();
  const operation = useMutation({
    mutationKey: [
      "guarderia",
      "beneficiaria",
      beneficiariaId,
      "ResponsablesGuarderia.tsx",
      "guardar",
    ],
    mutationFn: (args: Parameters<typeof executeGuardar>) =>
      executeGuardar(...args),
    retry: false,
    onSuccess: () => {
      void mutationClient.invalidateQueries({
        queryKey: ["guarderia", "beneficiaria", beneficiariaId],
        refetchType: "none",
      });

      // La elegibilidad para adjuntar PDF puede cambiar al guardar o confirmar la ficha.
      void mutationClient.invalidateQueries({
        queryKey: ["documentos", beneficiariaId, "contexto"],
        refetchType: "none",
      });
    },
  });
  const mutationGate = useRef(false);
  function guardar(event: React.FormEvent) {
    event.preventDefault();
    if (mutationGate.current) return Promise.resolve(undefined);
    mutationGate.current = true;
    return operation
      .mutateAsync([])
      .catch(() => undefined)
      .finally(() => {
        mutationGate.current = false;
      });
  }
  async function executeGuardar() {
    if (lock.current || !editable || blocked) return;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    setMessage("");
    try {
      const response = await responsablesApi.guardar(
        beneficiariaId,
        fichaId,
        {
          ...datos,
          cui: datos.tipoDocumento === "DPI_CUI" ? datos.cui : undefined,
          numeroDocumento: datos.tipoDocumento !== "DPI_CUI" ? datos.numeroDocumento : undefined,
          version,
          motivo: id
            ? motivo
            : "Registro de responsable autorizado en Guardería",
        },
        id,
      );
      onSaved(response.version);
      cancelar();
      setMessage(
        "Responsable guardado. Está autorizado para dejar y recoger al niño.",
      );
      consulta.recargar();
    } catch (failure) {
      setError(failure);
      throw failure;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <section
      className="card"
      hidden={!visible}
      aria-label="Responsables autorizados"
    >
      <h3>Personas adicionales autorizadas</h3>
      <p>Registrar a una persona la autoriza a dejar y recoger al niño.</p>
      <ErrorVista error={consulta.error} reintentar={consulta.recargar} />
      {consulta.cargando ? (
        <Cargando />
      ) : (
        consulta.datos && (
          <>
            {!consulta.datos.total && (
              <p>No hay responsables registrados en esta ficha.</p>
            )}
            {consulta.datos.datos.map((r) => (
              <div key={r.id} className="grid">
                <span>
                  <strong>{r.nombre}</strong> · {r.relacion}
                </span>
                <span>
                  {r.tipoDocumento === "PASAPORTE" ? "Pasaporte" : r.tipoDocumento === "OTRO" ? "Otro documento" : "DPI/CUI"}: {r.numeroDocumento ?? r.cui ?? "Sin registrar"} · Teléfono: {r.telefono}
                </span>
                {editable && (
                  <button
                    type="button"
                    disabled={busy || dirty}
                    onClick={() => editar(r)}
                  >
                    Editar {r.nombre}
                  </button>
                )}
              </div>
            ))}
            <Paginacion
              {...consulta.datos}
              cambiar={(page) => {
                if (!dirty && !busy) setPagina(page);
              }}
            />
          </>
        )
      )}
      <ErrorVista error={error} />
      {blocked && (
        <div>
          <p>
            Conservamos lo escrito. Consulta la ficha vigente antes de intentar
            otro guardado.
          </p>
          <button type="button" disabled={busy} onClick={consultarFicha}>
            Consultar ficha vigente
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {editable && (
        <form onSubmit={(event) => void guardar(event)}>
          <ErrorVista error={parentescos.error} reintentar={() => void parentescos.refetch()} />
          <fieldset disabled={busy || blocked} className="grid">
            <legend>
              {id ? "Corregir responsable" : "Agregar responsable"}
            </legend>
            <label>
              <span>Tipo de documento <span className="required-marker">*</span></span>
              <select required value={datos.tipoDocumento} onChange={(e) => {
                const tipo = e.target.value;
                if (tipo !== "DPI_CUI" && tipo !== "PASAPORTE" && tipo !== "OTRO") return;
                setDatos((actual) => ({ ...actual, tipoDocumento: tipo, cui: "", numeroDocumento: "" }));
                setDirty(true);
              }}>
                <option value="DPI_CUI">DPI/CUI</option>
                <option value="PASAPORTE">Pasaporte</option>
                <option value="OTRO">Otro documento</option>
              </select>
            </label>
            <label>
              <span>{datos.tipoDocumento === "DPI_CUI" ? "DPI/CUI" : "Número de documento"} <span className="required-marker">*</span></span>
              <input required value={datos.tipoDocumento === "DPI_CUI" ? datos.cui : datos.numeroDocumento}
                inputMode={datos.tipoDocumento === "DPI_CUI" ? "numeric" : "text"}
                maxLength={datos.tipoDocumento === "DPI_CUI" ? 13 : 40}
                pattern={datos.tipoDocumento === "DPI_CUI" ? "[0-9]{13}" : undefined}
                onChange={(e) => {
                  const value = e.target.value;
                  setDatos((actual) => ({ ...actual, [actual.tipoDocumento === "DPI_CUI" ? "cui" : "numeroDocumento"]: value }));
                  setDirty(true);
                }}
              />
              {datos.tipoDocumento === "DPI_CUI" && <small>Escribe los 13 dígitos.</small>}
            </label>
            <label>
              <span>Relación o parentesco <span className="required-marker">*</span></span>
              <select required value={datos.relacion} disabled={!parentescos.data} onChange={(e) => {
                const relacion = e.target.value;
                setDatos((actual) => ({ ...actual, relacion }));
                setDirty(true);
              }}>
                <option value="">Seleccionar parentesco</option>
                {datos.relacion && !parentescos.data?.data.some((opcion) => opcion.nombre === datos.relacion) &&
                  <option value={datos.relacion}>{datos.relacion}</option>}
                {parentescos.data?.data.map((opcion) => (
                  <option key={opcion.id} value={opcion.nombre ?? ""}>{opcion.nombre}</option>
                ))}
              </select>
            </label>
            {campos.map(([campo, label, max]) => (
              <label key={campo}>
                <span>{label} <span className="required-marker">*</span></span>
                <input
                  required
                  maxLength={max}
                  value={datos[campo]}
                  onChange={(e) => {
                    setDatos((current) => ({
                      ...current,
                      [campo]: e.target.value,
                    }));
                    setDirty(true);
                    setMessage("");
                  }}
                  aria-invalid={
                    error instanceof ApiError &&
                    error.body.errores.some((e) => e.campo === campo)
                  }
                />
              </label>
            ))}
            {id && (
              <label className="full">
                Motivo de la corrección
                <input
                  required
                  maxLength={2000}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                />
              </label>
            )}
          </fieldset>
          <div className="actions">
            <button type="submit" disabled={busy || blocked || !dirty}>
              Guardar responsable
            </button>
            <button type="button" disabled={busy || blocked} onClick={cancelar}>
              Cancelar captura
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
