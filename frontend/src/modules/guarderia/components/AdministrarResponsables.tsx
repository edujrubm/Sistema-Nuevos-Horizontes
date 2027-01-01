import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Cargando, ErrorVista } from "@/shared/components/feedback";
import { guarderiaApi, type ResponsableDelNino } from "../api/guarderia-api";

const parentescos = [
  "Madre", "Padre", "Hermana/o", "Abuela/o", "Tía/o", "Prima/o",
  "Madrastra", "Padrastro", "Hija/o", "Tutora/or legal", "Otro",
];
const otrosVinculos = ["Madrina", "Padrino", "Vecina/o", "Amiga/o de la familia", "Persona cuidadora"];

export function AdministrarResponsables({ beneficiaria, nino }: { beneficiaria: string; nino: string }) {
  const [edicion, setEdicion] = useState<ResponsableDelNino | "nueva">();
  const [eliminar, setEliminar] = useState<ResponsableDelNino>();
  const [tipo, setTipo] = useState<ResponsableDelNino["tipoDocumento"]>("DPI_CUI");
  const [aviso, setAviso] = useState("");
  const responsables = useQuery({
    queryKey: ["guarderia", "responsables-nino", beneficiaria, nino],
    queryFn: ({ signal }) => guarderiaApi.responsablesDelNino(beneficiaria, nino, signal),
    retry: false,
  });
  const [parentesco, setParentesco] = useState("");
  const actual = edicion === "nueva" ? undefined : edicion;
  const guardar = useMutation({
    mutationFn: (datos: Omit<ResponsableDelNino, "id">) =>
      guarderiaApi.guardarResponsableDelNino(beneficiaria, nino, datos, actual?.id),
    onSuccess: async () => {
      setEdicion(undefined);
      setAviso("Cambios guardados.");
      await responsables.refetch();
    },
  });
  const quitar = useMutation({
    mutationFn: (persona: ResponsableDelNino) =>
      guarderiaApi.eliminarResponsableDelNino(beneficiaria, nino, persona.id, persona.version),
    onSuccess: async () => {
      setEliminar(undefined);
      setAviso("Se retiró la autorización.");
      await responsables.refetch();
    },
  });

  function iniciar(persona: ResponsableDelNino | "nueva") {
    guardar.reset();
    setAviso("");
    setEliminar(undefined);
    setTipo(persona === "nueva" ? "DPI_CUI" : persona.tipoDocumento);
    setParentesco(persona === "nueva" ? "" : parentescos.includes(persona.relacion) ? persona.relacion : "Otro");
    setEdicion(persona);
  }

  function enviar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const datos = new FormData(event.currentTarget);
    guardar.mutate({
      nombre: String(datos.get("nombre")).trim(),
      numeroDocumento: String(datos.get("documento")).trim(),
      tipoDocumento: tipo,
      relacion: parentesco === "Otro" ? String(datos.get("otroParentesco")).trim() : parentesco,
      telefono: String(datos.get("telefono")).trim(),
      version: actual?.version ?? 1,
    });
  }

  const ocupado = guardar.isPending || quitar.isPending;
  return (
    <section className="card" aria-label="Personas autorizadas">
      <h3>Personas autorizadas</h3>
      <p>Estas personas pueden dejar o recoger al niño en Guardería.</p>
      {aviso && <p role="status">{aviso}</p>}
      <ErrorVista error={responsables.error} reintentar={() => void responsables.refetch()} />
      <ErrorVista error={quitar.error} />
      {responsables.isPending && <Cargando />}
      {responsables.data?.datos.length === 0 && <p>No hay personas autorizadas registradas.</p>}
      {responsables.data?.datos.map((persona) => (
        <div className="card" key={persona.id}>
          <strong>{persona.nombre}</strong>
          <dl>
            <dt>Parentesco</dt><dd>{persona.relacion}</dd>
            <dt>{persona.tipoDocumento === "DPI_CUI" ? "DPI/CUI" : persona.tipoDocumento === "PASAPORTE" ? "Pasaporte" : "Otro documento"}</dt>
            <dd>{persona.numeroDocumento}</dd>
            <dt>Teléfono</dt><dd>{persona.telefono}</dd>
          </dl>
          <div className="actions">
            <button type="button" disabled={ocupado} onClick={() => iniciar(persona)}>Editar responsable</button>
            <button type="button" disabled={ocupado} onClick={() => {
              quitar.reset();
              setEdicion(undefined);
              setEliminar(persona);
            }}>Eliminar responsable</button>
          </div>
          {eliminar?.id === persona.id && (
            <div>
              <p>¿Retirar la autorización de {persona.nombre}?</p>
              <div className="actions">
                <button type="button" disabled={ocupado} onClick={() => quitar.mutate(persona)}>Sí, retirar autorización</button>
                <button type="button" disabled={ocupado} onClick={() => setEliminar(undefined)}>Cancelar</button>
              </div>
            </div>
          )}
        </div>
      ))}
      {!edicion && responsables.data && (
        <button type="button" disabled={ocupado} onClick={() => iniciar("nueva")}>Agregar responsable</button>
      )}
      {edicion && (
        <form className="ficha-form" key={actual?.id ?? "nueva"} onSubmit={enviar}>
          <ErrorVista error={guardar.error} />
          <fieldset disabled={ocupado}>
            <legend>{actual ? "Editar responsable" : "Agregar responsable"}</legend>
            <div className="grid">
              <label>Nombre completo *<input name="nombre" defaultValue={actual?.nombre} required maxLength={200} pattern=".*[^ ].*" /></label>
              <label>Tipo de documento *
                <select value={tipo} onChange={(event) => setTipo(event.target.value as ResponsableDelNino["tipoDocumento"])}>
                  <option value="DPI_CUI">DPI/CUI</option>
                  <option value="PASAPORTE">Pasaporte</option>
                  <option value="OTRO">Otro documento</option>
                </select>
              </label>
              <label>Número de documento *
                <input key={tipo} name="documento" defaultValue={tipo === actual?.tipoDocumento ? actual.numeroDocumento : ""}
                  required inputMode={tipo === "DPI_CUI" ? "numeric" : "text"}
                  maxLength={tipo === "DPI_CUI" ? 13 : 40} pattern={tipo === "DPI_CUI" ? "[0-9]{13}" : ".*[^ ].*"} />
                {tipo === "DPI_CUI" && <small>Escribe los 13 dígitos.</small>}
              </label>
              <label>Parentesco *
                <select name="relacion" required value={parentesco} onChange={(event) => setParentesco(event.target.value)}>
                  <option value="">Seleccionar parentesco</option>
                  {parentescos.map((opcion) => <option key={opcion} value={opcion}>{opcion}</option>)}
                </select>
              </label>
              {parentesco === "Otro" && (
                <label>Especifica el vínculo *
                  <input name="otroParentesco" list={`vinculos-guarderia-${nino}`} required maxLength={200}
                    pattern=".*[^ ].*" defaultValue={actual && !parentescos.includes(actual.relacion) ? actual.relacion : ""}
                    placeholder="Selecciona una opción o escribe el vínculo" />
                  <datalist id={`vinculos-guarderia-${nino}`}>
                    {otrosVinculos.map((opcion) => <option key={opcion} value={opcion} />)}
                  </datalist>
                </label>
              )}
              <label>Teléfono *<input type="tel" name="telefono" defaultValue={actual?.telefono} required maxLength={25} pattern=".*[^ ].*" /></label>
            </div>
            <div className="actions">
              <button type="submit">Guardar responsable</button>
              <button type="button" onClick={() => setEdicion(undefined)}>Cancelar</button>
            </div>
          </fieldset>
        </form>
      )}
    </section>
  );
}
