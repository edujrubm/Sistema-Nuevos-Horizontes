import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import {
  createTemporaryExit,
  listPendingTemporaryExits,
  listAllActiveStays,
  registerShelterReturn,
  type PendingTemporaryExit,
} from "../api/albergue-api";
import { ApiError } from "@/shared/api/api-error";
import { PageHeader } from "@/shared/components/PageHeader";
import { SelectField, TextField } from "@/shared/components/forms";
import { useAuth } from "@/modules/auth/AuthContext";

function apiMessage(error: unknown) {
  return error instanceof ApiError ? error.body.mensaje : undefined;
}

function displayDateTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("es-GT", {
        timeZone: "America/Guatemala",
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

export function ShelterMovementsPage() {
  const { can } = useAuth();
  const canManageMovements = can("gestionar", "movimientos_albergue");
  const canRegisterReturn = canManageMovements || can("registrar", "movimientos_albergue");
  const queryClient = useQueryClient();
  const [stayId, setStayId] = useState("");
  const [destination, setDestination] = useState("");
  const [worker, setWorker] = useState("");
  const [personaInterna, setPersonaInterna] = useState(false);
  const [ninoIds, setNinoIds] = useState<string[]>([]);
  const [returnCandidate, setReturnCandidate] =
    useState<PendingTemporaryExit>();
  const staysQuery = useQuery({
    queryKey: ["shelter", "stays"],
    queryFn: ({ signal }) => listAllActiveStays(signal),
    enabled: canManageMovements,
  });
  const pendingQuery = useQuery({
    queryKey: ["shelter", "pending-exits"],
    queryFn: ({ signal }) => listPendingTemporaryExits(signal),
  });
  const activeStays = useMemo(
    () =>
      (staysQuery.data?.datos ?? []).filter(
        (stay) => !stay.fechaEgreso && !stay.salidaPendiente,
      ),
    [staysQuery.data],
  );
  const createMutation = useMutation({
    retry: false,
    mutationFn: () =>
      createTemporaryExit(stayId, {
        destino: destination.trim(),
        ...(personaInterna
          ? { usuarioAsignadoId: worker.trim() }
          : { personaExternaNombre: worker.trim() }),
        ninoIds,
      }),
    onSuccess: async () => {
      setStayId("");
      setDestination("");
      setWorker("");
      setPersonaInterna(false);
      setNinoIds([]);
      await queryClient.invalidateQueries({ queryKey: ["shelter"] });
    },
  });
  const returnMutation = useMutation({
    retry: false,
    mutationFn: (id: string) => registerShelterReturn(id),
    onSuccess: async () => {
      setReturnCandidate(undefined);
      await queryClient.invalidateQueries({ queryKey: ["shelter"] });
    },
  });
  const destinationError = destination.trim()
    ? undefined
    : "El destino es obligatorio.";
  const workerError = personaInterna
    ? /^[1-9]\d*$/.test(worker.trim())
      ? undefined
      : "Ingresa el identificador de la cuenta interna."
    : worker.trim()
      ? undefined
      : "El nombre de la persona externa es obligatorio.";
  const selectedStay = activeStays.find((stay) => stay.id === stayId);
  const children = selectedStay?.acompanantes ?? [];
  const loadError = staysQuery.error ?? pendingQuery.error;

  return (
    <section>
      <PageHeader
        title="Salidas y retornos"
        description={canManageMovements ? "Registra movimientos temporales de beneficiarias con estancia activa." : canRegisterReturn ? "Consulta y registra los retornos de salidas temporales." : "Consulta las salidas temporales pendientes."}
        action={
          <Link className="button secondary" to="/albergue">
            Volver a Albergue
          </Link>
        }
      />
      {loadError ? (
        <div className="alert error" role="alert">
          <strong>No fue posible consultar las estancias.</strong>
          <span>{apiMessage(loadError) ?? "Inténtalo nuevamente."}</span>
        </div>
      ) : null}
      <div className="shelter-movement-grid">
        {canManageMovements && <section className="panel form-panel">
          <fieldset
            className="shelter-operation"
            disabled={createMutation.isPending}
          >
            <div className="section-heading">
              <h2>Registrar salida temporal</h2>
              <p>La salida temporal no finaliza la estancia.</p>
            </div>
            <div className="form-grid">
              <SelectField
                label="Estancia activa"
                value={stayId}
                onChange={(event) => {
                  const selectedStay = activeStays.find(
                    (stay) => stay.id === event.target.value,
                  );
                  setStayId(event.target.value);
                  setDestination("");
                  setWorker("");
                  setPersonaInterna(false);
                  createMutation.reset();
                  setNinoIds(
                    selectedStay?.acompanantes?.map((child) => child.id) ?? [],
                  );
                }}
                required
              >
                <option value="">Selecciona una estancia</option>
                {activeStays.map((stay) => (
                  <option key={stay.id} value={stay.id}>
                    Estancia de albergue ·{" "}
                    {stay.beneficiariaNombre ||
                      `Expediente #${stay.beneficiariaId}`}
                  </option>
                ))}
              </SelectField>
              <TextField
                label="Destino"
                value={destination}
                maxLength={100}
                error={
                  destination && destinationError ? destinationError : undefined
                }
                onChange={(event) => setDestination(event.target.value)}
                required
              />
              <SelectField
                label="Tipo de persona asignada"
                value={personaInterna ? "interna" : "externa"}
                onChange={(event) => {
                  setPersonaInterna(event.target.value === "interna");
                  setWorker("");
                }}
              >
                <option value="externa">Persona externa</option>
                <option value="interna">Persona interna</option>
              </SelectField>
              <TextField
                label={
                  personaInterna
                    ? "Identificador de cuenta interna"
                    : "Nombre de la persona externa"
                }
                value={worker}
                maxLength={personaInterna ? 19 : 200}
                error={worker && workerError ? workerError : undefined}
                onChange={(event) => setWorker(event.target.value)}
                required
              />
              {children.length > 0 ? (
                <fieldset className="shelter-children-selector">
                  <legend>¿Quiénes salen con la beneficiaria?</legend>
                  <p>
                    Se seleccionan todas por defecto. Puedes dejar algunas o
                    ninguna.
                  </p>
                  <div className="form-actions">
                    <button
                      className="button secondary"
                      type="button"
                      onClick={() =>
                        setNinoIds(children.map((child) => child.id))
                      }
                    >
                      Seleccionar todos
                    </button>
                    <button
                      className="button text"
                      type="button"
                      onClick={() => setNinoIds([])}
                    >
                      Ninguno
                    </button>
                  </div>
                  <div className="shelter-children-list">
                    {children.map((child) => (
                      <label key={child.id}>
                        <input
                          type="checkbox"
                          checked={ninoIds.includes(child.id)}
                          onChange={(event) =>
                            setNinoIds(
                              event.target.checked
                                ? [...ninoIds, child.id]
                                : ninoIds.filter((id) => id !== child.id),
                            )
                          }
                        />
                        {child.nombre}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null}
            </div>
            <div className="form-actions">
              <button
                className="button primary"
                type="button"
                disabled={
                  !selectedStay ||
                  Boolean(destinationError) ||
                  Boolean(workerError) ||
                  createMutation.isPending
                }
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending
                  ? "Registrando…"
                  : "Registrar salida temporal"}
              </button>
            </div>
            {createMutation.isSuccess ? (
              <div className="alert success" role="status">
                <strong>Salida temporal registrada.</strong>
                <span>
                  La estancia sigue activa; registra el retorno cuando la
                  beneficiaria vuelva.
                </span>
              </div>
            ) : null}
            {createMutation.error ? (
              <div className="alert error" role="alert">
                <strong>No fue posible registrar la salida.</strong>
                <span>
                  {apiMessage(createMutation.error) ?? "Inténtalo nuevamente."}
                </span>
              </div>
            ) : null}
          </fieldset>
        </section>}
        <section
          className="panel shelter-pending-panel"
          aria-labelledby="pending-returns-title"
        >
          <div className="panel-section-header">
            <h2 id="pending-returns-title">Retornos pendientes</h2>
            {canRegisterReturn && <p>
              Confirma el retorno solamente cuando la beneficiaria ya esté de
              vuelta.
            </p>}
          </div>
          {pendingQuery.isLoading ? (
            <p className="status-message" role="status">
              Cargando retornos pendientes…
            </p>
          ) : null}
          {!pendingQuery.isLoading &&
          !loadError &&
          (pendingQuery.data?.length ?? 0) === 0 ? (
            <p className="empty-state">No hay retornos pendientes.</p>
          ) : null}
          <div className="shelter-pending-list">
            {(pendingQuery.data ?? []).map((exit) => (
              <article className="shelter-pending" key={exit.movimientoId}>
                <div>
                  <strong>{exit.beneficiariaNombre}</strong>
                  <span>
                    {exit.destino} · Salida: {displayDateTime(exit.fechaSalida)}
                  </span>
                </div>
                {canRegisterReturn && <button
                  className="button secondary"
                  type="button"
                  onClick={() => setReturnCandidate(exit)}
                >
                  Registrar retorno
                </button>}
              </article>
            ))}
          </div>
          {canRegisterReturn && returnCandidate ? (
            <div className="alert warning">
              <strong>Confirmación requerida</strong>
              <span>
                Confirmarás el retorno de {returnCandidate.beneficiariaNombre}.
                Esta acción cerrará su salida temporal.
              </span>
              <div className="warning-actions">
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setReturnCandidate(undefined)}
                >
                  Cancelar
                </button>
                <button
                  className="button primary"
                  type="button"
                  disabled={returnMutation.isPending}
                  onClick={() =>
                    returnMutation.mutate(returnCandidate.estanciaId)
                  }
                >
                  {returnMutation.isPending
                    ? "Confirmando…"
                    : "Confirmar retorno"}
                </button>
              </div>
            </div>
          ) : null}
          {returnMutation.error ? (
            <div className="alert error" role="alert">
              <strong>No fue posible registrar el retorno.</strong>
              <span>
                {apiMessage(returnMutation.error) ?? "Inténtalo nuevamente."}
              </span>
            </div>
          ) : null}
        </section>
      </div>
    </section>
  );
}
