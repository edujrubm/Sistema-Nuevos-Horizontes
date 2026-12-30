import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Controller, useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";

import { startAdmission } from "../api/admission-api";
import { AdmissionSelect } from "../components/AdmissionSelect";
import { searchBeneficiaryMatches } from "@/modules/beneficiaries/api/beneficiaries-api";
import { ApiError } from "@/shared/api/api-error";
import {
  getCountries,
  getDepartments,
  getMunicipalities,
} from "@/shared/api/catalogs-api";
import { PageHeader } from "@/shared/components/PageHeader";

function fechaActualGuatemala() {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Guatemala",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const valores = Object.fromEntries(
    partes.map(({ type, value }) => [type, value]),
  );
  return `${valores.year}-${valores.month}-${valores.day}`;
}

const schema = (guatemalaId: string | undefined) => z
  .object({
    nombre: z.string().trim().min(2, "Escribe al menos 2 caracteres.").max(60),
    tipoDocumento: z.enum(["DPI_CUI", "PASAPORTE", "OTRO", "SIN_DOCUMENTO"]),
    cui: z.string().trim(),
    documentoAlternativo: z.string().trim().max(40),
    otroTipoDocumento: z.string().trim().max(40),
    fechaNacimiento: z.string().min(1, "Selecciona la fecha de nacimiento."),
    paisCuiId: z.string(),
    nacionalidadPaisId: z.string().min(1, "Selecciona el país de nacionalidad."),
    paisOrigenId: z.string().min(1, "Selecciona el país de origen."),
    departamentoOrigenId: z.string(),
    municipioOrigenId: z.string(),
    lugar: z
      .string()
      .trim()
      .refine(
        (value) => value === "" || value.length >= 2,
        "Escribe al menos 2 caracteres.",
      ),
    fechaEntrevista: z.string().min(1, "Selecciona la fecha de atención."),
  })
  .superRefine((values, context) => {
    if (guatemalaId && values.paisOrigenId === guatemalaId) {
      if (!values.departamentoOrigenId)
        context.addIssue({ code: "custom", path: ["departamentoOrigenId"], message: "Selecciona el departamento de origen." });
      if (!values.municipioOrigenId)
        context.addIssue({ code: "custom", path: ["municipioOrigenId"], message: "Selecciona el municipio de origen." });
    }
    if (values.tipoDocumento === "DPI_CUI" && !/^\d{13}$/.test(values.cui)) {
      context.addIssue({
        code: "custom",
        path: ["cui"],
        message: "El DPI/CUI debe contener exactamente 13 dígitos.",
      });
    }
    if (
      (values.tipoDocumento === "PASAPORTE" ||
        values.tipoDocumento === "OTRO") &&
      values.documentoAlternativo.length < 2
    ) {
      context.addIssue({
        code: "custom",
        path: ["documentoAlternativo"],
        message: "Escribe el número o identificador del documento.",
      });
    }
    if (
      values.tipoDocumento === "OTRO" &&
      values.otroTipoDocumento.length < 2
    ) {
      context.addIssue({
        code: "custom",
        path: ["otroTipoDocumento"],
        message: "Especifica el tipo de documento.",
      });
    }
  });

type FormValues = z.infer<ReturnType<typeof schema>>;

