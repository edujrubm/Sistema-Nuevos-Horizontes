import { RecordEditorShell } from "@/modules/area-forms/components/RecordEditorShell";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/api-error";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useCan } from "@/modules/auth/AuthContext";
import { useCapacidades } from "@/app/capacidades";
import {
  useAreaFicha,
  useBeneficiaria,
} from "@/shared/context/area-record-context";
import { Cargando, ErrorVista } from "@/shared/components/feedback";
import { FormErrorSummary } from "@/shared/components/forms";
import { MarcoFicha } from "@/modules/area-forms/components";
import { socialFields, socialSections } from "../social-form.config";
import { socialApi } from "../api/social-api";
import { useSocialEditor } from "../hooks/useSocialEditor";

const requiredFields = new Set([
  "historiaViolencia", "diagnosticoSocial", "riesgosIdentificados",
  "planEliminacionRiesgos", "objetivoGeneral", "actividades", "evaluacion",
]);

const shortFields = new Set([
  "tipoVivienda",
  "dependenciaEconomica",
  "responsablePlan",
  "areaCoordinacionId",
  "fechaRevision",
  "fechaCierre",
]);
const fieldId = (field: string) => `social-${field.replaceAll(".", "-")}`;

export function SocialEditorPage() {
  const { beneficiariaId = "", fichaId = "" } = useParams();
  const editor = useSocialEditor(beneficiariaId, fichaId);
  const person = useBeneficiaria();
  const { setArea } = useAreaFicha();
  useEffect(() => {
    setArea("Trabajo Social");
    return () => setArea("");
  }, [setArea]);
  const caps = useCapacidades();
  const gestionarFichaEspecifica = useCan("gestionar", "fichas_sociales");
  const gestionarFichaArea = useCan("gestionar", "fichas_area", "Trabajo Social");
  const puedeGestionarFicha = gestionarFichaEspecifica || gestionarFichaArea;
  const [page, setPage] = useState(0);
  const [checkedThrough, setCheckedThrough] = useState(-1);
  const canEdit =
    editor.draft &&
    (puedeGestionarFicha || (editor.record ? caps.editarFicha : caps.crearFicha));
  const editable =
    canEdit && !editor.busy && !editor.conflict && !editor.uncertain;
  const coordinationAreas = useQuery({
    queryKey: ["social", "coordination-areas"],
    queryFn: ({ signal }) => socialApi.coordinationAreas(signal),
    enabled: editable && socialSections[page].campos.includes("areaCoordinacionId"),
  });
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
    ...Object.fromEntries(
      Object.entries(socialFields).map(([key, label]) => [
        `detalle.${key}`,
        label,
      ]),
    ),
  };
  const missingField = (field: string) =>
    requiredFields.has(field) && !String(editor.detail[field] ?? "").trim();
  const fieldError = (field: string) =>
    grouped.get(field)?.join(" ") ||
    (checkedThrough >= page && field.startsWith("detalle.") && missingField(field.slice(8))
      ? "Completa este campo para continuar."
      : undefined);
  function changePage(nextPage: number) {
    if (editable && nextPage > page) {
      setCheckedThrough(nextPage - 1);
      const firstIncomplete = socialSections.findIndex((section, index) =>
        index < nextPage && section.campos.some(missingField),
      );
      if (firstIncomplete >= 0) {
        setPage(firstIncomplete);
        return;
      }
    }
    setPage(nextPage);
  }
  function change(field: string, value: string) {
    editor.change(field, value);
  }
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
    const section = socialSections.findIndex((section) =>
      section.campos.some((field) => fieldId(`detalle.${field}`) === id),
    );
    if (section >= 0) setPage(section);
    requestAnimationFrame(() => document.getElementById(id)?.focus());
  }
  if (editor.cargando) return <Cargando />;
  if (editor.error && !editor.record && fichaId)
    return <ErrorVista error={editor.error} reintentar={editor.reload} />;
  const blocked = editor.conflict || editor.uncertain;
  const editorView = (
    <RecordEditorShell
      editor={editor}
      title="Ficha social"
      area="Trabajo Social"
      type="SOCIAL"
      subject={person?.nombre}
      back={`/beneficiarias/${beneficiariaId}/social`}
      editable={editable}
      canSave={canEdit}
      canConfirm={caps.confirmarFicha || puedeGestionarFicha}
    >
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
        <div className="actions">
          <Link
            className="button secondary"
            to={`/beneficiarias/${beneficiariaId}/documentos?tipo=SOCIAL&formularioId=${editor.record!.id}`}
          >
            Adjuntar documento
          </Link>
        </div>
      )}
      <MarcoFicha paginas={socialSections} pagina={page} cambiar={changePage}>
        <form
          id="social-record-form"
          className="ficha-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (editable) {
              void editor.submit();
            }
          }}
        >
          <fieldset disabled={!editable}>
            <legend>{socialSections[page].titulo}</legend>
            <p className="count">
              Página {page + 1} de {socialSections.length}
            </p>
            {page === 0 && (
              <div className="grid card registro">
                <label>
                  Nombre
                  <span className="readonly">
                    {person?.nombre ?? "Consultar expediente"}
                  </span>
                </label>
                <label>
                  DPI/CUI
                  <span className="readonly">
                    {person?.cuiEnmascarado ?? "Protegido o sin registrar"}
                  </span>
                </label>
              </div>
            )}
            <div className="grid">
              <label>
                Fecha de atención
                <input
                  required
                  type="datetime-local"
                  {...accessibility("fechaAtencion")}
                  value={editor.attention}
                  onChange={(event) => {
                    editor.setAttention(event.target.value);
                  }}
                />
                {errorText("fechaAtencion")}
              </label>
              <label>
                Identificador del profesional
                <input
                  required
                  pattern="[0-9]+"
                  {...accessibility("profesionalId")}
                  value={editor.professional}
                  onChange={(event) => {
                    editor.setProfessional(event.target.value);
                  }}
                />
                {errorText("profesionalId")}
              </label>
            </div>
            <div className="grid card">
              <h3 className="full">{socialSections[page].tarjeta}</h3>
              {socialSections[page].campos.map((field) => (
                <label
                  key={field}
                  className={shortFields.has(field) ? undefined : "full"}
                >
                  {socialFields[field]}
                  {requiredFields.has(field) && <span className="required-marker"> *</span>}
                  {!editable ? (
                    <span className="readonly">
                      {editor.detail[field] === true
                        ? "Sí"
                        : editor.detail[field] === false
                          ? "No"
                          : String(editor.detail[field] ?? "Sin registrar")}
                    </span>
                  ) : field === "areaCoordinacionId" ? (
                    <select
                      {...accessibility(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(event) => change(field, event.target.value)}
                      disabled={coordinationAreas.isPending || coordinationAreas.isError}
                    >
                      <option value="">{coordinationAreas.isError
                        ? "No se pudieron cargar las áreas"
                        : coordinationAreas.isPending ? "Cargando áreas…" : "Sin registrar"}</option>
                      {coordinationAreas.data?.data?.map((area) => (
                        <option key={area.id} value={area.id}>{area.nombre}</option>
                      ))}
                    </select>
                  ) : field === "dependenciaEconomica" ||
                    field === "tipoVivienda" ? (
                    <select
                      {...accessibility(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(event) => change(field, event.target.value)}
                    >
                      <option value="">Sin registrar</option>
                      {(field === "tipoVivienda"
                        ? ["Alquilada", "Propia", "Prestada", "Temporal"]
                        : ["true", "false"]
                      ).map((value) => (
                        <option key={value} value={value}>
                          {value === "true"
                            ? "Sí"
                            : value === "false"
                              ? "No"
                              : value}
                        </option>
                      ))}
                    </select>
                  ) : shortFields.has(field) ? (
                    <input
                      type={field.startsWith("fecha") ? "date" : "text"}
                      maxLength={20000}
                      {...accessibility(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(event) => change(field, event.target.value)}
                    />
                  ) : (
                    <textarea
                      rows={3}
                      maxLength={20000}
                      {...accessibility(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(event) => change(field, event.target.value)}
                    />
                  )}
                  {errorText(`detalle.${field}`)}
                </label>
              ))}
            </div>
          </fieldset>
        </form>

        <div className="actions">
          <button
            disabled={page === 0}
            onClick={() => setPage((current) => current - 1)}
          >
            Anterior
          </button>
          {page < socialSections.length - 1 && (
            <button onClick={() => changePage(page + 1)}>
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
