import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import {
  confirmAdmission,
  getAdmission,
  saveAdmissionPage,
  type ChildDraft,
} from "../api/admission-api";
import { admissionPages, requiredSectionKeys } from "../config/admission-pages";
import { ApiError } from "@/shared/api/api-error";
import {
  getCatalog,
  getCountries,
  getDepartments,
  getMunicipalities,
} from "@/shared/api/catalogs-api";
import { PageHeader } from "@/shared/components/PageHeader";

type SectionValues = Record<string, Record<string, unknown>>;

function contentIsPresent(value: Record<string, unknown> | undefined) {
  return (
    !!value &&
    Object.values(value).some((item) => {
      if (typeof item === "string") return item.trim().length > 0;
      if (Array.isArray(item)) return item.length > 0;
      return item !== undefined && item !== null;
    })
  );
}

function fieldValueIsPresent(value: unknown) {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null;
}

export function AdmissionWizardPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const startAtFirstPage =
    (location.state as { startAtFirstPage?: boolean } | null)
      ?.startAtFirstPage === true;
  const queryClient = useQueryClient();
  const [activeIndex, setActiveIndex] = useState(0);
  const [values, setValues] = useState<SectionValues>({});
  const [savedValues, setSavedValues] = useState<SectionValues>({});
  const [children, setChildren] = useState<ChildDraft[]>([]);
  const [savedChildren, setSavedChildren] = useState<ChildDraft[]>([]);
  const [notice, setNotice] = useState<string>();
  const [showDiscardWarning, setShowDiscardWarning] = useState(false);
  const [incompleteSectionKeys, setIncompleteSectionKeys] = useState<string[]>(
    [],
  );
  const [maxReachedIndex, setMaxReachedIndex] = useState(0);
  const [revisitedPageKeys, setRevisitedPageKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [childNameErrors, setChildNameErrors] = useState<number[]>([]);
  const [childCuiErrors, setChildCuiErrors] = useState<number[]>([]);
  const [childBirthErrors, setChildBirthErrors] = useState<number[]>([]);
  const [childGenderErrors, setChildGenderErrors] = useState<number[]>([]);
  const [invalidDocumentFields, setInvalidDocumentFields] = useState<string[]>(
    [],
  );
  const [missingRequiredFields, setMissingRequiredFields] = useState<string[]>(
    [],
  );
  const initialized = useRef(false);

  const admissionQuery = useQuery({
    queryKey: ["admission", id],
    queryFn: ({ signal }) => getAdmission(id, signal),
    enabled: /^\d+$/.test(id),
  });
  const residenceCountryId = String(values.residencia?.paisResidenciaId ?? "");
  const residenceDepartmentId = String(
    values.residencia?.departamentoResidenciaId ?? "",
  );
  const countriesQuery = useQuery({
    queryKey: ["catalogs", "countries"],
    queryFn: ({ signal }) => getCountries(signal),
  });
  const departmentsQuery = useQuery({
    queryKey: ["catalogs", "departments", residenceCountryId],
    queryFn: ({ signal }) => getDepartments(residenceCountryId, signal),
    enabled: !!residenceCountryId,
  });
  const municipalitiesQuery = useQuery({
    queryKey: ["catalogs", "municipalities", residenceDepartmentId],
    queryFn: ({ signal }) => getMunicipalities(residenceDepartmentId, signal),
    enabled: !!residenceDepartmentId,
  });
  const civilStatusesQuery = useQuery({
    queryKey: ["catalogs", "estados-civiles"],
    queryFn: ({ signal }) => getCatalog("estados-civiles", signal),
  });
  const ethnicitiesQuery = useQuery({
    queryKey: ["catalogs", "etnias"],
    queryFn: ({ signal }) => getCatalog("etnias", signal),
  });
  const occupationsQuery = useQuery({
    queryKey: ["catalogs", "ocupaciones"],
    queryFn: ({ signal }) => getCatalog("ocupaciones", signal),
  });
  const studyLevelsQuery = useQuery({
    queryKey: ["catalogs", "niveles-estudio"],
    queryFn: ({ signal }) => getCatalog("niveles-estudio", signal),
  });

  useEffect(() => {
    if (!admissionQuery.data || initialized.current) return;
    initialized.current = true;
    const fetchedValues = Object.fromEntries(
      admissionQuery.data.data.secciones.map((section) => [
        section.seccion,
        section.contenido,
      ]),
    );
    setValues(fetchedValues);
    setSavedValues(fetchedValues);
    setChildren(admissionQuery.data.data.hijos ?? []);
    setSavedChildren(admissionQuery.data.data.hijos ?? []);
    const firstPendingPage = admissionPages.findIndex((item) =>
      item.sections.some((section) => {
        const storedSection = admissionQuery.data.data.secciones.find(
          (candidate) => candidate.seccion === section.key,
        );
        return !storedSection?.id;
      }),
    );
    const resumeIndex = startAtFirstPage
      ? 0
      : firstPendingPage === -1
        ? admissionPages.length - 1
        : firstPendingPage;
    setActiveIndex(resumeIndex);
    setMaxReachedIndex(resumeIndex);
    setRevisitedPageKeys(new Set());
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [admissionQuery.data, startAtFirstPage]);

  useEffect(() => {
    if (!initialized.current) return;
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [activeIndex]);

  const record = admissionQuery.data?.data;
  const page = admissionPages[activeIndex];
  const completedSections = useMemo(
    () =>
      new Set([
        ...Object.entries(values)
          .filter(([, value]) => contentIsPresent(value))
          .map(([key]) => key),
        ...(record?.secciones
          .filter((section) => section.id)
          .map((section) => section.seccion) ?? []),
      ]),
    [record?.secciones, values],
  );
  const savedSectionKeys = useMemo(
    () =>
      new Set(
        record?.secciones
          .filter((section) => section.id)
          .map((section) => section.seccion) ?? [],
      ),
    [record?.secciones],
  );
  const pageWasSaved = page.sections.every((section) =>
    savedSectionKeys.has(section.key),
  );
  const pageIsRevisited = revisitedPageKeys.has(page.key);
  const pageIsDirty =
    page.sections.some(
      (section) =>
        JSON.stringify(values[section.key] ?? {}) !==
        JSON.stringify(savedValues[section.key] ?? {}),
    ) ||
    (page.key === "familia" &&
      JSON.stringify(children) !== JSON.stringify(savedChildren));

  function pagePayload() {
    if (!record) throw new Error("La ficha no está disponible.");
    return {
      secciones: Object.fromEntries(
        page.sections.map((section) => [
          section.key,
          values[section.key] ?? {},
        ]),
      ),
      ...(page.key === "familia" && { hijos: children }),
      versionFicha: record.version,
      motivo: pageWasSaved
        ? `Actualización de página: ${page.title}`
        : `Guardado inicial de página: ${page.title}`,
    };
  }

  const saveMutation = useMutation({
    mutationFn: ({ advance }: { advance: boolean }) =>
      saveAdmissionPage(id, page.key, pagePayload()).then((response) => ({
        response,
        advance,
      })),
    onSuccess: async ({ response, advance }) => {
      const savedPageValues = Object.fromEntries(
        page.sections.map((section) => [
          section.key,
          values[section.key] ?? {},
        ]),
      );
      setSavedValues((current) => ({ ...current, ...savedPageValues }));
      if (page.key === "familia") {
        setChildren(response.data.hijos);
        setSavedChildren(response.data.hijos);
      }
      setNotice(
        advance
          ? "Página guardada. Puedes continuar."
          : "Página actualizada correctamente.",
      );
      setShowDiscardWarning(false);
      await queryClient.invalidateQueries({ queryKey: ["admission", id] });
      if (advance) {
        setActiveIndex((current) => {
          const next = Math.min(current + 1, admissionPages.length - 1);
          setMaxReachedIndex((reached) => Math.max(reached, next));
          return next;
        });
      }
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!record) throw new Error("La ficha no está disponible.");
      const vigente = await getAdmission(id);
      let version = vigente.data.version;
      if (!pageWasSaved || pageIsDirty) {
        const saved = await saveAdmissionPage(id, page.key, {
          ...pagePayload(),
          versionFicha: version,
        });
        version = saved.data.version;
      }
      return confirmAdmission(id, version);
    },
    onSuccess: async () => {
      setNotice("Ficha confirmada correctamente.");
      await queryClient.invalidateQueries({ queryKey: ["admission", id] });
    },
  });

  const mutationError = saveMutation.error ?? confirmMutation.error;
  const apiError =
    mutationError instanceof ApiError ? mutationError.body : undefined;

  function updateField(section: string, field: string, value: unknown) {
    const normalizedValue =
      (field === "alfabetismo" || field === "enfermedadPermanente") &&
      typeof value === "string" &&
      value !== ""
        ? value === "true"
        : value;
    setNotice(undefined);
    setShowDiscardWarning(false);
    setIncompleteSectionKeys((current) =>
      current.filter((key) => key !== section),
    );
    setInvalidDocumentFields((current) =>
      current.filter((key) => key !== `${section}.${field}`),
    );
    setMissingRequiredFields((current) =>
      current.filter((key) => key !== `${section}.${field}`),
    );
    setValues((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: normalizedValue,
        ...(section === "residencia" &&
          field === "paisResidenciaId" && {
            departamentoResidenciaId: "",
            municipioResidenciaId: "",
          }),
        ...(section === "residencia" &&
          field === "departamentoResidenciaId" && {
            municipioResidenciaId: "",
          }),
      },
    }));
  }

  function toggleFieldOption(
    section: string,
    field: string,
    option: string,
    exclusiveOptions: string[] = [],
  ) {
    const current = values[section]?.[field];
    const selected = Array.isArray(current)
      ? current.filter((item): item is string => typeof item === "string")
      : [];
    const optionIsExclusive = exclusiveOptions.includes(option);
    const next = selected.includes(option)
      ? selected.filter((item) => item !== option)
      : optionIsExclusive
        ? [option]
        : [
            ...selected.filter((item) => !exclusiveOptions.includes(item)),
            option,
          ];
    updateField(section, field, next);
  }

  function addChild() {
    setChildren((current) => [...current, { nombre: "" }]);
  }

  function removeChild(index: number) {
    setShowDiscardWarning(false);
    setChildren((current) =>
      current.filter((_, childIndex) => childIndex !== index),
    );
    setChildNameErrors((current) =>
      current.flatMap((item) =>
        item === index ? [] : [item > index ? item - 1 : item],
      ),
    );
    setChildCuiErrors((current) =>
      current.flatMap((item) =>
        item === index ? [] : [item > index ? item - 1 : item],
      ),
    );
    setChildBirthErrors((current) =>
      current.flatMap((item) =>
        item === index ? [] : [item > index ? item - 1 : item],
      ),
    );
    setChildGenderErrors((current) =>
      current.flatMap((item) =>
        item === index ? [] : [item > index ? item - 1 : item],
      ),
    );
  }

  function updateChild(
    index: number,
    field: keyof ChildDraft,
    value: string | boolean | undefined,
  ) {
    setShowDiscardWarning(false);
    if (field === "nombre")
      setChildNameErrors((current) => current.filter((item) => item !== index));
    if (field === "cui")
      setChildCuiErrors((current) => current.filter((item) => item !== index));
    if (field === "fechaNacimiento")
      setChildBirthErrors((current) =>
        current.filter((item) => item !== index),
      );
    if (field === "genero")
      setChildGenderErrors((current) =>
        current.filter((item) => item !== index),
      );
    setChildren((current) =>
      current.map((child, childIndex) =>
        childIndex === index ? { ...child, [field]: value } : child,
      ),
    );
  }

  if (!/^\d+$/.test(id)) {
    return (
      <div className="alert error" role="alert">
        El identificador de ficha no es válido.
      </div>
    );
  }

  if (admissionQuery.isLoading) {
    return (
      <p className="status-message" role="status">
        Recuperando borrador…
      </p>
    );
  }

  if (admissionQuery.isError || !record) {
    return (
      <div className="alert error" role="alert">
        <strong>No fue posible recuperar la ficha.</strong>
        <Link to="/beneficiarias">Volver a Beneficiarias</Link>
      </div>
    );
  }

  const isConfirmed = record.estado === "CONFIRMADA";
  const missingSections = requiredSectionKeys.filter(
    (key) => !completedSections.has(key),
  );
  const currentSectionKeys = new Set(
    page.sections.map((section) => section.key),
  );
  const missingOutsideCurrentPage = missingSections.filter(
    (key) => !currentSectionKeys.has(key),
  );

  function fieldIsVisible(
    sectionKey: string,
    field: (typeof page.sections)[number]["fields"][number],
  ) {
    if (!field.showWhen) return true;
    const controllingValue = values[sectionKey]?.[field.showWhen.field];
    if (field.showWhen.includes)
      return (
        Array.isArray(controllingValue) &&
        controllingValue.includes(field.showWhen.includes)
      );
    if (field.showWhen.isCatalogOther) {
      const controllingField = page.sections
        .find((section) => section.key === sectionKey)
        ?.fields.find((item) => item.name === field.showWhen?.field);
      const option = optionsForField(controllingField).find(
        (item) => item.value === String(controllingValue ?? ""),
      );
      return option?.esOtro === true || /otr[oa]/i.test(option?.label ?? "");
    }
    return String(controllingValue ?? "") === field.showWhen.equals;
  }

  function optionsForField(
    field?: (typeof page.sections)[number]["fields"][number],
  ) {
    if (!field?.catalog) return field?.options ?? [];
    const data =
      field.catalog === "countries"
        ? countriesQuery.data?.data
        : field.catalog === "departments"
          ? departmentsQuery.data?.data
          : field.catalog === "municipalities"
            ? municipalitiesQuery.data?.data
            : field.catalog === "estados-civiles"
              ? civilStatusesQuery.data?.data
              : field.catalog === "etnias"
                ? ethnicitiesQuery.data?.data
                : field.catalog === "ocupaciones"
                  ? occupationsQuery.data?.data
                  : studyLevelsQuery.data?.data;
    return (data ?? []).map((option) => ({
      value: option.id,
      label: option.nombre ?? `Opción ${option.id}`,
      esOtro: option.esOtro,
    }));
  }

  function validateCurrentPage(requireReporting = false) {
    // Los campos de reportería pueden completarse después mientras sea borrador.
    const missingFields = !requireReporting
      ? []
      : page.sections.flatMap((section) =>
          section.fields.flatMap((field) => {
            if (!field.required || !fieldIsVisible(section.key, field))
              return [];
            return fieldValueIsPresent(values[section.key]?.[field.name])
              ? []
              : [`${section.key}.${field.name}`];
          }),
        );
    const incomplete = page.sections
      .filter((section) => !contentIsPresent(values[section.key]))
      .map((section) => section.key);
    const invalidChildren =
      page.key === "familia"
        ? children.flatMap((child, index) => {
            const length = child.nombre?.trim().length ?? 0;
            return length >= 2 && length <= 60 ? [] : [index];
          })
        : [];
    const invalidChildCuis =
      page.key === "familia"
        ? children.flatMap((child, index) => {
            const length = child.cui?.trim().length ?? 0;
            return length === 0 || (length >= 4 && length <= 20) ? [] : [index];
          })
        : [];
    const invalidChildBirths =
      page.key === "familia"
        ? children.flatMap((child, index) =>
            child.fechaNacimiento ? [] : [index],
          )
        : [];
    const invalidChildGenders =
      page.key === "familia"
        ? children.flatMap((child, index) => (child.genero ? [] : [index]))
        : [];
    const invalidDocuments = page.sections.flatMap((section) =>
      section.fields.flatMap((field) => {
        const rawValue = String(values[section.key]?.[field.name] ?? "");
        const digits = rawValue.replace(/\D/g, "");
        if (field.name === "cuiAcompanante" && rawValue && digits.length !== 13)
          return [`${section.key}.${field.name}`];
        if (
          section.key === "agresores" &&
          field.name === "cuiPasaporte" &&
          values.agresores?.tipoDocumento === "DPI_CUI" &&
          digits.length !== 13
        ) {
          return [`${section.key}.${field.name}`];
        }
        return [];
      }),
    );
    setIncompleteSectionKeys(incomplete);
    setChildNameErrors(invalidChildren);
    setChildCuiErrors(invalidChildCuis);
    setChildBirthErrors(invalidChildBirths);
    setChildGenderErrors(invalidChildGenders);
    setInvalidDocumentFields(invalidDocuments);
    setMissingRequiredFields(missingFields);
    if (
      incomplete.length === 0 &&
      missingFields.length === 0 &&
      invalidChildren.length === 0 &&
      invalidChildCuis.length === 0 &&
      invalidChildBirths.length === 0 &&
      invalidChildGenders.length === 0 &&
      invalidDocuments.length === 0
    )
      return true;
    setNotice(undefined);
    setShowDiscardWarning(false);
    requestAnimationFrame(() => {
      const targetId =
        missingFields.length > 0
          ? missingFields[0].replace(".", "-")
          : incomplete.length > 0
            ? `${incomplete[0]}-title`
            : invalidChildren.length > 0
              ? `child-name-${invalidChildren[0]}`
              : invalidChildCuis.length > 0
                ? `child-cui-${invalidChildCuis[0]}`
                : invalidChildBirths.length > 0
                  ? `child-birth-${invalidChildBirths[0]}`
                  : invalidChildGenders.length > 0
                    ? `child-gender-${invalidChildGenders[0]}`
                    : invalidDocuments[0]?.replace(".", "-");
      document.getElementById(targetId)?.focus();
    });
    return false;
  }

  function goForward() {
    if (!validateCurrentPage()) return;
    if (!pageIsRevisited) {
      if (!pageWasSaved || pageIsDirty) {
        saveMutation.mutate({ advance: true });
        return;
      }
      setActiveIndex((current) => {
        const next = Math.min(current + 1, admissionPages.length - 1);
        setMaxReachedIndex((reached) => Math.max(reached, next));
        return next;
      });
      return;
    }
    if (!pageWasSaved) {
      saveMutation.mutate({ advance: true });
      return;
    }
    if (pageIsDirty) {
      setShowDiscardWarning(true);
      return;
    }
    setActiveIndex((current) =>
      Math.min(current + 1, admissionPages.length - 1),
    );
  }

  function navigateToPage(index: number) {
    if (index === activeIndex) return;
    const target = admissionPages[index];
    const targetWasReached = index <= maxReachedIndex;
    const targetWasSaved = target.sections.every((section) =>
      savedSectionKeys.has(section.key),
    );
    if (targetWasReached && targetWasSaved) {
      setRevisitedPageKeys((current) => new Set(current).add(target.key));
    }
    setActiveIndex(index);
    setNotice(undefined);
    setIncompleteSectionKeys([]);
    setShowDiscardWarning(false);
  }

  function updateCurrentPage() {
    if (validateCurrentPage()) saveMutation.mutate({ advance: false });
  }

  function confirmCurrentAdmission() {
    if (validateCurrentPage(true)) confirmMutation.mutate();
  }

  function discardChangesAndContinue() {
    setValues((current) => ({
      ...current,
      ...Object.fromEntries(
        page.sections.map((section) => [
          section.key,
          savedValues[section.key] ?? {},
        ]),
      ),
    }));
    if (page.key === "familia") setChildren(savedChildren);
    setShowDiscardWarning(false);
    navigateToPage(Math.min(activeIndex + 1, admissionPages.length - 1));
  }

  return (
    <section>
      <PageHeader
        title="Ficha inicial"
        description={`Borrador ${record.correlativo ?? `#${record.id}`} · versión ${record.version}`}
        action={
          <span className={`status ${isConfirmed ? "active" : "draft"}`}>
            {isConfirmed ? "Confirmada" : "Borrador"}
          </span>
        }
      />

      <div className="wizard-layout">
        <nav className="wizard-nav" aria-label="Páginas de la ficha inicial">
          {admissionPages.map((item, index) => {
            const complete = item.sections.every((section) =>
              completedSections.has(section.key),
            );
            return (
              <button
                key={item.key}
                type="button"
                className={`wizard-step${index === activeIndex ? " current" : ""}`}
                disabled={index > maxReachedIndex}
                onClick={() => navigateToPage(index)}
              >
                <span>{index + 1}</span>
                <span>
                  {item.shortTitle}
                  <small>{complete ? "Guardada" : "Pendiente"}</small>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="wizard-content">
          <div className="step-indicator">
            <strong>
              Paso {activeIndex + 1} de {admissionPages.length}
            </strong>
            <span>{page.title}</span>
          </div>

          {apiError && (
            <div className="alert error" role="alert">
              <strong>{apiError.mensaje}</strong>
              {apiError.errores.map((item) => (
                <span key={`${item.campo}-${item.mensaje}`}>
                  {item.mensaje}
                </span>
              ))}
              <small>Solicitud: {apiError.idSolicitud}</small>
            </div>
          )}
          {notice && (
            <div className="alert success" role="status">
              {notice}
            </div>
          )}
          {incompleteSectionKeys.length > 0 && (
            <div className="alert error" role="alert">
              <strong>Completa la página antes de continuar.</strong>
              <span>
                Revisa las secciones y los registros familiares señalados.
              </span>
            </div>
          )}
          {showDiscardWarning && (
            <div className="alert warning unsaved-warning" role="alert">
              <strong>
                Los cambios de esta página todavía no están actualizados.
              </strong>
              <span>
                Si continúas, se descartarán y se conservará la última versión
                guardada.
              </span>
              <div className="warning-actions">
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setShowDiscardWarning(false)}
                >
                  Volver y actualizar
                </button>
                <button
                  className="button text"
                  type="button"
                  onClick={discardChangesAndContinue}
                >
                  Continuar sin guardar
                </button>
              </div>
            </div>
          )}

          {page.sections.map((section) => (
            <fieldset
              className="panel form-panel section-panel"
              key={section.key}
              disabled={isConfirmed}
              aria-labelledby={`${section.key}-title`}
            >
              <div
                className="section-panel-title"
                id={`${section.key}-title`}
                role="heading"
                aria-level={2}
                tabIndex={-1}
              >
                {section.title}
              </div>
              {incompleteSectionKeys.includes(section.key) && (
                <p className="field-error">
                  Ingresa al menos un dato en esta sección.
                </p>
              )}
              {section.description && (
                <p className="section-description">{section.description}</p>
              )}
              {section.key === "identificacion" &&
                !String(values.identificacion?.cui ?? "").trim() &&
                !String(
                  values.identificacion?.documentoAlternativo ?? "",
                ).trim() && (
                  <p role="status">
                    No se ha registrado DPI ni otro documento de identificación.
                    Puedes continuar y actualizarlo después.
                  </p>
                )}
              <div className="form-grid">
                {section.fields.map((field) => {
                  const visible = fieldIsVisible(section.key, field);
                  return (
                    <div
                      className={`field${field.type === "textarea" || field.fullWidth ? " full" : ""}${visible ? "" : field.collapseWhenHidden ? " conditional-collapsed" : " conditional-hidden"}`}
                      key={field.name}
                      aria-hidden={!visible}
                    >
                      <label htmlFor={`${section.key}-${field.name}`}>
                        {field.label}
                        {field.required && visible ? (
                          <span className="required-marker" aria-hidden="true">
                            {" "}
                            *
                          </span>
                        ) : null}
                        {field.required && visible ? (
                          <span className="sr-only"> (obligatorio)</span>
                        ) : null}
                      </label>
                      {field.type === "textarea" ? (
                        <textarea
                          id={`${section.key}-${field.name}`}
                          value={String(
                            values[section.key]?.[field.name] ?? "",
                          )}
                          onChange={(event) =>
                            updateField(
                              section.key,
                              field.name,
                              event.target.value,
                            )
                          }
                          rows={4}
                          required={field.required && visible}
                          aria-invalid={
                            missingRequiredFields.includes(
                              `${section.key}.${field.name}`,
                            ) || undefined
                          }
                        />
                      ) : field.type === "select" ? (
                        <select
                          id={`${section.key}-${field.name}`}
                          value={String(
                            values[section.key]?.[field.name] ?? "",
                          )}
                          onChange={(event) =>
                            updateField(
                              section.key,
                              field.name,
                              event.target.value,
                            )
                          }
                          required={field.required && visible}
                          aria-invalid={
                            missingRequiredFields.includes(
                              `${section.key}.${field.name}`,
                            ) || undefined
                          }
                        >
                          <option value="">Seleccionar</option>
                          {optionsForField(field).map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : field.type === "checkboxGroup" ? (
                        <div
                          className="checkbox-group"
                          id={`${section.key}-${field.name}`}
                          role="group"
                          aria-required={field.required && visible}
                          aria-invalid={
                            missingRequiredFields.includes(
                              `${section.key}.${field.name}`,
                            ) || undefined
                          }
                        >
                          {field.options?.map((option) => {
                            const selected = values[section.key]?.[field.name];
                            return (
                              <label
                                className="checkbox-choice"
                                key={option.value}
                              >
                                <input
                                  type="checkbox"
                                  checked={
                                    Array.isArray(selected) &&
                                    selected.includes(option.value)
                                  }
                                  onChange={() =>
                                    toggleFieldOption(
                                      section.key,
                                      field.name,
                                      option.value,
                                      field.exclusiveOptions,
                                    )
                                  }
                                />
                                <span>{option.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          id={`${section.key}-${field.name}`}
                          type={field.type ?? "text"}
                          inputMode={
                            field.inputMode ??
                            (section.key === "agresores" &&
                            field.name === "cuiPasaporte" &&
                            values.agresores?.tipoDocumento === "DPI_CUI"
                              ? "numeric"
                              : undefined)
                          }
                          maxLength={
                            section.key === "agresores" &&
                            field.name === "cuiPasaporte" &&
                            values.agresores?.tipoDocumento === "DPI_CUI"
                              ? 13
                              : field.maxLength
                          }
                          value={String(
                            values[section.key]?.[field.name] ?? "",
                          )}
                          onChange={(event) => {
                            const numeric =
                              field.inputMode === "numeric" ||
                              (section.key === "agresores" &&
                                field.name === "cuiPasaporte" &&
                                values.agresores?.tipoDocumento === "DPI_CUI");
                            updateField(
                              section.key,
                              field.name,
                              numeric
                                ? event.target.value.replace(/\D/g, "")
                                : event.target.value,
                            );
                          }}
                          aria-invalid={
                            invalidDocumentFields.includes(
                              `${section.key}.${field.name}`,
                            ) ||
                            missingRequiredFields.includes(
                              `${section.key}.${field.name}`,
                            )
                          }
                          required={field.required && visible}
                        />
                      )}
                      {field.hint && <small>{field.hint}</small>}
                      {missingRequiredFields.includes(
                        `${section.key}.${field.name}`,
                      ) && (
                        <small className="field-error">
                          Este campo es obligatorio para la reportería.
                        </small>
                      )}
                      {invalidDocumentFields.includes(
                        `${section.key}.${field.name}`,
                      ) && (
                        <small className="field-error">
                          El DPI/CUI debe contener exactamente 13 dígitos.
                        </small>
                      )}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          ))}

          {page.key === "familia" && (
            <fieldset
              className="panel form-panel section-panel"
              disabled={isConfirmed}
              aria-labelledby="children-section-title"
            >
              <div
                className="section-panel-title"
                id="children-section-title"
                role="heading"
                aria-level={2}
              >
                Hijas e hijos
              </div>
              {children.map((child, index) => (
                <div className="child-row" key={index}>
                  <div className="field">
                    <label htmlFor={`child-name-${index}`}>
                      Nombre{" "}
                      <span className="required-marker" aria-hidden="true">
                        *
                      </span>
                      <span className="sr-only"> (obligatorio)</span>
                    </label>
                    <input
                      id={`child-name-${index}`}
                      value={child.nombre ?? ""}
                      aria-invalid={childNameErrors.includes(index)}
                      onChange={(event) =>
                        updateChild(index, "nombre", event.target.value)
                      }
                    />
                    {childNameErrors.includes(index) && (
                      <small className="field-error">
                        El nombre debe tener entre 2 y 60 caracteres.
                      </small>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor={`child-cui-${index}`}>DPI/CUI</label>
                    <input
                      id={`child-cui-${index}`}
                      value={child.cui ?? ""}
                      aria-invalid={childCuiErrors.includes(index)}
                      onChange={(event) =>
                        updateChild(index, "cui", event.target.value)
                      }
                    />
                    {childCuiErrors.includes(index) && (
                      <small className="field-error">
                        El DPI/CUI debe tener entre 4 y 20 caracteres.
                      </small>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor={`child-birth-${index}`}>
                      Fecha de nacimiento{" "}
                      <span className="required-marker" aria-hidden="true">
                        *
                      </span>
                      <span className="sr-only"> (obligatorio)</span>
                    </label>
                    <input
                      id={`child-birth-${index}`}
                      type="date"
                      required
                      value={child.fechaNacimiento ?? ""}
                      aria-invalid={childBirthErrors.includes(index)}
                      onChange={(event) =>
                        updateChild(
                          index,
                          "fechaNacimiento",
                          event.target.value,
                        )
                      }
                    />
                    {childBirthErrors.includes(index) && (
                      <small className="field-error">
                        La fecha de nacimiento es obligatoria.
                      </small>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor={`child-gender-${index}`}>
                      Sexo{" "}
                      <span className="required-marker" aria-hidden="true">
                        *
                      </span>
                      <span className="sr-only"> (obligatorio)</span>
                    </label>
                    <select
                      id={`child-gender-${index}`}
                      value={child.genero ?? ""}
                      required
                      aria-invalid={childGenderErrors.includes(index)}
                      onChange={(event) =>
                        updateChild(index, "genero", event.target.value)
                      }
                    >
                      <option value="">Seleccionar</option>
                      <option value="F">Femenino</option>
                      <option value="M">Masculino</option>
                      <option value="O">Otro</option>
                    </select>
                    {childGenderErrors.includes(index) && (
                      <small className="field-error">
                        Selecciona el sexo para la reportería.
                      </small>
                    )}
                  </div>
                  <div className="field">
                    <label htmlFor={`child-recognized-${index}`}>
                      Reconocimiento
                    </label>
                    <select
                      id={`child-recognized-${index}`}
                      value={
                        child.reconocido == null ? "" : String(child.reconocido)
                      }
                      onChange={(event) =>
                        updateChild(
                          index,
                          "reconocido",
                          event.target.value === ""
                            ? undefined
                            : event.target.value === "true",
                        )
                      }
                    >
                      <option value="">Seleccionar</option>
                      <option value="true">Reconocida/o</option>
                      <option value="false">No reconocida/o</option>
                    </select>
                  </div>
                  <button
                    className="button text"
                    type="button"
                    onClick={() => removeChild(index)}
                  >
                    Quitar
                  </button>
                </div>
              ))}
              <button
                className="button secondary"
                type="button"
                onClick={addChild}
              >
                Agregar hija o hijo
              </button>
            </fieldset>
          )}

          {!isConfirmed && (
            <div className="form-actions wizard-actions">
              <button
                className="button secondary"
                type="button"
                disabled={activeIndex === 0}
                onClick={() => navigateToPage(activeIndex - 1)}
              >
                Anterior
              </button>
              {pageIsRevisited && pageWasSaved && (
                <button
                  className="button primary"
                  type="button"
                  disabled={saveMutation.isPending || !pageIsDirty}
                  onClick={updateCurrentPage}
                >
                  {saveMutation.isPending ? "Actualizando…" : "Actualizar"}
                </button>
              )}
              {activeIndex < admissionPages.length - 1 ? (
                <button
                  className="button primary"
                  type="button"
                  disabled={saveMutation.isPending}
                  onClick={goForward}
                >
                  {saveMutation.isPending ? "Guardando…" : "Siguiente"}
                </button>
              ) : (
                <button
                  className="button primary"
                  type="button"
                  disabled={
                    confirmMutation.isPending ||
                    missingOutsideCurrentPage.length > 0
                  }
                  onClick={confirmCurrentAdmission}
                >
                  {confirmMutation.isPending
                    ? "Guardando y confirmando…"
                    : "Confirmar ficha"}
                </button>
              )}
            </div>
          )}

          {!isConfirmed &&
            activeIndex === admissionPages.length - 1 &&
            missingSections.length > 0 && (
              <p className="completion-note">
                Faltan {missingSections.length} secciones por guardar antes de
                confirmar.
              </p>
            )}
        </div>
      </div>
    </section>
  );
}
