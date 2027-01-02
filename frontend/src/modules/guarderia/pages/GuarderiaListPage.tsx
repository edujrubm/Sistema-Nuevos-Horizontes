import { useCan } from "@/modules/auth/AuthContext";
import { useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useAreaFicha } from "@/shared/context/area-record-context";
import { RecordList } from "@/modules/area-forms/components";
import { guarderiaApi, childrenPage } from "../api/guarderia-api";
export function GuarderiaListPage({ soloHistorial = false }: { soloHistorial?: boolean }) {
  const { beneficiariaId = "", hijoId = "" } = useParams();
  const [search] = useSearchParams(),
    childPage = childrenPage(search.get("paginaHijos"));
  const { setArea } = useAreaFicha();
  useEffect(() => {
    setArea("Guardería");
    return () => setArea("");
  }, [setArea]);
  const crear = useCan("crear", "fichas_guarderia");
  const editar = useCan("editar", "fichas_guarderia");
  const { data } = useQuery({
    queryKey: ["guarderia", "beneficiaria", beneficiariaId, "hijos", childPage],
    queryFn: ({ signal }) => guarderiaApi.children(beneficiariaId, childPage, signal),
    retry: false,
  });
  const child = data?.datos.find((item) => item.ninoId === hijoId);
  const base = "/beneficiarias/" + beneficiariaId + "/guarderia";
  return (
    <>
    {child && (
      <section className="card" aria-label="Datos del niño">
        <h2>{child.nombre}</h2>
        <p>CUI: {child.cui ?? "Sin registrar"}</p>
        <p>Fecha de nacimiento: {child.fechaNac ?? "Sin registrar"}</p>
      </section>
    )}
    <RecordList
      key={base + "/" + hijoId + "/" + childPage}
      title="Guardería"
      area="Guardería"
      beneficiaryId={beneficiariaId}
      queryKey={[
        "guarderia",
        "beneficiaria",
        beneficiariaId,
        "hijo",
        hijoId,
        "fichas",
        childPage,
      ]}
      load={(page, signal) =>
        guarderiaApi.list(beneficiariaId, hijoId, page, childPage, signal)
      }
      open={(id) => base + "/fichas/" + id + "?paginaHijos=" + childPage}
      create={base + "/nueva?ninoId=" + hijoId + "&paginaHijos=" + childPage}
      canCreate={!soloHistorial && crear && data?.admisionConfirmada === true && child?.puedeInscribir === true}
      discard={!soloHistorial && editar ? guarderiaApi.discard : undefined}
    />
    </>
  );
}
