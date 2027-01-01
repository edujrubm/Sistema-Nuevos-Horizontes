import { validarCabeceraLegal } from "../validation/validar-cabecera";
import { CorreccionConfirmada } from "@/modules/area-forms/components/CorreccionConfirmada";
import { RecordEditorShell } from "@/modules/area-forms/components/RecordEditorShell";
import { ApiError } from "@/shared/api/api-error";
import { useState } from "react";
import { useParams } from "react-router-dom";

import { FormErrorSummary } from "@/shared/components/forms";
import { useEmployeeId, useCan } from "@/modules/auth/AuthContext";
import { useCapacidades } from "@/app/capacidades";
import { useBeneficiaria } from "@/shared/context/area-record-context";
import { Cargando, ErrorVista, fecha } from "@/shared/components/feedback";
import { MarcoFicha } from "@/modules/area-forms/components";
import { legal, legalSections, referencia } from "../config/legal-form";
import { useLegalEditor } from "../hooks/useLegalEditor";

const requiredLegalFields = new Set(["diagnosticoJuridico", "objetivoLegal", "planTratamiento"]);

export function LegalEditorPage({
  reference = false,
}: {
  reference?: boolean;
}) {
  const { beneficiariaId = "", fichaId = "" } = useParams();
  const editor = useLegalEditor(beneficiariaId, fichaId, reference);
  const employeeId = useEmployeeId();
  const professional = editor.record
    ? editor.professional
    : employeeId ?? editor.professional;
  const person = useBeneficiaria();
  const capabilities = useCapacidades();
  const gestionarFichaEspecifica = useCan("gestionar", "fichas_legales");
  const gestionarFichaArea = useCan("gestionar", "fichas_area", "Legal");
  const puedeGestionarFicha = gestionarFichaEspecifica || gestionarFichaArea;
  const [page, setPage] = useState(0);
  const [stepChecked, setStepChecked] = useState(false);
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});
  const canCreate = reference
    ? capabilities.crearReferencia
    : capabilities.crearFicha || puedeGestionarFicha;
  const canEdit = editor.draft
    ? reference
      ? capabilities.crearReferencia
      : editor.record
        ? capabilities.editarFicha || puedeGestionarFicha
        : canCreate
    : editor.confirmed && editor.correction &&
      (reference ? capabilities.corregirReferencia : puedeGestionarFicha);
  const canConfirm = reference
    ? capabilities.crearReferencia
    : capabilities.confirmarFicha || puedeGestionarFicha;
  const editable =
    canEdit && !editor.busy && !editor.conflict && !editor.uncertain;
  function validateStep(nextPage: number) {
    setStepChecked(false);
    setStepErrors({});
    if (editable && nextPage > page) {
      const issues: Record<string, string> = {};
      if (!editor.record) try {
        validarCabeceraLegal(editor.attention, professional);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        for (const issue of error.body.errores) issues[issue.campo] = issue.mensaje;
      }
      for (const field of legalSections[page].campos) {
        if (requiredLegalFields.has(field) && !String(editor.detail[field] ?? "").trim())
          issues[`detalle.${field}`] = "Completa este campo para continuar.";
      }
      if (Object.keys(issues).length) {
        setStepErrors(issues);
        return;
      }
      setStepChecked(true);
    }
    setPage(nextPage);
  }

  const labels = reference ? referencia : legal;
  const fields = reference ? Object.keys(labels) : legalSections[page].campos;
  const erroresRecibidos =
    editor.error instanceof ApiError ? editor.error.body.errores : [];
  const mensajesPorCampo = new Map<string, string[]>();
  for (const error of erroresRecibidos) {
    mensajesPorCampo.set(error.campo, [
      ...(mensajesPorCampo.get(error.campo) ?? []),
      error.mensaje,
    ]);
  }
  const detallesError = [...mensajesPorCampo].map(([campo, mensajes]) => ({
    campo,
    mensaje: mensajes.join(" "),
  }));
  const nombresCampos: Record<string, string> = {
    fechaAtencion: "Fecha de atención",
    profesionalId: "Identificador del profesional",
    motivo: "Motivo de la corrección",
    ...Object.fromEntries(
      Object.entries(labels).map(([campo, nombre]) => [
        `detalle.${campo}`,
        nombre,
      ]),
    ),
  };
  const idCampo = (campo: string) => `legal-${campo.replaceAll(".", "-")}`;
  const errorCampo = (campo: string) =>
    stepErrors[campo] || detallesError
      .filter((error) => error.campo === campo)
      .map((error) => error.mensaje)
      .join(" ");
  const accesibilidadCampo = (campo: string) => ({
    id: idCampo(campo),
    "aria-label": nombresCampos[campo],
    "aria-invalid": Boolean(errorCampo(campo)) || undefined,
    "aria-describedby": errorCampo(campo)
      ? `${idCampo(campo)}-error`
      : undefined,
  });
  const mensajeCampo = (campo: string) =>
    errorCampo(campo) ? (
      <span id={`${idCampo(campo)}-error`} className="field-error">
        {errorCampo(campo)}
      </span>
    ) : null;
  function mostrarCampo(fieldId: string) {
    if (!reference) {
      const seccion = legalSections.findIndex((section) =>
        section.campos.some((campo) => idCampo(`detalle.${campo}`) === fieldId),
      );
      if (seccion >= 0) setPage(seccion);
    }
    // Espera al montaje de la sección elegida antes de enfocar el campo.
    requestAnimationFrame(() => document.getElementById(fieldId)?.focus());
  }
  const short = new Set([
    "demandadoNombreDeclarado",
    "relacionPartes",
    "numeroJuicio",
    "tipoJuicio",
    "estadoProceso",
    "juzgado",
    "juezOficial",
    "destino",
    "origen",
    "medioEntrega",
  ]);
  const completeReference =
    !reference ||
    Boolean(
      String(editor.detail.destino ?? "").trim() &&
      String(editor.detail.motivoReferencia ?? "").trim(),
    );
  const correctionIncomplete =
    editor.correction && (editor.reason.trim().length < 3 || !completeReference);
  if (editor.cargando) return <Cargando />;
  if (editor.error && !editor.record && fichaId)
    return <ErrorVista error={editor.error} reintentar={editor.reload} />;
  const content = (
    <>
      <form
        id="legal-record-form"
        className={reference ? "card" : "ficha-form"}
        onSubmit={(event) => {
          event.preventDefault();
          if (editable && !correctionIncomplete) {
            void editor.submit();
          }
        }}
      >
        <fieldset disabled={!editable}>
          <legend>
            {reference ? "Datos de la referencia" : legalSections[page].titulo}
          </legend>
          {!reference && (
            <p className="count">
              Página {page + 1} de {legalSections.length}
            </p>
          )}
          {editor.record ? (
            <div className="grid card registro">
              <label>
                <span>Fecha de atención <span className="required-marker">*</span></span>
                <span className="readonly">
                  {reference ? fecha(editor.record.fechaAtencion) : new Intl.DateTimeFormat("es-GT", { dateStyle: "short", timeZone: "America/Guatemala" }).format(new Date(editor.record.fechaAtencion))}
                </span>
              </label>
              <label>
                Profesional responsable
                <span className="readonly">{editor.record.profesionalId}</span>
              </label>
            </div>
          ) : (
            <div className="grid">
              <label>
                <span>Fecha de atención <span className="required-marker">*</span></span>
                <input
                  required
                  type={reference ? "datetime-local" : "date"}
                  {...accesibilidadCampo("fechaAtencion")}
                  value={reference ? editor.attention : editor.attention.slice(0, 10)}
                  onChange={(e) => reference ? editor.setAttention(e.target.value) : editor.setAttention(e.target.value ? e.target.value + "T00:00" : "")}
                />
                {mensajeCampo("fechaAtencion")}
              </label>
              <label>
                <span>Identificador del profesional <span className="required-marker">*</span></span>
                <input
                  required
                  pattern="[0-9]+"
                  readOnly={Boolean(employeeId)}
                  {...accesibilidadCampo("profesionalId")}
                  value={professional}
                  onChange={(e) => editor.setProfessional(e.target.value)}
                />
                {mensajeCampo("profesionalId")}
              </label>
            </div>
          )}
          <div className={reference ? "grid" : "grid card"}>
            {!reference && (
              <h3 className="full">{legalSections[page].tarjeta}</h3>
            )}
            {page === 0 && (
              <label>
                {reference ? "Nombre de la referida" : "Actora"}
                <span className="readonly">
                  {person?.nombre ?? "Consultar expediente"}
                </span>
              </label>
            )}
            {reference && (
              <label>
                DPI/CUI
                <span className="readonly">
                  {person?.cuiEnmascarado ?? "Sin registrar"}
                </span>
              </label>
            )}
            {reference && (
              <label>
                Edad a la fecha de atención
                <span className="readonly">
                  {editor.record?.identidadAlAtender?.edad_a_la_atencion ??
                    "Sin registrar"}
                </span>
              </label>
            )}
            {!reference && page === 3 && (
            <p>Para confirmar, completa el resultado de diligenciamiento o los acuerdos y próximos pasos.</p>
          )}
          {fields.map((field) => (
              <label
                key={field}
                className={short.has(field) ? undefined : "full"}
              >
                <span>{labels[field]}{!reference && requiredLegalFields.has(field) && <span className="required-marker"> *</span>}</span>
                {editable ? (
                  field.endsWith("Fecha") ? (
                    <input
                      type="date"
                      {...accesibilidadCampo(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(e) => editor.change(field, e.target.value)}
                    />
                  ) : short.has(field) ? (
                    <input
                      maxLength={20000}
                      {...accesibilidadCampo(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(e) => editor.change(field, e.target.value)}
                    />
                  ) : (
                    <textarea
                      maxLength={20000}
                      rows={field === "diligenciamiento" ? 6 : 3}
                      {...accesibilidadCampo(`detalle.${field}`)}
                      value={String(editor.detail[field] ?? "")}
                      onChange={(e) => editor.change(field, e.target.value)}
                    />
                  )
                ) : (
                  <span className="readonly">
                    {String(editor.detail[field] ?? "Sin registrar")}
                  </span>
                )}
                {mensajeCampo(`detalle.${field}`)}
              </label>
            ))}
          </div>
          {editor.correction && (
            <label>
              Motivo de la corrección
              <input
                required
                maxLength={2000}
                {...accesibilidadCampo("motivo")}
                value={editor.reason}
                onChange={(e) => editor.setReason(e.target.value)}
              />
              {mensajeCampo("motivo")}
            </label>
          )}
        </fieldset>
      </form>

      {reference && editor.correction && !completeReference && (
        <p role="status">Completa el destino y el motivo de la referencia.</p>
      )}
      {reference && (
        <p>
          La firma se incorpora al documento impreso conforme al procedimiento
          institucional.
        </p>
      )}
    </>
  );
  const blocked = editor.conflict || editor.uncertain;
  const editorView = (
    <RecordEditorShell
      editor={editor}
      title={reference ? "Hoja de referencia" : "Ficha Legal"}
      area="Área Legal"
      type={reference ? "REFERENCIA_LEGAL" : "LEGAL"}
      subject={person?.nombre}
      back={`/beneficiarias/${beneficiariaId}/${reference ? "referencias" : "legal"}`}
      editable={editable}
      canSave={canEdit}
      canConfirm={editor.draft && canConfirm && completeReference}
      correction={editor.correction}
      saveDisabled={correctionIncomplete}
    >
      <FormErrorSummary
        errors={detallesError.map((error) => ({
          fieldId: idCampo(error.campo),
          label: nombresCampos[error.campo] ?? "Datos del formulario",
          message: error.mensaje,
        }))}
        requestId={
          editor.error instanceof ApiError
            ? editor.error.body.idSolicitud
            : undefined
        }
        onFieldClick={mostrarCampo}
      />
      {!blocked && (
        <ErrorVista
          error={detallesError.length ? undefined : editor.error}
          reintentar={editor.record ? editor.reload : undefined}
        />
      )}
      {!reference && editor.record && editor.confirmed && !editor.correction && (
        <CorreccionConfirmada id={editor.record.id} actualizar={() => editor.setCorrection(true)} />
      )}
      {reference &&
        editor.confirmed &&
        capabilities.corregirReferencia &&
        !editor.correction && (
          <button onClick={() => editor.setCorrection(true)}>
            Iniciar corrección
          </button>
        )}
      {reference ? (
        content
      ) : (
        <MarcoFicha paginas={legalSections} pagina={page} cambiar={validateStep}>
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
          {content}
          <div className="actions">
            <button
              disabled={page === 0}
              onClick={() => validateStep(page - 1)}
            >
              Anterior
            </button>
            {page < legalSections.length - 1 && (
              <button onClick={() => validateStep(page + 1)}>
                Siguiente página
              </button>
            )}
          </div>
        </MarcoFicha>
      )}
    </RecordEditorShell>
  );
  return (
    <>
      {blocked && <ErrorVista error={editor.error} reintentar={editor.reload} />}
      {editorView}
    </>
  );
}
