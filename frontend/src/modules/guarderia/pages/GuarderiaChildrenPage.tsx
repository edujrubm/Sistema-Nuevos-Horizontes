import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { AdministrarResponsables } from "../components/AdministrarResponsables";
import {
  BarraBeneficiaria,
  useAreaFicha,
} from "@/shared/context/area-record-context";
import { consultaDesdeQuery } from "@/shared/api/query-result";
import { Cargando, ErrorVista, Paginacion } from "@/shared/components/feedback";
import { guarderiaApi, type DatosHijoGuarderia } from "../api/guarderia-api";

export function GuarderiaChildrenPage() {
  const { beneficiariaId = "" } = useParams();
  const [params] = useSearchParams();
  const ninoId = params.get("nino") ?? "";
  const accionInicial = params.get("accion");
  return <ListadoGuarderia key={`${beneficiariaId}:${ninoId}:${accionInicial}`} beneficiariaId={beneficiariaId}
    ninoId={ninoId} accionInicial={accionInicial} />;
}

function ListadoGuarderia({ beneficiariaId, ninoId, accionInicial }: {
  beneficiariaId: string; ninoId: string; accionInicial: string | null;
}) {
  const [page, setPage] = useState(1);
  const [administrando, setAdministrando] = useState<string | undefined>(accionInicial === "responsables" ? ninoId : undefined);
  const [editando, setEditando] = useState<string | undefined>(accionInicial === "editar" ? ninoId : undefined);
  const [resolver, setResolver] = useState<{ id: string; accion: "aprobar" | "rechazar" }>();
  const { setArea } = useAreaFicha();
  useEffect(() => {
    setArea("Guardería");
    return () => setArea("");
  }, [setArea]);
  const query = consultaDesdeQuery(
    useQuery({
      queryKey: ["guarderia", "beneficiaria", beneficiariaId, "hijos", page, ninoId],
      queryFn: ({ signal }) =>
        guarderiaApi.children(beneficiariaId, page, signal, ninoId || undefined),
      enabled: Boolean(true),
      retry: false,
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    }),
  );
  const [registrando, setRegistrando] = useState(false);
  const [hijoGuardado, setHijoGuardado] = useState(false);
  const alta = useMutation({
    mutationFn: (datos: { nombre: string; cui?: string; fechaNacimiento?: string }) =>
      guarderiaApi.registrarHijo(beneficiariaId, datos),
    onSuccess: () => {
      setRegistrando(false);
      setHijoGuardado(true);
      void query.recargar();
    },
  });
  const [accion, setAccion] = useState<{ id: string; modo: string } | undefined>(accionInicial === "quitar" && ninoId ? { id: ninoId, modo: "solicitar" } : undefined);
  const [aviso, setAviso] = useState("");
  const quitar = useMutation({
    mutationFn: ({ id, modo, motivo }: { id: string; modo: string; motivo: string }) =>
      guarderiaApi.quitarHijo(beneficiariaId, id, motivo, modo),
    onSuccess: ({ estado }) => {
      setAccion(undefined);
      setAviso(estado === "APROBADA" ? "Se quitó el vínculo activo con el expediente."
        : estado === "RECHAZADA" ? "Solicitud rechazada." : "Solicitud enviada a coordinación.");
      void query.recargar();
    },
  });
  const edicion = useMutation({
    mutationFn: (entrada: { id: string; datos: DatosHijoGuarderia & { motivo: string } } |
      { id: string; accion: "aprobar" | "rechazar"; motivo: string }) =>
      "datos" in entrada
        ? guarderiaApi.editarHijo(beneficiariaId, entrada.id, entrada.datos)
        : guarderiaApi.resolverEdicion(beneficiariaId, entrada.id, entrada.accion, entrada.motivo),
    onSuccess: async ({ estado }) => {
      setEditando(undefined);
      setResolver(undefined);
      setAviso(estado === "PENDIENTE" ? "La edición se envió a coordinación."
        : estado === "RECHAZADA" ? "La edición fue rechazada." : "Los datos del niño se actualizaron.");
      await query.recargar();
    },
  });
  return (
    <>
      <header className="page-head">
        <div>
          <h1>Guardería</h1>
        </div>
      </header>
      <BarraBeneficiaria destino="/beneficiarias" etiqueta="Buscar en Guardería" />

      {query.cargando && !query.datos ? (
        <Cargando />
      ) : query.error ? (
        <ErrorVista error={query.error} reintentar={query.recargar} />
      ) : (
        <section className="card">
          <h2>Hijas e hijos del expediente</h2>
          {ninoId && <Link className="button secondary" to={`/beneficiarias/${beneficiariaId}/guarderia`}>Ver todos los hijos</Link>}
          {aviso && <p role="status">{aviso}</p>}
          <ErrorVista error={quitar.error} />
          {hijoGuardado && <p role="status">Hija o hijo registrado en el expediente.</p>}
          {!ninoId && query.datos?.puedeRegistrarHijo && !registrando && (
            <button type="button" onClick={() => {
              alta.reset();
              setHijoGuardado(false);
              setRegistrando(true);
            }}>Agregar hija o hijo</button>
          )}
          {query.datos?.puedeRegistrarHijo && registrando && (
            <form className="ficha-form" onSubmit={(event) => {
              event.preventDefault();
              const campos = new FormData(event.currentTarget);
              alta.mutate({
                nombre: String(campos.get("nombre")).trim(),
                cui: String(campos.get("cui")).trim() || undefined,
                fechaNacimiento: String(campos.get("fechaNacimiento")) || undefined,
              });
            }}>
              <ErrorVista error={alta.error} />
              <fieldset disabled={alta.isPending}>
                <legend>Agregar hija o hijo al expediente</legend>
                <div className="grid">
                  <label>Nombre completo *<input name="nombre" required minLength={2} maxLength={60} pattern=".*[^ ].*" /></label>
                  <label>DPI/CUI<input name="cui" autoComplete="off" inputMode="numeric" pattern="[0-9]{13}" maxLength={13} /><small>Si lo ingresas, escribe los 13 dígitos.</small></label>
                  <label>Fecha de nacimiento *<input name="fechaNacimiento" type="date" required /></label>
                </div>
                <div className="actions">
                  <button type="button" onClick={() => setRegistrando(false)}>Cancelar</button>
                  <button type="submit">Guardar hija o hijo</button>
                </div>
              </fieldset>
            </form>
          )}
          {!query.datos?.datos.length ? (
            <p className="empty">No hay hijas o hijos registrados.</p>
          ) : (
            <ul className="rows">
              {query.datos.datos.map((child) => (
                <li key={child.ninoId} style={{ display: "block" }}>
                  <div className="page-head">
                    <div>
                      <strong>{child.nombre ?? "Registro infantil"}</strong>
                      <small>CUI: {child.cui ?? "Sin registrar"} · Nacimiento: {child.fechaNac ?? "Sin registrar"}</small>
                    </div>
                    {(child.inscrito || child.tieneBorrador || (child.puedeInscribir && query.datos?.admisionConfirmada)) && (
                      <Link className="button secondary" to={`/beneficiarias/${beneficiariaId}/guarderia/${child.ninoId}?paginaHijos=${page}`}>
                        Ver fichas
                      </Link>
                    )}
                    {child.puedeDesvincular && (
                      <div className="actions">
                        {!child.desvinculacionPendiente && (
                          <button type="button" onClick={() => setAccion({ id: child.ninoId, modo: "solicitar" })}>Quitar</button>
                        )}
                        <button type="button" disabled={Boolean(child.edicionPendiente)} onClick={() => {
                          edicion.reset();
                          setResolver(undefined);
                          setEditando(editando === child.ninoId ? undefined : child.ninoId);
                        }}>Editar información</button>
                        <button type="button" aria-expanded={administrando === child.ninoId} onClick={() =>
                          setAdministrando(administrando === child.ninoId ? undefined : child.ninoId)
                        }>Administrar responsables</button>
                      </div>
                    )}
                  </div>
                  <div>
                    {child.puedeDesvincular && (
                      child.desvinculacionPendiente ? (
                        <>
                          <span>Desvinculación pendiente</span>
                          {query.datos?.puedeAprobarDesvinculacion && (
                            <>
                              <button type="button" onClick={() => setAccion({ id: child.ninoId, modo: "aprobar" })}>Aprobar</button>
                              <button type="button" onClick={() => setAccion({ id: child.ninoId, modo: "rechazar" })}>Rechazar</button>
                            </>
                          )}
                        </>
                      ) : null
                    )}
                    {accion?.id === child.ninoId && child.puedeDesvincular &&
                      (accion.modo !== "solicitar" || !child.desvinculacionPendiente) && (
                      <form onSubmit={(event) => {
                        event.preventDefault();
                        const motivo = String(new FormData(event.currentTarget).get("motivo")).trim();
                        if (motivo.length >= 3) quitar.mutate({ ...accion, motivo });
                      }}>
                        <p>La desvinculación cierra la relación activa con este expediente y conserva el historial.</p>
                        <label>Motivo * <input name="motivo" required minLength={3} maxLength={500} /></label>
                        <button type="submit" disabled={quitar.isPending}>Confirmar</button>
                        <button type="button" disabled={quitar.isPending} onClick={() => setAccion(undefined)}>Cancelar</button>
                      </form>
                    )}
                  </div>
                  {child.edicionPendiente && (
                    <div className="card">
                      <strong>Edición pendiente de aprobación</strong>
                      {query.datos?.puedeAprobarDesvinculacion && (
                        <>
                          <p>Propuesta: {child.edicionPendiente.nombre} · CUI: {child.edicionPendiente.cui ?? "Sin registrar"} · Nacimiento: {child.edicionPendiente.fechaNacimiento}</p>
                          <p>Motivo: {child.edicionPendiente.motivo}</p>
                          <div className="actions">
                            <button type="button" onClick={() => { edicion.reset(); setResolver({ id: child.ninoId, accion: "aprobar" }); }}>Aprobar edición</button>
                            <button type="button" onClick={() => { edicion.reset(); setResolver({ id: child.ninoId, accion: "rechazar" }); }}>Rechazar edición</button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                  {resolver?.id === child.ninoId && (
                    <form className="ficha-form" key={resolver.accion} onSubmit={(event) => {
                      event.preventDefault();
                      const motivo = String(new FormData(event.currentTarget).get("motivo")).trim();
                      if (motivo.length >= 3) edicion.mutate({ ...resolver, motivo });
                    }}>
                      <ErrorVista error={edicion.error} />
                      <fieldset disabled={edicion.isPending}>
                        <legend>{resolver.accion === "aprobar" ? "Aprobar edición" : "Rechazar edición"}</legend>
                        <label>Motivo de la decisión *<input name="motivo" required minLength={3} maxLength={500} /></label>
                        <div className="actions">
                          <button type="submit">Confirmar decisión</button>
                          <button type="button" onClick={() => setResolver(undefined)}>Cancelar</button>
                        </div>
                      </fieldset>
                    </form>
                  )}
                  {editando === child.ninoId && child.puedeDesvincular && !child.edicionPendiente && (
                    <form className="ficha-form" onSubmit={(event) => {
                      event.preventDefault();
                      const campos = new FormData(event.currentTarget);
                      edicion.mutate({ id: child.ninoId, datos: {
                        nombre: String(campos.get("nombre")).trim(),
                        cui: String(campos.get("cui")).trim() || null,
                        fechaNacimiento: String(campos.get("fechaNacimiento")),
                        motivo: String(campos.get("motivo")).trim(),
                      } });
                    }}>
                      <ErrorVista error={edicion.error} />
                      <fieldset disabled={edicion.isPending}>
                        <legend>Editar información del niño</legend>
                        <div className="grid">
                          <label>Nombre completo *<input name="nombre" defaultValue={child.nombre ?? ""} required minLength={2} maxLength={60} /></label>
                          <label>CUI<input name="cui" autoComplete="off" defaultValue={child.cui ?? ""} inputMode="numeric" pattern="[0-9]{13}" maxLength={13} /></label>
                          <label>Fecha de nacimiento *<input name="fechaNacimiento" defaultValue={child.fechaNac ?? ""} type="date" required /></label>
                          <label>Motivo del cambio *<input name="motivo" required minLength={3} maxLength={500} /></label>
                        </div>
                        <div className="actions">
                          <button type="submit">{query.datos?.puedeAprobarDesvinculacion ? "Guardar cambios" : "Solicitar edición"}</button>
                          <button type="button" onClick={() => setEditando(undefined)}>Cancelar</button>
                        </div>
                      </fieldset>
                    </form>
                  )}
                  {administrando === child.ninoId && child.puedeDesvincular && (
                    <AdministrarResponsables beneficiaria={beneficiariaId} nino={child.ninoId} />
                  )}
                </li>
              ))}
            </ul>
          )}
          {query.datos && <Paginacion {...query.datos} cambiar={(nuevaPagina) => {
            setAdministrando(undefined);
            setEditando(undefined);
            setResolver(undefined);
            setAccion(undefined);
            setPage(nuevaPagina);
          }} />}
        </section>
      )}
    </>
  );
}
