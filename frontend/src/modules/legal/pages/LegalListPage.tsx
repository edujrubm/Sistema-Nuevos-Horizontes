import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCan } from "@/modules/auth/AuthContext";
import { ApiError } from "@/shared/api/api-error";
import { useParams } from "react-router-dom";
import { useCapacidades } from "@/app/capacidades";
import { RecordList } from "@/modules/area-forms/components";
import { legalApi } from "../api/legal-api";
export function LegalListPage({ reference = false }: { reference?: boolean }) {
  const { beneficiariaId = "" } = useParams();
  const caps = useCapacidades();
  const gestionarFichaEspecifica = useCan("gestionar", "fichas_legales");
  const gestionarFichaArea = useCan("gestionar", "fichas_area", "Legal");
  const puedeGestionarFicha = gestionarFichaEspecifica || gestionarFichaArea;
  const puedeDerivar = useCan("gestionar", "referencias");
  const base =
    "/beneficiarias/" +
    beneficiariaId +
    "/" +
    (reference ? "referencias" : "legal");
  return (
    <>
    {reference && puedeDerivar && <DerivacionInterna beneficiariaId={beneficiariaId} />}
    <RecordList
      key={base}
      title={reference ? "Referencias legales" : "Legal"}
      area="Legal"
      beneficiaryId={beneficiariaId}
      queryKey={["legal", "beneficiaria", beneficiariaId, "listado", reference]}
      load={(page, signal) =>
        legalApi.list(beneficiariaId, reference, page, signal)
      }
      open={(id) => base + "/" + id}
      create={base + "/nueva"}
      update={!reference && puedeGestionarFicha ? (id) => `${base}/${id}#correccion` : undefined}
      canCreate={reference ? caps.crearReferencia : caps.crearFicha || puedeGestionarFicha}
      discard={!reference && (caps.editarFicha || puedeGestionarFicha) ? legalApi.discard : undefined}
    />
    </>
  );
}

function DerivacionInterna({ beneficiariaId }: { beneficiariaId: string }) {
  const [abierto, setAbierto] = useState(false);
  const [areaDestinoId, setAreaDestinoId] = useState("");
  const [motivo, setMotivo] = useState("");
  const destinos = useQuery({
    queryKey: ["legal", "derivaciones", "destinos"],
    queryFn: ({ signal }) => legalApi.destinosInternos(signal),
    enabled: abierto,
  });
  const guardar = useMutation({
    mutationFn: () => legalApi.derivarInternamente(beneficiariaId, areaDestinoId, motivo.trim()),
    onSuccess: () => {
      setMotivo("");
      setAreaDestinoId("");
      setAbierto(false);
    },
  });

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!guardar.isPending && areaDestinoId && motivo.trim().length >= 3) guardar.mutate();
  }

  return (
    <section className="panel">
      <button
        type="button"
        className="button secondary"
        aria-expanded={abierto}
        onClick={() => {
          guardar.reset();
          setAbierto(!abierto);
        }}
        disabled={guardar.isPending}
      >
        Registrar derivación interna
      </button>
      {guardar.isSuccess && <p role="status">Derivación registrada.</p>}
      {abierto && (
        <form onSubmit={enviar}>
          <label className="field">
            Área de destino
            <select required value={areaDestinoId} onChange={(e) => setAreaDestinoId(e.target.value)}>
              <option value="">Selecciona el área</option>
              {destinos.data?.data.map((area) => (
                <option key={area.id} value={area.id}>{area.nombre}</option>
              ))}
            </select>
          </label>
          {destinos.isLoading && <p role="status">Cargando áreas…</p>}
          {destinos.isError && <p role="alert">No fue posible cargar las áreas de destino.</p>}
          <label className="field">
            Motivo de la derivación
            <textarea required minLength={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          </label>
          {guardar.isError && (
            <p role="alert">
              {guardar.error instanceof ApiError ? guardar.error.body.mensaje : "No fue posible registrar la derivación."}
            </p>
          )}
          <button className="button primary" type="submit" disabled={guardar.isPending || !areaDestinoId || motivo.trim().length < 3}>
            {guardar.isPending ? "Guardando…" : "Guardar derivación"}
          </button>
        </form>
      )}
    </section>
  );
}