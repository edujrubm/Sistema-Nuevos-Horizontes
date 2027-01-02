import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import {
  confirmAdmission,
  getAdmission,
  saveAdmissionPage,
  type ChildDraft,
} from "../api/admission-api";
import { AdmissionMultiSelect } from "../components/AdmissionMultiSelect";
import { AdmissionSelect } from "../components/AdmissionSelect";
import {
  admissionPages,
  NO_EXTERNAL_REFERENCE,
  requiredSectionKeys,
} from "../config/admission-pages";
import { useCan } from "@/modules/auth/AuthContext";
import { ApiError } from "@/shared/api/api-error";
import {
  getCatalog,
  getCountries,
  getDepartments,
  getMunicipalities,
} from "@/shared/api/catalogs-api";
import type { CatalogOption } from "@/shared/api/catalogs-api";
import { PageHeader } from "@/shared/components/PageHeader";

type SectionValues = Record<string, Record<string, unknown>>;
const companionFields = ["personaAcompanante", "parentescoAcompanante", "cuiAcompanante", "otroParentescoAcompanante"] as const;
const optionalContacts: Record<string, { toggle: string; fields: readonly string[] }> = {
  identificacion: { toggle: "tieneAcompanante", fields: companionFields },
  residencia: {
    toggle: "tienePersonaEnlace",
    fields: ["personaEnlace", "relacionPersonaEnlace", "otraRelacionPersonaEnlace", "telefonoPersonaEnlace", "celularPersonaEnlace"],
  },
};
const demographicIdByField = {
  estadoCivilDeclarado: "estadoCivilId",
  etniaDeclarada: "etniaId",
  ocupacionDeclarada: "ocupacionId",
  nivelEscolaridadDeclarado: "nivelEstudioId",
} as const;
type DemographicIdField =
  (typeof demographicIdByField)[keyof typeof demographicIdByField];

function demographicIdFieldFor(field: string): DemographicIdField | undefined {
  if (!Object.prototype.hasOwnProperty.call(demographicIdByField, field))
    return undefined;
  return demographicIdByField[field as keyof typeof demographicIdByField];
}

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

function selectedOption(value: unknown) {
  return Array.isArray(value) && typeof value[0] === "string" ? value[0] : "";
}

function sectionPayload(
  section: string,
  value: Record<string, unknown> = {},
  previous: Record<string, unknown> = {},
) {
  const payload = { ...value };
  // Omitir campos antiguos o derivados permite que la API preserve su historial.
  const nonEditableFields: Record<string, string[]> = {
    identificacion: ["lugarNacimiento"],
    salud: ["tiempoGestacionSemanas"],
    residencia: ["coloniaBarrio", "asentamientoZona"],
    observaciones: ["entrevistador"],
  };
  for (const field of nonEditableFields[section] ?? []) delete payload[field];
  if (section === "referencias") {
    delete payload.origen;
    if (!Array.isArray(payload.origenes) || !payload.origenes.includes("Otro"))
      delete payload.otroOrigen;
  }
  if (section === "apoyo-recibido" && Array.isArray(payload.externas)) {
    if (payload.externas.includes(NO_EXTERNAL_REFERENCE)) payload.externas = [];
    if (!(payload.externas as unknown[]).includes("Otra")) delete payload.otraExterna;
  }
  if (section === "motivo-consulta" && selectedOption(payload.seleccion) !== "Otro")
    delete payload.otroMotivo;
  if (
    (section === "tipos-violencia" || section === "objetos-agresion") &&
    (!Array.isArray(payload.seleccion) || !payload.seleccion.includes("Otra"))
  ) delete payload.otra;
  if (section === "agresores" && payload.tipoDocumento === "SIN_DOCUMENTO") {
    delete payload.cuiPasaporte;
    delete payload.otroTipoDocumento;
  }
  if (section === "agresores" && payload.relacionParentesco !== "Otra relación")
    delete payload.otraRelacionParentesco;
  const contact = optionalContacts[section];
  if (contact) {
    for (const field of contact.fields) {
      if (payload[contact.toggle] !== true || !fieldValueIsPresent(payload[field])) delete payload[field];
    }
    if (payload[contact.toggle] !== false) delete payload[contact.toggle];
  }
  if (section === "identificacion") {
    if (payload.parentescoAcompanante !== "Otro") delete payload.otroParentescoAcompanante;
  }
  if (section === "residencia" && payload.relacionPersonaEnlace !== "Otro")
    delete payload.otraRelacionPersonaEnlace;
  if (section === "salud" && selectedOption(payload.tiposDiscapacidad) !== "Otra discapacidad")
    delete payload.otraDiscapacidad;
  // Un teléfono histórico fuera del formato se conserva hasta que se edite.
  const fields = admissionPages.flatMap((page) => page.sections)
    .find((definition) => definition.key === section)?.fields ?? [];
  for (const { name, type } of fields) {
    if (type === "tel" && payload[name] === previous[name] &&
        !/^\d{8}$/.test(String(payload[name] ?? ""))) delete payload[name];
  }
  return payload;
}

