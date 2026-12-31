import { useEffect, useMemo, useState } from "react";

import { useAuth } from "@/modules/auth/AuthContext";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";

import {
  confirmAreaForm,
  createAreaForm,
  discardAreaForm,
  getAreaForm,
  listAreaForms,
  listAreaFormTypes,
  updateAreaForm,
  type AreaForm,
  type CreateAreaFormInput,
} from "@/modules/area-forms/api/area-forms-api";
import {
  AreaFormList,
  AreaFormShell,
  NewAreaFormPanel,
  type AreaFormEditorState,
} from "@/modules/area-forms/components";
import {
  FormVariantRenderer,
  type FormVariantFieldError,
  type FormVariantValue,
} from "@/modules/area-forms/variants";
import {
  getBeneficiary,
  listBeneficiaryChildren,
} from "@/modules/beneficiaries/api/beneficiaries-api";
import { ApiError } from "@/shared/api/api-error";
import { PageHeader } from "@/shared/components/PageHeader";
import { FormErrorSummary } from "@/shared/components/forms";
import { psychologyChildVariantRegistry } from "../variants/psychology-child-variant-registry";

const psychologyChildType = "PSICOLOGIA_NINEZ";

function isUncertainWrite(error: unknown) {
  return error instanceof ApiError &&
    ["RESPUESTA_NO_RECIBIDA", "RESULTADO_OPERACION_INCIERTO"].includes(error.body.codigo);
}

function apiMessage(error: unknown) {
  return error instanceof ApiError ? error.body.mensaje : undefined;
}

function apiFieldErrors(error: unknown): FormVariantFieldError[] {
  if (!(error instanceof ApiError)) return [];
  return error.body.errores.map((item) => ({
    field: item.campo,
    message: item.mensaje,
  }));
}

interface PsychologyChildEditorProps {
  formId: string;
  draftStateCode: string;
  subjectNames: Readonly<Record<string, string>>;
  onClose: () => void;
  canManageForms: boolean;
  actorId?: string;
}

