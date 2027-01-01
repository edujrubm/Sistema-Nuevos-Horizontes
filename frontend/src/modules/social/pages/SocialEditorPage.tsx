import { validarCabeceraSocial } from "../validation/validar-cabecera";
import { CorreccionConfirmada } from "@/modules/area-forms/components/CorreccionConfirmada";
import { RecordEditorShell } from "@/modules/area-forms/components/RecordEditorShell";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/api-error";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { useEmployeeId, useCan } from "@/modules/auth/AuthContext";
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
  const employeeId = useEmployeeId();
  const professional = editor.record
    ? editor.professional
    : employeeId ?? editor.professional;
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
  const [stepChecked, setStepChecked] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const [checkedThrough, setCheckedThrough] = useState(-1);
  const canEdit =
    (editor.draft || editor.correction) &&
    (puedeGestionarFicha || (editor.record ? caps.editarFicha : caps.crearFicha));
  const editable =
    canEdit && !editor.busy && !editor.conflict && !editor.uncertain;
  function validateStep(nextPage: number) {
    setStepChecked(false);
    setStepErrors({});
    if (editable && nextPage > page) {
      const issues: Record<string, string> = {};
      try {
        validarCabeceraSocial(editor.attention, professional);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        for (const issue of error.body.errores) issues[issue.campo] = issue.mensaje;
      }
      for (const field of socialSections[page].campos) {
        const value = String(editor.detail[field] ?? "");
        if (field.startsWith("fecha") && value) {
          const date = new Date(value + "T00:00:00Z");
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
              !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
            issues[`detalle.${field}`] = "Selecciona una fecha válida.";
        }
        if (field === "areaCoordinacionId" && value && !/^[1-9]\d*$/.test(value))
          issues[`detalle.${field}`] = "Selecciona un área de la lista.";
      }
      if (Object.keys(issues).length) {
        setStepErrors(issues);
        return;
      }
      if (socialSections.some((section, index) =>
        index < nextPage && section.campos.some(missingField)
      )) {
        changePage(nextPage);
        return;
      }
      setStepChecked(true);
    }
    changePage(nextPage);
  }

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
    stepErrors[field] || grouped.get(field)?.join(" ") ||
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
        setStepErrors(Object.fromEntries(socialSections[firstIncomplete].campos
          .filter(missingField)
          .map(field => [`detalle.${field}`, "Completa este campo para continuar."])));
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
      canConfirm={editor.draft && (caps.confirmarFicha || puedeGestionarFicha)}
      correction={editor.correction}
      saveDisabled={editor.correction && editor.reason.trim().length < 3}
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
      {!editor.draft && editor.record && (editor.record.estadoCodigo ?? editor.record.estado) === "CONFIRMADO" && !editor.correction && (
        <CorreccionConfirmada id={editor.record.id} actualizar={() => editor.setCorrection(true)} />
      )}
      {editor.correction && (
        <label className="field">Motivo de la corrección *
          <textarea value={editor.reason} required minLength={3} maxLength={500}
            onChange={(event) => editor.setReason(event.target.value)} />
        </label>
      )}
      <MarcoFicha paginas={socialSections} pagina={page} cambiar={validateStep}>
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
          id="social-record-form"
          className="ficha-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (editable && (!editor.correction || editor.reason.trim().length >= 3)) {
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
                <span>Fecha de atención <span className="required-marker">*</span></span>
                <input
                  required
                  type="date"
                  {...accessibility("fechaAtencion")}
                  value={editor.attention.slice(0, 10)}
                  onChange={(event) => {
                    editor.setAttention(event.target.value ? event.target.value + "T00:00" : "");
                  }}
                />
                {errorText("fechaAtencion")}
              </label>
              <label>
                <span>Identificador del profesional <span className="required-marker">*</span></span>
                <input
                  required
                  pattern="[0-9]+"
                  readOnly={Boolean(employeeId)}
                  {...accessibility("profesionalId")}
                  value={professional}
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
                  <span>
                    {socialFields[field]}
                    {requiredFields.has(field) && <span className="required-marker"> *</span>}
                  </span>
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
            onClick={() => validateStep(page - 1)}
          >
            Anterior
          </button>
          {page < socialSections.length - 1 && (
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
