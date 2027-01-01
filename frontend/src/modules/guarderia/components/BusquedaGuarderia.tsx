import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Cargando, ErrorVista, Paginacion } from "@/shared/components/feedback";
import { guarderiaApi } from "../api/guarderia-api";

export function BusquedaGuarderia({ alBuscar }: { alBuscar?: (activa: boolean) => void } = {}) {
  const [entrada, setEntrada] = useState("");
  const termino = entrada.trim();
  const [busqueda, setBusqueda] = useState({ termino: "", pagina: 1 });
  const resultados = useQuery({
    queryKey: ["guarderia", "busqueda", busqueda],
    queryFn: ({ signal }) => guarderiaApi.buscar(busqueda.termino, busqueda.pagina, signal),
    enabled: termino.length >= 2 && termino === busqueda.termino,
    retry: false,
    gcTime: 0,
  });

  useEffect(() => {
    const espera = window.setTimeout(() => {
      setBusqueda({ termino: termino.length >= 2 ? termino : "", pagina: 1 });
    }, 350);
    return () => window.clearTimeout(espera);
  }, [termino]);
  const mostrarResultados = termino.length >= 2 && termino === busqueda.termino;

  return (
    <section className="panel search-panel" aria-labelledby="busqueda-guarderia">
      <h2 id="busqueda-guarderia">Búsqueda de Guardería</h2>
      <label htmlFor="guarderia-termino">Nombre o documento de identificación</label>
      <input id="guarderia-termino" type="search" maxLength={100} autoComplete="off"
        value={entrada}
        onChange={(event) => {
          const texto = event.target.value;
          setEntrada(texto);
          alBuscar?.(texto.trim().length >= 2);
        }}
        placeholder="Beneficiaria, hija o hijo, o responsable" />
      <small>La búsqueda se actualiza al escribir. Para buscar por documento, escribe el número completo.</small>
      {mostrarResultados && (
      <>
      {resultados.isLoading && <Cargando />}
      <ErrorVista error={resultados.error} reintentar={() => void resultados.refetch()} />
      {resultados.data?.total === 0 && <p role="status">No hay coincidencias en Guardería.</p>}
      {resultados.data && resultados.data.total > 0 && (
        <>
          <ul className="rows">
            {resultados.data.datos.map((resultado) => {
              const base = `/beneficiarias/${resultado.beneficiariaId}/guarderia`;
              const nino = `${base}?nino=${resultado.ninoId}`;
              return (
                <li key={`${resultado.tipo}-${resultado.id}`}>
                  <div>
                    <strong>{resultado.nombre ?? "Nombre sin registrar"}</strong>
                    <small>
                      {resultado.tipo === "hijo" ? `Hija o hijo de ${resultado.nombreBeneficiaria}`
                        : resultado.tipo === "responsable" ? `Responsable de ${resultado.nombreNino}` : "Beneficiaria"}
                    </small>
                  </div>
                  <div className="actions">
                    {resultado.tipo === "hijo" ? (
                      <>
                        <Link className="button secondary" to={`${nino}&accion=editar`}>Editar información</Link>
                        <Link className="button secondary" to={`${nino}&accion=responsables`}>Administrar responsables</Link>
                        <Link className="button secondary" to={`${nino}&accion=quitar`}>Quitar</Link>
                      </>
                    ) : (
                      <Link className="button secondary" to={resultado.tipo === "responsable" ? `${nino}&accion=responsables` : base}>
                        {resultado.tipo === "responsable" ? "Ver responsable" : "Ver hijos en Guardería"}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Paginacion {...resultados.data} cambiar={(pagina) => setBusqueda({ ...busqueda, pagina })} />
        </>
      )}
      </>
      )}
    </section>
  );
}
