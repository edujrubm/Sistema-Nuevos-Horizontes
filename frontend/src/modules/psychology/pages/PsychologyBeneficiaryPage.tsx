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
import { psychologyVariantRegistry } from "../variants/psychology-variant-registry";
import { getBeneficiary } from "@/modules/beneficiaries/api/beneficiaries-api";
import { ApiError } from "@/shared/api/api-error";
import { PageHeader } from "@/shared/components/PageHeader";
import { FormErrorSummary } from "@/shared/components/forms";

const psychologyWomanType = "PSICOLOGIA_MUJER";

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

interface PsychologyFormEditorProps {
  formId: string;
  draftStateCode: string;
  onClose: () => void;
  canManageForms: boolean;
  actorId?: string;
}

function PsychologyFormEditor({
  formId,
  draftStateCode,
  onClose,
  canManageForms,
  actorId,
}: PsychologyFormEditorProps) {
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
      void queryClient.invalidateQueries({ queryKey: ["psychology-forms"] });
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
      void queryClient.invalidateQueries({ queryKey: ["psychology-forms"] });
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
            registry={psychologyVariantRegistry}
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

export function PsychologyBeneficiaryPage() {
  const { beneficiaryId = "" } = useParams();
  const queryClient = useQueryClient();
  const [selectedFormId, setSelectedFormId] = useState<string>();
  const [creating, setCreating] = useState(false);
  const beneficiaryQuery = useQuery({
    queryKey: ["beneficiary", beneficiaryId],
    queryFn: ({ signal }) => getBeneficiary(beneficiaryId, signal),
    enabled: Boolean(beneficiaryId),
  });
  const formsQuery = useInfiniteQuery({
    queryKey: ["psychology-forms", beneficiaryId],
    queryFn: ({ pageParam, signal }) =>
      listAreaForms(
        beneficiaryId,
        {
          tipo: psychologyWomanType,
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
  });
  const createMutation = useMutation({
    mutationFn: (input: CreateAreaFormInput) =>
      createAreaForm(beneficiaryId, input),
    retry: false,
    onSuccess: (response) => {
      void queryClient.invalidateQueries({ queryKey: ["psychology-forms"] });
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
        queryKey: ["psychology-forms", beneficiaryId],
      });
    },
  });

  const psychologyTypes = useMemo(
    () =>
      (typesQuery.data?.data ?? []).filter(
        (type) => type.codigo === psychologyWomanType,
      ),
    [typesQuery.data],
  );
  const draftStateCode =
    typesQuery.data?.estados.codigos.borrador ?? "BORRADOR";
  const { session, can, permissionsLoading } = useAuth();
  const professionalId = session?.user.employeeId;
  const canManageForms = !permissionsLoading &&
    (can("gestionar", "fichas_psicologicas") || can("gestionar", "fichas_area", "Psicología"));

  if (selectedFormId) {
    return (
      <PsychologyFormEditor
        formId={selectedFormId}
        canManageForms={canManageForms}
        actorId={session?.user.id}
        draftStateCode={draftStateCode}
        onClose={() => setSelectedFormId(undefined)}
      />
    );
  }

  return (
    <section>
      <PageHeader
        title="Psicología"
        description={
          beneficiaryQuery.data
            ? `Evaluación psicológica de ${beneficiaryQuery.data.nombre}.`
            : "Evaluación psicológica y plan terapéutico."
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

      {beneficiaryQuery.error ? (
        <div className="alert error" role="alert">
          <strong>
            {apiMessage(beneficiaryQuery.error) ??
              "No fue posible cargar la beneficiaria."}
          </strong>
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

      {typesQuery.isError && (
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

      {creating && canManageForms ? (
        <NewAreaFormPanel
          types={psychologyTypes}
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
          discardingId={
            discardMutation.isPending
              ? discardMutation.variables?.form.id
              : undefined
          }
          discardError={apiMessage(discardMutation.error)}
          hasMore={formsQuery.hasNextPage}
          loadingMore={formsQuery.isFetchingNextPage}
          onLoadMore={() => void formsQuery.fetchNextPage()}
          onOpen={(form: AreaForm) => setSelectedFormId(form.id)}
          onPrepareDiscard={() => discardMutation.reset()}
          canDiscard={(form) => form.capturadoPor === session?.user.id}
          onDiscard={canManageForms ? async (form, reason) => {
            await discardMutation.mutateAsync({ form, reason });
          } : undefined}
          createDisabled={
            createUncertain ||
            typesQuery.isError ||
            (!typesQuery.isLoading && psychologyTypes.length === 0)
          }
          createDisabledReason={
            typesQuery.isError
              ? "No se pudo consultar el catálogo de Psicología."
              : "El catálogo de Psicología no está listo para crear fichas."
          }
          onCreate={canManageForms ? () => setCreating(true) : undefined}
          onRetry={() => {
            void formsQuery.refetch();
            void typesQuery.refetch();
          }}
        />
      )}
    </section>
  );
}
