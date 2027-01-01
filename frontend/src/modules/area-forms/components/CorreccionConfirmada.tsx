import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/shared/api/area-records";
import { ErrorVista } from "@/shared/components/feedback";

export function CorreccionConfirmada({ id, actualizar }: { id: string; actualizar: () => void }) {
  const { hash } = useLocation();
  const panel = useRef<HTMLElement>(null);
  const [operacion, setOperacion] = useState<string>();
  const estado = useQuery({
    queryKey: ["correccion-ficha-area", id],
    queryFn: ({ signal }) => api.estadoCorreccion(id, signal),
    retry: false,
  });
  const mutation = useMutation({
    mutationFn: ({ accion, motivo }: { accion: string; motivo: string }) =>
      accion === "solicitar" ? api.solicitarCorreccion(id, motivo) : api.aprobarCorreccion(accion, motivo),
    onSuccess: async () => {
      setOperacion(undefined);
      await estado.refetch();
    },
  });
  const cargado = Boolean(estado.data);
  useEffect(() => {
    if (cargado && hash === "#correccion") panel.current?.focus();
  }, [cargado, hash]);
  if (estado.error) return <ErrorVista error={estado.error} reintentar={() => void estado.refetch()} />;
  if (!estado.data) return null;

  return (
    <section className="card" id="correccion" ref={panel} tabIndex={-1} aria-label="Actualización de ficha confirmada">
      {estado.data.puedeActualizar ? (
        <button className="button secondary" type="button" onClick={actualizar}>Actualizar</button>
      ) : estado.data.pendiente ? (
        <p>La solicitud de corrección está pendiente de aprobación.</p>
      ) : estado.data.puedeSolicitar ? (
        <button className="button secondary" type="button" onClick={() => {
          mutation.reset();
          setOperacion("solicitar");
        }}>Solicitar actualización</button>
      ) : (
        <p>La persona a cargo debe solicitar la actualización. Coordinación podrá aprobarla desde esta ficha.</p>
      )}
      {estado.data.solicitudes.map((solicitud) => (
        <div key={solicitud.id}>
          <p><strong>{solicitud.solicitante}</strong> solicita una corrección. {solicitud.motivo}</p>
          <button type="button" onClick={() => {
            mutation.reset();
            setOperacion(solicitud.id);
          }}>Aprobar solicitud</button>
        </div>
      ))}
      {operacion && (
        <form key={operacion} onSubmit={(event) => {
          event.preventDefault();
          const motivo = String(new FormData(event.currentTarget).get("motivo")).trim();
          if (motivo.length >= 3) mutation.mutate({ accion: operacion, motivo });
        }}>
          <ErrorVista error={mutation.error} />
          <fieldset disabled={mutation.isPending}>
            <legend>{operacion === "solicitar" ? "Solicitar actualización" : "Aprobar solicitud"}</legend>
            <label>Motivo *<textarea name="motivo" required minLength={3} maxLength={500} /></label>
            <button type="submit">Confirmar</button>
            <button type="button" onClick={() => setOperacion(undefined)}>Cancelar</button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