function PsychologyChildEditor({
  formId,
  draftStateCode,
  subjectNames,
  onClose,
  canManageForms,
  actorId,
}: PsychologyChildEditorProps) {
  const queryClient = useQueryClient();
  const formQuery = useQuery({
    queryKey: ["area-form", formId],
    queryFn: ({ signal }) => getAreaForm(formId, signal),
  });
  const [value, setValue] = useState<FormVariantValue>({
    detail: {},
    mentalExam: null,
  });
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [validationErrors, setValidationErrors] = useState<
    FormVariantFieldError[]
  >([]);

  useEffect(() => {
    if (!formQuery.data?.data) return;
    setValue({
      detail: formQuery.data.data.detalle,
      mentalExam: formQuery.data.data.examenMental,
    });
    setDirty(false);
  }, [formQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (reason: string) => {
      const form = formQuery.data?.data;
      if (!form) throw new Error("Formulario no disponible.");
      return updateAreaForm(form.id, {
        version: form.version,
        motivo: reason,
        detalle: value.detail,
        ...(value.mentalExam ? { examenMental: value.mentalExam } : {}),
      });
    },
    onSuccess: (response) => {
      queryClient.setQueryData(["area-form", formId], response);
      void queryClient.invalidateQueries({
        queryKey: ["psychology-child-forms"],
      });
      setDirty(false);
      setSaved(true);
      setValidationErrors([]);
    },
  });

  const confirmMutation = useMutation({
    mutationFn: (reason: string) => {
      const form = formQuery.data?.data;
      if (!form) throw new Error("Formulario no disponible.");
      return confirmAreaForm(form.id, form.version, reason);
    },
    onSuccess: (response) => {
      queryClient.setQueryData(["area-form", formId], response);
      void queryClient.invalidateQueries({
        queryKey: ["psychology-child-forms"],
      });
      setDirty(false);
      setSaved(false);
      setValidationErrors([]);
    },
  });

  const operationError = updateMutation.error ?? confirmMutation.error;
  const conflict =
    operationError instanceof ApiError &&
    ["VERSION_CONFLICT", "VERSION_DESACTUALIZADA"].includes(
      operationError.body.codigo,
    );
  const uncertain = isUncertainWrite(operationError);
  const state: AreaFormEditorState = formQuery.isLoading
    ? "loading"
    : conflict || uncertain
      ? "conflict"
      : operationError || formQuery.error
        ? "error"
        : updateMutation.isPending || confirmMutation.isPending
          ? "saving"
          : dirty
            ? "dirty"
            : saved
              ? "saved"
              : "idle";
  const fieldErrors = [...apiFieldErrors(operationError), ...validationErrors];
  const form = formQuery.data?.data;
  const canEditDraft = canManageForms && !!actorId && form?.capturadoPor === actorId;
  const canConfirm = Boolean(
    String(value.detail.fechaReferencia ?? "").trim() &&
    String(value.detail.motivoConsulta ?? "").trim() &&
    String(value.detail.planTerapeutico ?? "").trim(),
  );

  function changeValue(nextValue: FormVariantValue) {
    if (conflict || uncertain) return;
    setValue(nextValue);
    setDirty(true);
    setSaved(false);
    setValidationErrors([]);
    updateMutation.reset();
    confirmMutation.reset();
  }

  function confirm(reason: string) {
    const required: FormVariantFieldError[] = [];
    if (!String(value.detail.fechaReferencia ?? "").trim()) {
      required.push({
        field: "detalle.fechaReferencia",
        message: "La fecha de referencia es obligatoria para confirmar.",
      });
    }
    if (!String(value.detail.motivoConsulta ?? "").trim()) {
      required.push({
        field: "detalle.motivoConsulta",
        message: "El motivo de consulta es obligatorio para confirmar.",
      });
    }
    if (!String(value.detail.planTerapeutico ?? "").trim()) {
      required.push({
        field: "detalle.planTerapeutico",
        message: "El plan terapéutico es obligatorio para confirmar.",
      });
    }
    if (required.length) {
      setValidationErrors(required);
      return;
    }
    confirmMutation.mutate(reason);
  }

  async function reload() {
    if (formQuery.isFetching) return;
    const result = await formQuery.refetch();
    const vigente = result.data?.data;
    if (!result.isSuccess || !vigente) return;
    setValue({ detail: vigente.detalle, mentalExam: vigente.examenMental });
    setDirty(false);
    setSaved(false);
    updateMutation.reset();
    confirmMutation.reset();
    setValidationErrors([]);
  }

  const summaryErrors = fieldErrors.map((error) => ({
    fieldId: error.field
      .replace("detalle.", "detail.")
      .replace("examenMental.", "mentalExam."),
    label: error.field,
    message: error.message,
  }));
  const subjectLabel = form?.ninoId
    ? (subjectNames[form.ninoId] ?? "Registro infantil")
    : undefined;

  return (
    <>
      {uncertain && (
        <div className="alert warning" role="alert">
          <strong>{apiMessage(operationError)}</strong>
          <button
            className="button secondary"
            type="button"
            disabled={formQuery.isFetching}
            onClick={reload}
          >
            Recargar versión
          </button>
        </div>
      )}
      <FormErrorSummary errors={summaryErrors} />
      <AreaFormShell
        form={form}
        state={state}
        error={apiMessage(operationError ?? formQuery.error)}
        draftStateCode={draftStateCode}
        subjectLabel={subjectLabel}
        canConfirm={canConfirm}
        showSave={canEditDraft}
        showConfirm={canEditDraft}
        onSave={(reason) => updateMutation.mutate(reason)}
        onConfirm={confirm}
        showFeedback={!uncertain}
        onReload={reload}
        onCancel={onClose}
      >
        {form ? (
          <FormVariantRenderer
            type={form.tipo}
            registry={psychologyChildVariantRegistry}
            value={value}
            errors={fieldErrors}
            readOnly={!canEditDraft || form.estado !== draftStateCode}
            onChange={changeValue}
            onUnsupported={onClose}
          />
        ) : null}
      </AreaFormShell>
    </>
  );
}

