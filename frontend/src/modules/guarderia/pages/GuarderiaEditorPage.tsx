import { validarCabeceraGuarderia } from "../validation/validar-cabecera";
import { RecordEditorShell } from "@/modules/area-forms/components/RecordEditorShell";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/api-error";
import { ResponsablesGuarderia } from "../components/ResponsablesGuarderia";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";

import { useCan, useEmployeeId } from "@/modules/auth/AuthContext";
import { useAreaFicha } from "@/shared/context/area-record-context";
import { Cargando, ErrorVista } from "@/shared/components/feedback";
import { FormErrorSummary } from "@/shared/components/forms";
import { MarcoFicha } from "@/modules/area-forms/components";
import { consultaDesdeQuery } from "@/shared/api/query-result";
import { Paginacion } from "@/shared/components/feedback";
import { guarderiaApi, childrenPage } from "../api/guarderia-api";
import { useGuarderiaEditor } from "../hooks/useGuarderiaEditor";

const guarderiaSections = [
  { titulo: "Datos del niño", tarjeta: "Datos del niño", campos: [] },
  { titulo: "Personas autorizadas", tarjeta: "Personas autorizadas", campos: [] },
];
const fieldId = (field: string) => `guarderia-${field.replaceAll(".", "-")}`;

export function GuarderiaEditorPage({ soloHistorial = false }: { soloHistorial?: boolean }) {
  const { beneficiariaId = "", fichaId = "" } = useParams();
  const [search, setSearch] = useSearchParams();
  const childPage = childrenPage(search.get("paginaHijos"));
  const children = consultaDesdeQuery(
    useQuery({
      queryKey: [
        "guarderia",
        "beneficiaria",
        beneficiariaId,
        "hijos",
        childPage,
      ],
      queryFn: ({ signal }) =>
        guarderiaApi.children(beneficiariaId, childPage, signal),
      enabled: Boolean(true),
      retry: false,
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    }),
  );
  const employeeId = useEmployeeId();
  const editor = useGuarderiaEditor(beneficiariaId, fichaId, employeeId);
  const child = children.datos?.datos.find((n) => n.ninoId === editor.ninoId);
  const { setArea } = useAreaFicha();
  useEffect(() => {
    setArea("Guardería");
    return () => setArea("");
  }, [setArea]);
  const puedeCrear = useCan("crear", "fichas_guarderia");
  const puedeEditar = useCan("editar", "fichas_guarderia");
  const puedeConfirmar = useCan("confirmar", "fichas_guarderia");
  const [page, setPage] = useState(0);
  const [stepChecked, setStepChecked] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [responsablesDirty, setResponsablesDirty] = useState(false);
  useEffect(
    () => editor.setAuxiliaryDirty(responsablesDirty),
    [responsablesDirty, editor.setAuxiliaryDirty],
  );
  const canEdit =
    !soloHistorial && editor.draft &&
    (editor.record
      ? puedeEditar
      : puedeCrear && children.datos?.admisionConfirmada !== false && child?.puedeInscribir !== false);
  const editable =
    canEdit &&
    !editor.busy &&
    !editor.conflict &&
    !editor.uncertain &&
    (!!editor.record || !!child);
  function validateStep(nextPage: number) {
    setStepChecked(false);
    setStepErrors({});
    if (editable && nextPage > page) {
      const issues: Record<string, string> = {};
      try {
        validarCabeceraGuarderia(editor.attention, editor.professional);
        if (child?.fechaNac && editor.attention < child.fechaNac)
          issues.fechaAtencion = "La fecha de atención no puede ser anterior al nacimiento.";
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        for (const issue of error.body.errores) issues[issue.campo] = issue.mensaje;
      }
      if (Object.keys(issues).length) {
        setStepErrors(issues);
        return;
      }
      setStepChecked(true);
    }
    setPage(nextPage);
  }

  const errors =
    editor.error instanceof ApiError ? editor.error.body.errores : [];
  const grouped = new Map<string, string[]>();
  for (const error of errors)
    grouped.set(error.campo, [
      ...(grouped.get(error.campo) ?? []),
      error.mensaje,
    ]);
  const labels: Record<string, string> = {
    fechaAtencion: "Fecha de atención",
    profesionalId: "Identificador del profesional",
    ninoId: "Niña o niño",
    responsables: "Personas autorizadas",
  };
  const fieldError = (field: string) => stepErrors[field] || grouped.get(field)?.join(" ");
  const accessibility = (field: string) => ({
    id: fieldId(field),
    "aria-label": labels[field],
    "aria-invalid": Boolean(fieldError(field)) || undefined,
    "aria-describedby": fieldError(field)
      ? fieldId(field) + "-error"
      : undefined,
  });
  const errorText = (field: string) =>
    fieldError(field) ? (
      <span className="field-error" id={fieldId(field) + "-error"}>
        {fieldError(field)}
      </span>
    ) : null;
  function focusField(id: string) {
    setPage(id === fieldId("responsables") ? 1 : 0);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  if (editor.cargando && !editor.record) return <Cargando />;
  if (editor.error && !editor.record && fichaId)
    return <ErrorVista error={editor.error} reintentar={editor.reload} />;
  const blocked = editor.conflict || editor.uncertain;
  const editorView = (
    <RecordEditorShell
      editor={editor}
      title="Ficha de Guardería"
      area="Guardería"
      type="GUARDERIA"
      subject={child?.nombre ?? undefined}
      back={`/beneficiarias/${beneficiariaId}/guarderia`}
      editable={editable}
      canSave={canEdit}
      canConfirm={canEdit && puedeConfirmar}
      auxiliaryDirty={editor.auxiliaryDirty}
    >
      {soloHistorial && (
        <p>Registro histórico. Para actualizar la información del niño o sus responsables, vuelve al listado de Guardería.</p>
      )}
      {editor.auxiliaryDirty && (
        <div className="alert" role="status">
          Guarda o cancela la captura pendiente antes de guardar la ficha.
          <button type="button" onClick={() => setPage(1)}>
            Volver a la captura pendiente
          </button>
        </div>
      )}
      <FormErrorSummary
        errors={[...grouped].map(([field, messages]) => ({
          fieldId: fieldId(field),
          label: labels[field] ?? field,
          message: messages.join(" "),
        }))}
        requestId={
          editor.error instanceof ApiError
            ? editor.error.body.idSolicitud
            : undefined
        }
        onFieldClick={focusField}
      />
      {!blocked && <ErrorVista error={errors.length ? undefined : editor.error} />}
      {(editor.record?.estadoCodigo ?? editor.record?.estado) === "CONFIRMADO" && (
        <Link className="button secondary"
          to={`/beneficiarias/${beneficiariaId}/documentos?tipo=GUARDERIA&formularioId=${editor.record!.id}`}>
          Adjuntar PDF
        </Link>
      )}
      <ErrorVista error={children.error} reintentar={children.recargar} />
      {!editor.record && children.datos?.admisionConfirmada === false && (
        <p>Confirma primero la ficha inicial del expediente.</p>
      )}
      {!editor.record && (
        <section className="card">
          <h2>Seleccionar niña o niño</h2>
          <label>
            Niña o niño vinculado *
            <select
              required
              value={editor.ninoId}
              disabled={children.cargando || !!children.error}
              onChange={(event) => editor.setNinoId(event.target.value)}
            >
              <option value="">Seleccionar</option>
              {children.datos?.datos
                .filter((n) => n.puedeInscribir !== false)
                .map((n) => (
                  <option key={n.ninoId} value={n.ninoId}>
                    {n.nombre}
                  </option>
                ))}
            </select>
          </label>
          {children.datos && (
            <Paginacion
              {...children.datos}
              cambiar={(page) => {
                editor.setNinoId("");
                setSearch((current) => {
                  const next = new URLSearchParams(current);
                  next.set("paginaHijos", String(page));
                  next.delete("ninoId");
                  return next;
                });
              }}
            />
          )}
        </section>
      )}
      <MarcoFicha paginas={guarderiaSections} pagina={page} cambiar={validateStep}>
        {stepChecked && (
          <div className="alert success" role="status">
            La página anterior pasó la validación. Usa Guardar borrador para conservar tus cambios.
          </div>
        )}
        {Object.keys(stepErrors).length > 0 && (
          <div className="alert error" role="alert">Corrige los campos indicados para continuar.</div>
        )}
        {!editor.record && editable && (
          <p>Esta ficha aparecerá en el listado del área después de guardar el borrador.</p>
        )}
        <form
          id="guarderia-record-form"
          className="ficha-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (editable) {
              void editor.submit();
            }
          }}
        >
          <fieldset disabled={!editable || editor.auxiliaryDirty}>
            <legend>{guarderiaSections[page].titulo}</legend>
            <p className="count">
              Página {page + 1} de {guarderiaSections.length}
            </p>
            {page === 0 && (
              <div className="grid card registro">
                <div id={fieldId("ninoId")} tabIndex={-1}>
                  <strong>Nombre completo</strong>
                  <p>{child?.nombre ?? "Sin seleccionar"}</p>
                </div>
                <div>
                  <strong>CUI</strong>
                  <p>{child?.cui ?? "Sin registrar"}</p>
                </div>
                <div>
                  <strong>Fecha de nacimiento</strong>
                  <p>{child?.fechaNac ?? "Sin registrar"}</p>
                </div>
                <label>
                  <span>Fecha de atención <span className="required-marker">*</span></span>
                  <input
                    required
                    type="date"
                    {...accessibility("fechaAtencion")}
                    value={editor.attention}
                    onChange={(event) => {
                      editor.setAttention(event.target.value);
                      setStepErrors({});
                      setStepChecked(false);
                    }}
                  />
                  {errorText("fechaAtencion")}
                </label>
              </div>
            )}
            {page === 1 && !editor.record && (
              <p>Selecciona Guardar borrador para poder agregar personas autorizadas.</p>
            )}
          </fieldset>
        </form>
        {editor.record && (
          <div id={fieldId("responsables")} tabIndex={-1}>
          <ResponsablesGuarderia
            key={editor.record.id}
            beneficiariaId={beneficiariaId}
            fichaId={editor.record.id}
            version={editor.record.version}
            visible={page === 1}
            editable={editable && !editor.dirty}
            onSaved={editor.acceptVersion}
            onReload={editor.reload}
            onDirty={setResponsablesDirty}
          />
          </div>
        )}
        <div className="actions">
          <button
            disabled={page === 0}
            onClick={() => validateStep(page - 1)}
          >
            Anterior
          </button>
          {page < guarderiaSections.length - 1 && (
            <button onClick={() => validateStep(page + 1)}>
              Siguiente página
            </button>
          )}
        </div>
      </MarcoFicha>
    </RecordEditorShell>
  );
  return (
    <>
      {blocked && <ErrorVista error={editor.error} reintentar={editor.reload} />}
      {editorView}
    </>
  );
}