export function AdmissionWizardPage() {
  const canConfirmAdmission = useCan("confirmar", "ficha_inicial");
  const { id = "" } = useParams();
  const location = useLocation();
  const startAtFirstPage =
    (location.state as { startAtFirstPage?: boolean } | null)
      ?.startAtFirstPage === true;
  const queryClient = useQueryClient();
  const [activeIndex, setActiveIndex] = useState(0);
  const [values, setValues] = useState<SectionValues>({});
  const [savedValues, setSavedValues] = useState<SectionValues>({});
  const [savedSectionKeys, setSavedSectionKeys] = useState<Set<string>>(
    () => new Set(),
  );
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
  const [invalidNumberFields, setInvalidNumberFields] = useState<string[]>(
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
  const originCountryId = String(values.identificacion?.paisOrigenId ?? "");
  const originDepartmentId = String(
    values.identificacion?.departamentoOrigenId ?? "",
  );
  const originMunicipalityId = String(
    values.identificacion?.municipioOrigenId ?? "",
  );
  const nationalityCountryId = String(
    values.identificacion?.nacionalidadPaisId ?? "",
  );
  const countriesQuery = useQuery({
    queryKey: ["catalogs", "countries"],
    queryFn: ({ signal }) => getCountries(signal),
  });
  const guatemalaId = countriesQuery.data?.data.find(
    (option) => option.nombre?.trim().toLocaleLowerCase("es-GT") === "guatemala",
  )?.id;
  const foreignResidence = Boolean(guatemalaId && residenceCountryId && residenceCountryId !== guatemalaId);
  function isResidenceSubdivision(fieldName: string) {
    return fieldName === "departamentoResidenciaId" || fieldName === "municipioResidenciaId";
  }
  const departmentsQuery = useQuery({
    queryKey: ["catalogs", "departments", residenceCountryId],
    queryFn: ({ signal }) => getDepartments(residenceCountryId, signal),
    enabled: !!residenceCountryId && !foreignResidence,
  });
  const municipalitiesQuery = useQuery({
    queryKey: ["catalogs", "municipalities", residenceDepartmentId],
    queryFn: ({ signal }) => getMunicipalities(residenceDepartmentId, signal),
    enabled: !!residenceDepartmentId,
  });
  const originDepartmentsQuery = useQuery({
    queryKey: ["catalogs", "departments", originCountryId],
    queryFn: ({ signal }) => getDepartments(originCountryId, signal),
    enabled: !!originCountryId,
  });
  const originMunicipalitiesQuery = useQuery({
    queryKey: ["catalogs", "municipalities", originDepartmentId],
    queryFn: ({ signal }) => getMunicipalities(originDepartmentId, signal),
    enabled: !!originDepartmentId,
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
  const demographicCatalogs: Record<
    DemographicIdField,
    CatalogOption[] | undefined
  > = {
    estadoCivilId: civilStatusesQuery.data?.data,
    etniaId: ethnicitiesQuery.data?.data,
    ocupacionId: occupationsQuery.data?.data,
    nivelEstudioId: studyLevelsQuery.data?.data,
  };

  useEffect(() => {
    if (!admissionQuery.data || initialized.current) return;
    initialized.current = true;
    const storedSections = admissionQuery.data.data.secciones;
    const storedKeys = new Set(
      storedSections.filter((section) => section.id).map((section) => section.seccion),
    );
    const fetchedValues = Object.fromEntries(
      storedSections.map((section) => [
        section.seccion,
        section.contenido,
      ]),
    );
    for (const [section, { fields, toggle }] of Object.entries(optionalContacts)) {
      const stored = fetchedValues[section];
      if (stored && fields.some((field) => fieldValueIsPresent(stored[field])))
        fetchedValues[section] = { ...stored, [toggle]: true };
    }
    const references = fetchedValues.referencias;
    if (references && !Array.isArray(references.origenes) && typeof references.origen === "string")
      fetchedValues.referencias = { ...references, origenes: [references.origen] };
    const support = fetchedValues["apoyo-recibido"];
    if (
      admissionQuery.data.data.sinReferenciaExterna === true &&
      Array.isArray(support?.externas) &&
      support.externas.length === 0
    ) {
      // La marca persistida distingue «Ninguna» de un campo sin seleccionar.
      fetchedValues["apoyo-recibido"] = {
        ...support,
        externas: [NO_EXTERNAL_REFERENCE],
      };
    }
    setValues(fetchedValues);
    setSavedValues(fetchedValues);
    setSavedSectionKeys(storedKeys);
    setChildren(admissionQuery.data.data.hijos ?? []);
    setSavedChildren(admissionQuery.data.data.hijos ?? []);
    const firstPendingPage = admissionPages.findIndex((item) =>
      item.sections.some(
        (section) => !storedKeys.has(section.key) || !contentIsPresent(fetchedValues[section.key]),
      ),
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
  const companionRelationships = useQuery({
    queryKey: ["catalogs", "parentescos-acompanante"],
    queryFn: ({ signal }) => getCatalog("parentescos-acompanante", signal),
    enabled: page.key === "identificacion" && values.identificacion?.tieneAcompanante === true,
  });
  const contactRelationships = useQuery({
    queryKey: ["catalogs", "parentescos"],
    queryFn: ({ signal }) => getCatalog("parentescos", signal),
    enabled: page.key === "residencia" && values.residencia?.tienePersonaEnlace === true,
  });
  const aggressorRelationships = useQuery({
    queryKey: ["catalogs", "relaciones-agresor"],
    queryFn: ({ signal }) => getCatalog("relaciones-agresor", signal),
    enabled: page.key === "familia",
  });
  const completedSections = useMemo(
    () =>
      new Set(
        Object.entries(values)
          .filter(([, value]) => contentIsPresent(value))
          .map(([key]) => key),
      ),
    [values],
  );
  const pageWasSaved = page.sections.every((section) =>
    savedSectionKeys.has(section.key),
  );
  const pageIsRevisited = revisitedPageKeys.has(page.key);
  const hasPendingChanges = (item: (typeof admissionPages)[number]) =>
    item.sections.some(
      (section) =>
        JSON.stringify(values[section.key] ?? {}) !==
        JSON.stringify(savedValues[section.key] ?? {}),
    ) ||
    (item.key === "familia" &&
      JSON.stringify(children) !== JSON.stringify(savedChildren));
  const pageIsDirty = hasPendingChanges(page);

  function pagePayload() {
    if (!record) throw new Error("La ficha no está disponible.");
    return {
      secciones: Object.fromEntries(
        page.sections.map((section) => [
          section.key,
          sectionPayload(section.key, values[section.key], savedValues[section.key]),
        ]),
      ),
      ...(page.key === "familia" && {
        hijos: children.map(({ cui, ...child }) => ({
          ...child,
          ...(cui && /^\d{13}$/.test(cui) && { cui }),
        })),
      }),
      versionFicha: record.version,
      motivo: pageWasSaved
        ? `Actualización de página: ${page.title}`
        : `Guardado inicial de página: ${page.title}`,
    };
  }

  async function persistPage(version: number) {
    const submittedValues = values;
    const { data } = await saveAdmissionPage(id, page.key, {
      ...pagePayload(),
      versionFicha: version,
    });
    // Solo la confirmación de la API reemplaza la copia usada para detectar cambios.
    const savedPageValues = Object.fromEntries(
      data.seccionesGuardadas.map((key) => [key, submittedValues[key] ?? {}]),
    );
    setSavedValues((current) => ({ ...current, ...savedPageValues }));
    setSavedSectionKeys((current) => new Set([...current, ...data.seccionesGuardadas]));
    if (page.key === "familia") {
      setChildren(data.hijos);
      setSavedChildren(data.hijos);
    }
    return data.version;
  }

  const saveMutation = useMutation({
    mutationFn: async ({ advance }: { advance: boolean }) => {
      if (!record) throw new Error("La ficha no está disponible.");
      await persistPage(record.version);
      return advance;
    },
    onMutate: () => setNotice(undefined),
    onSuccess: async (advance) => {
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
        version = await persistPage(version);
        await queryClient.invalidateQueries({ queryKey: ["admission", id] });
      }
      return confirmAdmission(id, version);
    },
    onMutate: () => setNotice(undefined),
    onSuccess: async () => {
      setNotice("Ficha confirmada correctamente.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admission", id] }),
        queryClient.invalidateQueries({ queryKey: ["admissions"] }),
        queryClient.invalidateQueries({ queryKey: ["admission-summary"] }),
      ]);
    },
  });
  const isWriting = saveMutation.isPending || confirmMutation.isPending;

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
    const demographicIdField =
      section === "datos-generales" ? demographicIdFieldFor(field) : undefined;
    const selectedOption = demographicIdField
      ? demographicCatalogs[demographicIdField]?.find(
          (option) =>
            option.id === String(normalizedValue ?? "") ||
            option.nombre === normalizedValue,
        )
      : undefined;
    const savedValue = selectedOption?.nombre ?? normalizedValue;
    setNotice(undefined);
    setShowDiscardWarning(false);
    setIncompleteSectionKeys((current) =>
      current.filter((key) => key !== section),
    );
    setInvalidNumberFields((current) =>
      current.filter((key) => key !== `${section}.${field}`),
    );
    setMissingRequiredFields((current) =>
      current.filter((key) => key !== `${section}.${field}`),
    );
    const contact = optionalContacts[section];
    setValues((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: savedValue,
        ...(contact && field === contact.toggle && value === false &&
          Object.fromEntries(contact.fields.map((name) => [name, undefined]))),
        ...(demographicIdField && {
          [demographicIdField]: selectedOption?.id,
        }),
        ...(section === "agresores" && field === "tipoDocumento" &&
          value === "SIN_DOCUMENTO" && { cuiPasaporte: "", otroTipoDocumento: "" }),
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
  const originCatalogError =
    countriesQuery.isError ||
    originDepartmentsQuery.isError ||
    originMunicipalitiesQuery.isError;
  const hasOriginSummary =
    !!originCountryId || !!originDepartmentId || !!originMunicipalityId ||
    !!nationalityCountryId;
  const catalogLabel = (
    options: CatalogOption[] | undefined,
    value: string,
  ) => options?.find((option) => option.id === value)?.nombre ?? "";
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
    const contact = optionalContacts[sectionKey];
    if (contact?.fields.includes(field.name) && values[sectionKey]?.[contact.toggle] !== true)
      return false;
    if (!field.showWhen) return true;
    const controllingValue = values[sectionKey]?.[field.showWhen.field];
    if (field.showWhen.excludes !== undefined)
      return controllingValue !== field.showWhen.excludes;
    if (field.showWhen.includes)
      return (
        Array.isArray(controllingValue) &&
        controllingValue.includes(field.showWhen.includes)
      );
    if (field.showWhen.equals === "OTRO_CATALOGO") {
      const controllingField = page.sections
        .find((section) => section.key === sectionKey)
        ?.fields.find((item) => item.name === field.showWhen?.field);
      const option = optionsForField(controllingField).find(
        (item) => item.value === String(controllingValue ?? ""),
      );
      return /otr[oa]/i.test(option?.label ?? "");
    }
    return String(controllingValue ?? "") === field.showWhen.equals;
  }

  function optionsForField(
    field?: (typeof page.sections)[number]["fields"][number],
  ) {
    if (!field?.catalog) return field?.options ?? [];
    const relationships = {
      parentescos: contactRelationships.data?.data,
      "parentescos-acompanante": companionRelationships.data?.data,
      "relaciones-agresor": aggressorRelationships.data?.data,
    };
    if (field.catalog === "parentescos" || field.catalog === "parentescos-acompanante" ||
        field.catalog === "relaciones-agresor") {
      const options = (relationships[field.catalog] ?? [])
        .flatMap(({ nombre }) => nombre ? [{ value: nombre, label: nombre }] : []);
      const section = page.sections.find(({ fields }) => fields.includes(field));
      const stored = section && savedValues[section.key]?.[field.name];
      if (typeof stored === "string" && stored && !options.some(({ value }) => value === stored))
        options.push({ value: stored, label: stored });
      return options;
    }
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
    }));
  }

  function valueForField(
    section: string,
    field: (typeof page.sections)[number]["fields"][number],
  ) {
    const demographicIdField =
      section === "datos-generales"
        ? demographicIdFieldFor(field.name)
        : undefined;
    if (demographicIdField) {
      const storedId = values[section]?.[demographicIdField];
      if (storedId !== undefined && storedId !== null)
        return String(storedId);
      const storedLabel = String(values[section]?.[field.name] ?? "");
      return (
        optionsForField(field).find((option) => option.label === storedLabel)
          ?.value ?? ""
      );
    }
    return String(values[section]?.[field.name] ?? "");
  }

  function validateCurrentPage() {
    const missingFields = page.sections.flatMap((section) =>
      section.fields.flatMap((field) => {
        if (!field.required || !fieldIsVisible(section.key, field) ||
            (foreignResidence && section.key === "residencia" && isResidenceSubdivision(field.name))) return [];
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
            const cui = child.cui?.trim() ?? "";
            const unchanged = child.id && cui === savedChildren.find(({ id }) => id === child.id)?.cui;
            return !cui || unchanged || /^\d{13}$/.test(cui) ? [] : [index];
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
    const invalidNumbers = page.sections.flatMap((section) =>
      section.fields.flatMap((field) => {
        const rawValue = String(values[section.key]?.[field.name] ?? "");
        const digits = rawValue.replace(/\D/g, "");
        if (field.type === "tel" && rawValue && rawValue !== savedValues[section.key]?.[field.name] &&
            !/^\d{8}$/.test(rawValue))
          return [`${section.key}.${field.name}`];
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
    setInvalidNumberFields(invalidNumbers);
    setMissingRequiredFields(missingFields);
    if (
      incomplete.length === 0 &&
      missingFields.length === 0 &&
      invalidChildren.length === 0 &&
      invalidChildCuis.length === 0 &&
      invalidChildBirths.length === 0 &&
      invalidChildGenders.length === 0 &&
      invalidNumbers.length === 0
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
                    : invalidNumbers[0]?.replace(".", "-");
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
    if (validateCurrentPage()) confirmMutation.mutate();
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
        description={`${isConfirmed ? "Ficha confirmada" : "Borrador"} ${record.correlativo ?? `#${record.id}`} · versión ${record.version}`}
        action={
          <span className={`status ${isConfirmed ? "active" : "draft"}`}>
            {isConfirmed ? "Confirmada" : "Borrador"}
          </span>
        }
      />

      <div className="wizard-layout">
        <nav className="wizard-nav" aria-label="Páginas de la ficha inicial">
          {admissionPages.map((item, index) => {
            const wasSaved = item.sections.every((section) =>
              savedSectionKeys.has(section.key) && contentIsPresent(savedValues[section.key]),
            );
            const status = wasSaved
              ? hasPendingChanges(item) ? "Cambios pendientes" : "Guardada"
              : "Pendiente";
            return (
              <button
                key={item.key}
                type="button"
                className={`wizard-step${index === activeIndex ? " current" : ""}`}
                disabled={isWriting || index > maxReachedIndex}
                onClick={() => navigateToPage(index)}
              >
                <span>{index + 1}</span>
                <span>
                  {item.shortTitle}
                  <small>{status}</small>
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
              {apiError.errores.some((item) => item.campo === "datos-generales.alfabetismo") && (
                <button type="button" onClick={() => {
                  const indice = admissionPages.findIndex((paso) =>
                    paso.sections.some((seccion) => seccion.key === "datos-generales"),
                  );
                  if (indice >= 0) setActiveIndex(indice);
                  confirmMutation.reset();
                }}>Ir a Datos y salud</button>
              )}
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
              disabled={isConfirmed || isWriting}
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
              {section.key === "identificacion" && hasOriginSummary && (
                <div
                  className="section-description"
                  aria-label="Origen y nacionalidad registrados al iniciar"
                >
                  {originCatalogError ? (
                    <p role="alert">
                      No fue posible recuperar el origen y la nacionalidad
                      registrados al iniciar la ficha.
                    </p>
                  ) : (
                    <>
                      <p>
                        País de nacionalidad:{" "}
                        {catalogLabel(
                          countriesQuery.data?.data,
                          nationalityCountryId,
                        ) || (nationalityCountryId ? "Cargando…" : "No registrado")}
                      </p>
                      <p>
                        Origen:{" "}
                        {[
                          catalogLabel(
                            countriesQuery.data?.data,
                            originCountryId,
                          ),
                          catalogLabel(
                            originDepartmentsQuery.data?.data,
                            originDepartmentId,
                          ),
                          catalogLabel(
                            originMunicipalitiesQuery.data?.data,
                            originMunicipalityId,
                          ),
                        ]
                          .filter(Boolean)
                          .join(", ") || "Cargando…"}
                      </p>
                    </>
                  )}
                </div>
              )}
              {section.key === "observaciones" && (
                <p className="section-description">
                  ¿Quién realizó la entrevista?{" "}
                  {String(
                    values.observaciones?.entrevistador ??
                      "se obtiene de la cuenta creadora",
                  )}
                </p>
              )}
              <div className="form-grid">
                {section.fields.map((field) => {
                  const visible = fieldIsVisible(section.key, field);
                  if (!visible && field.showWhen?.excludes !== undefined) return null;
                  if (!visible && optionalContacts[section.key]?.fields.includes(field.name)) return null;
                  const subdivisionDisabled = foreignResidence && section.key === "residencia" &&
                    isResidenceSubdivision(field.name);
                  const required = field.required && visible && !subdivisionDisabled;
                  const aggressorDpi = section.key === "agresores" &&
                    field.name === "cuiPasaporte" && values.agresores?.tipoDocumento === "DPI_CUI";
                  const inputLength = field.type === "tel" ? 8 : aggressorDpi ? 13 : field.maxLength;
                  return (
                    <div
                      className={`field${field.type === "checkbox" ? " admission-toggle-field" : ""}${field.type === "textarea" || field.fullWidth ? " full" : ""}${visible ? "" : field.collapseWhenHidden ? " conditional-collapsed" : " conditional-hidden"}`}
                      key={field.name}
                      aria-hidden={!visible}
                    >
                      <label
                        id={`${section.key}-${field.name}-label`}
                        htmlFor={`${section.key}-${field.name}`}
                      >
                        {field.label}
                        {required ? (
                          <span className="required-marker" aria-hidden="true">
                            {" "}
                            *
                          </span>
                        ) : null}
                        {required ? (
                          <span className="sr-only"> (obligatorio)</span>
                        ) : null}
                      </label>
                      {field.type === "checkbox" ? (
                        <input
                          id={`${section.key}-${field.name}`}
                          type="checkbox"
                          checked={values[section.key]?.[field.name] === true}
                          onChange={(event) => updateField(section.key, field.name, event.currentTarget.checked)}
                        />
                      ) : field.type === "textarea" ? (
                        <textarea
                          id={`${section.key}-${field.name}`}
                          value={String(values[section.key]?.[field.name] ?? "")}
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
                      ) : field.type === "multipleChoice" ? (
                        <AdmissionMultiSelect
                          id={`${section.key}-${field.name}`}
                          options={optionsForField(field)}
                          values={(Array.isArray(values[section.key]?.[field.name])
                            ? values[section.key][field.name]
                            : []) as string[]}
                          onChange={(selection) => updateField(section.key, field.name, selection)}
                          exclusive={field.name === "externas" ? NO_EXTERNAL_REFERENCE : undefined}
                          required={field.required && visible}
                          invalid={missingRequiredFields.includes(`${section.key}.${field.name}`)}
                        />
                      ) : field.type === "select" ||
                        field.type === "singleChoice" ? (
                        <AdmissionSelect
                          id={`${section.key}-${field.name}`}
                          options={optionsForField(field)}
                          otherInSelect={field.otherInSelect}
                          disabled={subdivisionDisabled}
                          placeholder={subdivisionDisabled ? "No aplica" : undefined}
                          value={
                            field.type === "singleChoice"
                              ? selectedOption(
                                  values[section.key]?.[field.name],
                                )
                              : valueForField(section.key, field)
                          }
                          onChange={(value) =>
                            updateField(
                              section.key,
                              field.name,
                              field.type === "singleChoice"
                                ? value
                                  ? [value]
                                  : []
                                : value,
                            )
                          }
                          required={required}
                          invalid={missingRequiredFields.includes(
                            `${section.key}.${field.name}`,
                          )}
                        />
                      ) : (
                        <input
                          id={`${section.key}-${field.name}`}
                          type={field.type ?? "text"}
                          inputMode={
                            (field.type === "tel" ? "numeric" : field.inputMode) ??
                            (section.key === "agresores" &&
                            field.name === "cuiPasaporte" &&
                            values.agresores?.tipoDocumento === "DPI_CUI"
                              ? "numeric"
                              : undefined)
                          }
                          maxLength={inputLength}
                          value={String(
                            values[section.key]?.[field.name] ?? "",
                          )}
                          onChange={(event) => {
                            const numeric =
                              field.type === "tel" || field.inputMode === "numeric" || aggressorDpi;
                            updateField(
                              section.key,
                              field.name,
                              numeric
                                ? event.target.value.replace(/\D/g, "").slice(0, inputLength)
                                : event.target.value,
                            );
                          }}
                          aria-invalid={
                            invalidNumberFields.includes(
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
                          {field.name === "origenes"
                            ? "Especifica la institución o medio que refirió."
                            : field.type === "select" || field.type === "singleChoice" || field.type === "multipleChoice"
                              ? "Selecciona una opción."
                              : "Este campo es obligatorio."}
                        </small>
                      )}
                      {invalidNumberFields.includes(
                        `${section.key}.${field.name}`,
                      ) && (
                        <small className="field-error">
                          {field.type === "tel"
                            ? "El teléfono debe contener exactamente 8 dígitos."
                            : "El DPI/CUI debe contener exactamente 13 dígitos."}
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
              disabled={isConfirmed || isWriting}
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
                      inputMode="numeric"
                      maxLength={13}
                      value={child.cui ?? ""}
                      aria-invalid={childCuiErrors.includes(index)}
                      onChange={(event) =>
                        updateChild(index, "cui", event.target.value.replace(/\D/g, "").slice(0, 13))
                      }
                    />
                    {childCuiErrors.includes(index) && (
                      <small className="field-error">
                        El DPI/CUI debe contener exactamente 13 dígitos.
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
                    <label
                      id={`child-gender-${index}-label`}
                      htmlFor={`child-gender-${index}`}
                    >
                      Sexo{" "}
                      <span className="required-marker" aria-hidden="true">
                        *
                      </span>
                      <span className="sr-only"> (obligatorio)</span>
                    </label>
                    <AdmissionSelect
                      id={`child-gender-${index}`}
                      otherInSelect
                      options={[
                        { value: "F", label: "Femenino" },
                        { value: "M", label: "Masculino" },
                        { value: "O", label: "Otro" },
                      ]}
                      value={child.genero ?? ""}
                      required
                      invalid={childGenderErrors.includes(index)}
                      onChange={(value) => updateChild(index, "genero", value)}
                    />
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
                disabled={isWriting || activeIndex === 0}
                onClick={() => navigateToPage(activeIndex - 1)}
              >
                Anterior
              </button>
              {pageIsRevisited && pageWasSaved && (
                <button
                  className="button primary"
                  type="button"
                  disabled={isWriting || !pageIsDirty}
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
                canConfirmAdmission && <button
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