export function StartAdmissionPage() {
  const navigate = useNavigate();
  const [showDuplicateSearch, setShowDuplicateSearch] = useState(false);
  const [duplicateSearchInput, setDuplicateSearchInput] = useState("");
  const countriesQuery = useQuery({
    queryKey: ["catalogs", "countries"],
    queryFn: ({ signal }) => getCountries(signal),
  });
  const guatemalaId = countriesQuery.data?.data.find(
    (option) => option.nombre?.trim().toLocaleLowerCase("es-GT") === "guatemala",
  )?.id;
  const form = useForm<FormValues>({
    resolver: zodResolver(schema(guatemalaId)),
    defaultValues: {
      nombre: "",
      tipoDocumento: "DPI_CUI",
      cui: "",
      documentoAlternativo: "",
      otroTipoDocumento: "",
      fechaNacimiento: "",
      paisCuiId: "",
      nacionalidadPaisId: "",
      paisOrigenId: "",
      departamentoOrigenId: "",
      municipioOrigenId: "",
      lugar: "",
      fechaEntrevista: fechaActualGuatemala(),
    },
  });
  const countryId = form.watch("paisOrigenId");
  const departmentId = form.watch("departamentoOrigenId");
  const documentType = form.watch("tipoDocumento");
  const originIsGuatemalan = !!guatemalaId && countryId === guatemalaId;
  const foreignOrigin = !!countryId && !originIsGuatemalan;
  const departmentsQuery = useQuery({
    queryKey: ["catalogs", "departments", countryId],
    queryFn: ({ signal }) => getDepartments(countryId, signal),
    enabled: originIsGuatemalan,
  });
  const municipalitiesQuery = useQuery({
    queryKey: ["catalogs", "municipalities", departmentId],
    queryFn: ({ signal }) => getMunicipalities(departmentId, signal),
    enabled: originIsGuatemalan && !!departmentId,
  });
  const { getValues, setValue } = form;
  useEffect(() => {
    if (documentType !== "DPI_CUI" || getValues("paisCuiId")) return;
    if (guatemalaId) setValue("paisCuiId", guatemalaId);
  }, [guatemalaId, documentType, getValues, setValue]);
  const mutation = useMutation({
    mutationFn: ({
      cui,
      documentoAlternativo,
      otroTipoDocumento,
      departamentoOrigenId,
      municipioOrigenId,
      ...values
    }: FormValues) => {
      const documento =
        values.tipoDocumento === "DPI_CUI"
          ? { cui }
          : values.tipoDocumento === "PASAPORTE"
            ? { documentoAlternativo }
            : values.tipoDocumento === "OTRO"
              ? { documentoAlternativo, otroTipoDocumento }
              : {};
      return startAdmission(
        Object.fromEntries(
          Object.entries({
            ...values,
            ...documento,
            ...(values.paisOrigenId === guatemalaId && { departamentoOrigenId, municipioOrigenId }),
          }).filter(
            ([, value]) => value !== "",
          ),
        ) as FormValues,
      );
    },
    onSuccess: (response) =>
      navigate(`/fichas/${response.data.fichaInicial.id}`, {
        state: { startAtFirstPage: true },
      }),
  });
  const duplicateSearch = useMutation({
    mutationFn: (filters: { nombre?: string; cui?: string }) =>
      searchBeneficiaryMatches(filters),
  });
  const apiError =
    mutation.error instanceof ApiError ? mutation.error.body : undefined;
  const duplicateError =
    duplicateSearch.error instanceof ApiError
      ? duplicateSearch.error.body
      : undefined;
  const duplicateSearchValue = duplicateSearchInput.trim();
  const duplicateSearchIsCui = /^[\d\s-]+$/.test(duplicateSearchValue);
  const normalizedDuplicateCui = duplicateSearchValue.replace(/\D/g, "");
  const duplicateSearchIsValid = duplicateSearchIsCui
    ? normalizedDuplicateCui.length === 13
    : duplicateSearchValue.length >= 2;

  return (
    <section>
      <PageHeader
        title="Iniciar ficha inicial"
        description="Crea el borrador de admisión, la beneficiaria y su expediente en una sola operación."
      />
      <div className="step-indicator" aria-label="Progreso de la ficha">
        <strong>Paso 1 de 8</strong>
        <span>Identificación</span>
      </div>
      <div className="duplicate-search-wrapper">
        <button
          className="button secondary"
          type="button"
          aria-expanded={showDuplicateSearch}
          aria-controls="duplicate-search-panel"
          onClick={() => setShowDuplicateSearch((current) => !current)}
        >
          Buscar coincidencias existentes: Nombre o DPI/CUI
        </button>
        {showDuplicateSearch && (
          <section
            className="panel duplicate-search-panel"
            id="duplicate-search-panel"
            aria-labelledby="duplicate-search-title"
          >
            <div className="section-heading">
              <h2 id="duplicate-search-title">Buscar por nombre o DPI/CUI</h2>
              <p>
                Comprueba si la beneficiaria ya tiene expediente antes de
                iniciar una ficha nueva.
              </p>
            </div>
            <form
              className="inline-search-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!duplicateSearchIsValid) return;
                duplicateSearch.mutate(
                  duplicateSearchIsCui
                    ? { cui: normalizedDuplicateCui }
                    : { nombre: duplicateSearchValue },
                );
              }}
            >
              <div className="field">
                <label htmlFor="duplicate-search-input">
                  Nombre o DPI/CUI
                </label>
                <input
                  id="duplicate-search-input"
                  autoComplete="off"
                  value={duplicateSearchInput}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (
                      /^[\d\s-]*$/.test(value) &&
                      value.replace(/\D/g, "").length > 13
                    )
                      return;
                    setDuplicateSearchInput(value);
                    duplicateSearch.reset();
                  }}
                  aria-describedby="duplicate-search-helper"
                />
                <small id="duplicate-search-helper">
                  Escribe al menos dos caracteres del nombre o los 13 dígitos
                  del DPI/CUI. El documento se envía en el cuerpo de la
                  solicitud.
                </small>
                {duplicateSearchValue && !duplicateSearchIsValid && (
                  <span className="field-error">
                    {duplicateSearchIsCui
                      ? "El DPI/CUI debe contener exactamente 13 dígitos."
                      : "Escribe al menos dos caracteres del nombre."}
                  </span>
                )}
              </div>
              <button
                className="button primary"
                type="submit"
                disabled={
                  duplicateSearch.isPending || !duplicateSearchIsValid
                }
              >
                {duplicateSearch.isPending ? "Buscando…" : "Buscar"}
              </button>
            </form>
            {duplicateError && (
              <div className="alert error" role="alert">
                <strong>{duplicateError.mensaje}</strong>
              </div>
            )}
            {duplicateSearch.data?.data.length === 0 && (
              <div className="alert success" role="status">
                <strong>No se encontraron coincidencias.</strong>
                <span>Puedes continuar con el registro inicial.</span>
              </div>
            )}
            {!!duplicateSearch.data?.data.length && (
              <div className="alert warning" role="alert">
                <strong>Ya existe una beneficiaria con estos datos.</strong>
                <span>
                  Abre el expediente existente en lugar de crear un registro
                  duplicado.
                </span>
                {duplicateSearch.data.data.map((match) => (
                  <Link
                    className="button secondary"
                    key={match.id}
                    to={`/beneficiarias/${match.id}`}
                  >
                    Abrir expediente de {match.nombre}
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
      <form
        className="panel form-panel"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        noValidate
      >
        <div className="section-heading">
          <h2>Datos iniciales</h2>
          <p>
            Los demás apartados se habilitarán después de crear el borrador.
          </p>
        </div>
        {apiError && (
          <div className="alert error" role="alert">
            <strong>{apiError.mensaje}</strong>
            {apiError.errores.map((item) => (
              <span key={`${item.campo}-${item.mensaje}`}>{item.mensaje}</span>
            ))}
            <small>Solicitud: {apiError.idSolicitud}</small>
          </div>
        )}
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="name">
              Nombre completo <span aria-hidden="true">*</span>
            </label>
            <input
              id="name"
              {...form.register("nombre")}
              aria-invalid={!!form.formState.errors.nombre}
            />
            {form.formState.errors.nombre && (
              <span className="field-error">
                {form.formState.errors.nombre.message}
              </span>
            )}
          </div>
          <div className="field">
            <label id="documentType-label" htmlFor="documentType">
              Tipo de documento <span aria-hidden="true">*</span>
            </label>
            <Controller
              name="tipoDocumento"
              control={form.control}
              render={({ field }) => (
                <AdmissionSelect
                  id="documentType"
                  name={field.name}
                  selectRef={field.ref}
                  value={field.value}
                  onChange={(value) => field.onChange(value || "DPI_CUI")}
                  onBlur={field.onBlur}
                  placeholder={null}
                  required
                  options={[
                    { value: "DPI_CUI", label: "DPI/CUI" },
                    { value: "PASAPORTE", label: "Pasaporte" },
                    { value: "OTRO", label: "Otro" },
                    { value: "SIN_DOCUMENTO", label: "Sin documento" },
                  ]}
                />
              )}
            />
          </div>
          {documentType === "DPI_CUI" && (
            <div className="field">
              <label htmlFor="cui">
                DPI/CUI <span aria-hidden="true">*</span>
              </label>
              <input
                id="cui"
                {...form.register("cui")}
                inputMode="numeric"
                maxLength={13}
                autoComplete="off"
                onInput={(event) => {
                  event.currentTarget.value = event.currentTarget.value.replace(
                    /\D/g,
                    "",
                  );
                }}
              />
              <small>13 dígitos, sin espacios ni guiones.</small>
              {form.formState.errors.cui && (
                <span className="field-error">
                  {form.formState.errors.cui.message}
                </span>
              )}
            </div>
          )}
          {(documentType === "PASAPORTE" || documentType === "OTRO") && (
            <div className="field">
              <label htmlFor="alternativeDocument">
                Número o identificador <span aria-hidden="true">*</span>
              </label>
              <input
                id="alternativeDocument"
                {...form.register("documentoAlternativo")}
                autoComplete="off"
              />
              {form.formState.errors.documentoAlternativo && (
                <span className="field-error">
                  {form.formState.errors.documentoAlternativo.message}
                </span>
              )}
            </div>
          )}
          {documentType === "OTRO" && (
            <div className="field">
              <label htmlFor="otherDocumentType">
                Especificar otro tipo <span aria-hidden="true">*</span>
              </label>
              <input
                id="otherDocumentType"
                {...form.register("otroTipoDocumento")}
              />
              {form.formState.errors.otroTipoDocumento && (
                <span className="field-error">
                  {form.formState.errors.otroTipoDocumento.message}
                </span>
              )}
            </div>
          )}
          <div className="field">
            <label htmlFor="birthDate">
              Fecha de nacimiento <span aria-hidden="true">*</span>
            </label>
            <input
              id="birthDate"
              type="date"
              {...form.register("fechaNacimiento")}
              aria-invalid={!!form.formState.errors.fechaNacimiento}
            />
            {form.formState.errors.fechaNacimiento && (
              <span className="field-error">
                {form.formState.errors.fechaNacimiento.message}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="cuiCountry">País de emisión del DPI/CUI o pasaporte</label>
            <select id="cuiCountry" {...form.register("paisCuiId")}>
              <option value="">Seleccionar país</option>
              {countriesQuery.data?.data.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.nombre ?? `País ${option.id}`}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="nationalityCountry">
              País de nacionalidad <span aria-hidden="true">*</span>
            </label>
            <select
              id="nationalityCountry"
              {...form.register("nacionalidadPaisId")}
              aria-required="true"
              aria-invalid={!!form.formState.errors.nacionalidadPaisId}
              aria-describedby={form.formState.errors.nacionalidadPaisId ? "nationalityCountryError" : undefined}
            >
              <option value="">Seleccionar país</option>
              {countriesQuery.data?.data.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.nombre ?? `País ${option.id}`}
                </option>
              ))}
            </select>
            {form.formState.errors.nacionalidadPaisId && (
              <span id="nationalityCountryError" className="field-error">
                {form.formState.errors.nacionalidadPaisId.message}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="originCountry">
              País de origen <span aria-hidden="true">*</span>
            </label>
            <select
              id="originCountry"
              {...form.register("paisOrigenId", {
                onChange: () => {
                  form.setValue("departamentoOrigenId", "");
                  form.setValue("municipioOrigenId", "");
                },
              })}
            >
              <option value="">Seleccionar país</option>
              {countriesQuery.data?.data.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.nombre ?? `País ${option.id}`}
                </option>
              ))}
            </select>
            {form.formState.errors.paisOrigenId && (
              <span className="field-error">
                {form.formState.errors.paisOrigenId.message}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="originDepartment">
              Departamento de origen {originIsGuatemalan && <span aria-hidden="true">*</span>}
            </label>
            <select
              id="originDepartment"
              disabled={!originIsGuatemalan}
              {...form.register("departamentoOrigenId", {
                onChange: () => form.setValue("municipioOrigenId", ""),
              })}
            >
              <option value="">{foreignOrigin ? "N/A" : "Seleccionar departamento"}</option>
              {departmentsQuery.data?.data.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.nombre ?? `Departamento ${option.id}`}
                </option>
              ))}
            </select>
            {form.formState.errors.departamentoOrigenId && (
              <span className="field-error">
                {form.formState.errors.departamentoOrigenId.message}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="originMunicipality">
              Municipio de origen {originIsGuatemalan && <span aria-hidden="true">*</span>}
            </label>
            <select
              id="originMunicipality"
              disabled={!originIsGuatemalan || !departmentId}
              {...form.register("municipioOrigenId")}
            >
              <option value="">{foreignOrigin ? "N/A" : "Seleccionar municipio"}</option>
              {municipalitiesQuery.data?.data.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.nombre ?? `Municipio ${option.id}`}
                </option>
              ))}
            </select>
            {form.formState.errors.municipioOrigenId && (
              <span className="field-error">
                {form.formState.errors.municipioOrigenId.message}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="place">Lugar de entrevista</label>
            <input id="place" {...form.register("lugar")} />
            {form.formState.errors.lugar && (
              <span className="field-error">
                {form.formState.errors.lugar.message}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="interviewDate">
              Fecha de atención <span aria-hidden="true">*</span>
            </label>
            <input
              id="interviewDate"
              type="date"
              {...form.register("fechaEntrevista")}
              aria-invalid={!!form.formState.errors.fechaEntrevista}
            />
            {form.formState.errors.fechaEntrevista && (
              <span className="field-error">
                {form.formState.errors.fechaEntrevista.message}
              </span>
            )}
          </div>
        </div>
        <div className="form-actions">
          <Link className="button secondary" to="/beneficiarias">
            Cancelar
          </Link>
          <button
            className="button primary"
            type="submit"
            disabled={mutation.isPending}
          >
            {mutation.isPending
              ? "Creando borrador…"
              : "Crear borrador y continuar"}
          </button>
        </div>
      </form>
    </section>
  );
}