export function PsychologyChildPage() {
  const { beneficiaryId = "" } = useParams();
  const queryClient = useQueryClient();
  const [selectedFormId, setSelectedFormId] = useState<string>();
  const [creating, setCreating] = useState(false);
  const { session, can, permissionsLoading } = useAuth();
  const professionalId = session?.user.employeeId;
  const canManageForms = !permissionsLoading &&
    (can("gestionar", "fichas_psicologicas") || can("gestionar", "fichas_area", "Psicología"));
  const canReadChildren = !permissionsLoading && can("consultar", "datos_infantiles");
  const canCreateForms = canManageForms && canReadChildren;
  const beneficiaryQuery = useQuery({
    queryKey: ["beneficiary", beneficiaryId],
    queryFn: ({ signal }) => getBeneficiary(beneficiaryId, signal),
    enabled: Boolean(beneficiaryId),
  });
  const childrenQuery = useQuery({
    queryKey: ["beneficiary", beneficiaryId, "children"],
    queryFn: ({ signal }) => listBeneficiaryChildren(beneficiaryId, signal),
    enabled: Boolean(beneficiaryId) && canReadChildren,
  });
  const formsQuery = useInfiniteQuery({
    queryKey: ["psychology-child-forms", beneficiaryId],
    queryFn: ({ pageParam, signal }) =>
      listAreaForms(
        beneficiaryId,
        {
          tipo: psychologyChildType,
          limit: 25,
          ...(pageParam ? { cursor: pageParam } : {}),
        },
        signal,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.page.nextCursor ?? undefined,
    enabled: Boolean(beneficiaryId),
  });
  const typesQuery = useQuery({
    queryKey: ["area-form-types"],
    queryFn: ({ signal }) => listAreaFormTypes(signal),
    enabled: canCreateForms,
  });
  const createMutation = useMutation({
    mutationFn: (input: CreateAreaFormInput) =>
      createAreaForm(beneficiaryId, input),
    retry: false,
    onSuccess: (response) => {
      void queryClient.invalidateQueries({
        queryKey: ["psychology-child-forms", beneficiaryId],
      });
      setCreating(false);
      setSelectedFormId(response.data.id);
    },
  });
  const createUncertain = isUncertainWrite(createMutation.error);

  async function reviewCreatedForms() {
    if (formsQuery.isFetching) return;
    const result = await formsQuery.refetch();
    if (!result.isSuccess) return;
    createMutation.reset();
    setCreating(false);
  }

  const discardMutation = useMutation({
    mutationFn: ({ form, reason }: { form: AreaForm; reason: string }) =>
      discardAreaForm(form.id, form.version, reason),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["psychology-child-forms", beneficiaryId],
      });
    },
  });

  const psychologyTypes = useMemo(
    () =>
      (typesQuery.data?.data ?? []).filter(
        (type) => type.codigo === psychologyChildType,
      ),
    [typesQuery.data],
  );
  const children = canReadChildren ? (childrenQuery.data?.data ?? []) : [];
  const activeChildren = children.filter((child) => child.activo);
  const subjectNames = useMemo(
    () => Object.fromEntries(children.map((child) => [child.id, child.nombre])),
    [children],
  );
  const draftStateCode =
    typesQuery.data?.estados.codigos.borrador ?? "BORRADOR";

  if (selectedFormId) {
    return (
      <PsychologyChildEditor
        formId={selectedFormId}
        canManageForms={canManageForms}
        actorId={session?.user.id}
        draftStateCode={draftStateCode}
        subjectNames={subjectNames}
        onClose={() => setSelectedFormId(undefined)}
      />
    );
  }

  return (
    <section>
      <PageHeader
        title="Psicología infantil"
        description={
          beneficiaryQuery.data
            ? `Fichas de niñas y niños vinculados al expediente de ${beneficiaryQuery.data.nombre}.`
            : "Evaluación psicológica infantil vinculada al expediente."
        }
        action={
          <Link
            className="button secondary"
            to={`/beneficiarias/${beneficiaryId}`}
          >
            Volver al expediente
          </Link>
        }
      />

      {canReadChildren && childrenQuery.error ? (
        <div className="alert error" role="alert">
          <strong>
            {apiMessage(childrenQuery.error) ??
              "No fue posible cargar las hijas e hijos vinculados."}
          </strong>
        </div>
      ) : null}

      {canCreateForms && childrenQuery.isSuccess && activeChildren.length === 0 ? (
        <div className="alert warning" role="status">
          <strong>No hay niñas o niños activos para seleccionar.</strong>
          <span>
            Los registros infantiles deben vincularse previamente desde la ficha
            inicial.
          </span>
        </div>
      ) : null}

      {createUncertain && (
        <div className="alert warning" role="alert">
          <strong>{apiMessage(createMutation.error)}</strong>
          <button
            className="button secondary"
            type="button"
            disabled={formsQuery.isFetching}
            onClick={reviewCreatedForms}
          >
            Consultar fichas
          </button>
        </div>
      )}

      {canCreateForms && typesQuery.isError && (
        <div className="alert error" role="alert">
          <strong>No fue posible cargar las variantes de Psicología.</strong>
          <span>
            {apiMessage(typesQuery.error) ??
              "Revisa la conexión o el acceso al catálogo y reintenta."}
          </span>
          <button
            className="button secondary"
            type="button"
            disabled={typesQuery.isFetching}
            onClick={() => void typesQuery.refetch()}
          >
            Reintentar catálogo
          </button>
        </div>
      )}

      {creating && canCreateForms ? (
        <NewAreaFormPanel
          types={psychologyTypes}
          childrenOptions={activeChildren.map((child) => ({
            id: child.id,
            name: child.nombre,
          }))}
          professionalId={professionalId}
          catalogReady={!createUncertain && (typesQuery.data?.estados.listo ?? false)}
          busy={createMutation.isPending}
          error={createUncertain ? undefined : apiMessage(createMutation.error)}
          onCreate={(input) => {
            if (!createUncertain) createMutation.mutate(input);
          }}
          onCancel={() => setCreating(false)}
        />
      ) : (
        <AreaFormList
          forms={formsQuery.data?.pages.flatMap((page) => page.data) ?? []}
          loading={formsQuery.isLoading}
          error={apiMessage(formsQuery.error)}
          draftStateCode={draftStateCode}
          subjectNameById={subjectNames}
          discardingId={
            discardMutation.isPending
              ? discardMutation.variables?.form.id
              : undefined
          }
          discardError={apiMessage(discardMutation.error)}
          createDisabled={
            createUncertain ||
            activeChildren.length === 0 ||
            typesQuery.isError ||
            (!typesQuery.isLoading && psychologyTypes.length === 0)
          }
          createDisabledReason={
            activeChildren.length === 0
              ? "Vincula una niña o niño activo desde la ficha inicial antes de crear la ficha."
              : typesQuery.isError
                ? "No se pudo consultar el catálogo de Psicología."
                : "El catálogo de Psicología no está listo para crear fichas."
          }
          hasMore={formsQuery.hasNextPage}
          loadingMore={formsQuery.isFetchingNextPage}
          onLoadMore={() => void formsQuery.fetchNextPage()}
          onOpen={(form) => setSelectedFormId(form.id)}
          onPrepareDiscard={() => discardMutation.reset()}
          canDiscard={(form) => form.capturadoPor === session?.user.id}
          onDiscard={canManageForms ? async (form, reason) => {
            await discardMutation.mutateAsync({ form, reason });
          } : undefined}
          onCreate={canCreateForms ? () => setCreating(true) : undefined}
          onRetry={() => {
            void formsQuery.refetch();
            if (canCreateForms) void typesQuery.refetch();
            if (canReadChildren) void childrenQuery.refetch();
          }}
        />
      )}
    </section>
  );
}
