import {
  useState,
} from "react";

import {
  todayDay,
} from "@onsetway/app-kit";

import {
  i18n,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useRequestOverride,
  useSavePolicy,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import {
  emptyPolicy,
  overrideBody,
  overrideProblems,
  policyBody,
  policyProblems,
  policyValueText,
  type OverrideValues,
  type PolicyValues,
} from "./governance.logic";

import {
  POLICY_TYPES,
  type Policy,
  type PolicyType,
} from "./governance-types";

import {
  BranchSelect,
} from "./governance-ui";

import {
  useGt,
} from "./governance-hooks";

/*
 * The value input a policy_type needs.
 */
export function PolicyValueInput({
  id,
  type,
  value,
  onChange,
  invalid,
}: {
  id: string;
  type: PolicyType;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
}) {
  const { t } = useGt();

  if (type === "boolean") {
    return (
      <Select
        aria-label={t("policies.value")}
        dir={i18n.dir()}
        value={value}
        isInvalid={invalid}
        placeholder={t("policies.chooseValue")}
        onValueChange={onChange}
        options={[{ value: "true", label: t("common.yes") }, { value: "false", label: t("common.no") }]}
      />
    );
  }

  if (type === "json") return <Textarea id={id} dir="ltr" rows={5} className="font-mono" value={value} aria-invalid={invalid} onChange={(event) => onChange(event.target.value)} />;
  if (type === "string") return <Input id={id} value={value} maxLength={500} aria-invalid={invalid} onChange={(event) => onChange(event.target.value)} />;

  return <Input id={id} dir="ltr" inputMode="decimal" value={value} aria-invalid={invalid} onChange={(event) => onChange(event.target.value.replace(/[^\d.,-]/g, ""))} />;
}

/*
 * Create a policy, or save a new version of
 * one (PATCH makes a new version; the key and
 * type stay).
 */
export function PolicySheet({ policy, onClose }: { policy: Policy | null; onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const save = useSavePolicy();
  const [values, setValues] = useState<PolicyValues>(() =>
    policy ? { ...emptyPolicy(), policy_key: policy.policy_key, policy_type: policy.policy_type, value: policyValueText(policy.policy_type, policy.value), description: policy.description ?? "" } : emptyPolicy(),
  );
  const [tried, setTried] = useState(false);
  const problems = policyProblems(values, !policy);
  const set = (patch: Partial<PolicyValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={policy ? t("policies.newVersion") : t("policies.add")}
      description={policy ? t("policies.newVersionHint") : t("policies.addHint")}
      submitLabel={policy ? t("policies.saveVersion") : t("policies.create")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.value || values.policy_key || values.reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: policy?.id, body: policyBody(values, !policy) });
          toast.success(policy ? t("policies.versionSaved") : t("policies.created"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      {!policy && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="pol-key" label={t("policies.key")} description={t("policies.keyHint")} required error={error("policy_key")}>
            <Input id="pol-key" dir="ltr" maxLength={100} className="font-mono" value={values.policy_key} onChange={(event) => set({ policy_key: event.target.value.toLowerCase().replace(/\s+/g, "_") })} />
          </FormField>
          <FormField id="pol-type" label={t("policies.type")} required>
            <Select aria-label={t("policies.type")} dir={i18n.dir()} value={values.policy_type} onValueChange={(value) => set({ policy_type: value as PolicyType, value: "" })} options={POLICY_TYPES.map((value) => ({ value, label: t(`policies.types.${value}`) }))} />
          </FormField>
        </div>
      )}
      <FormField id="pol-value" label={t("policies.value")} required error={error("value")}>
        <PolicyValueInput id="pol-value" type={values.policy_type} value={values.value} onChange={(value) => set({ value })} invalid={Boolean(error("value"))} />
      </FormField>
      <FormField id="pol-from" label={t("policies.effectiveFrom")} description={t("policies.effectiveFromHint")} error={error("effective_from")}>
        <Input id="pol-from" type="date" dir="ltr" value={values.effective_from} onChange={(event) => set({ effective_from: event.target.value })} />
      </FormField>
      <FormField id="pol-desc" label={t("policies.descriptionField")} error={error("description")}>
        <Textarea id="pol-desc" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>
      {policy && (
        <FormField id="pol-reason" label={t("common.reason")}>
          <Textarea id="pol-reason" rows={2} maxLength={500} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
        </FormField>
      )}
    </FormSheet>
  );
}

export function OverrideSheet({ policy, onClose }: { policy: Policy; onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const request = useRequestOverride();
  const [values, setValues] = useState<OverrideValues>({ branch_id: "", override_value: "", reason: "", effective_from: todayDay(), expires_at: "", include_descendants: false });
  const [tried, setTried] = useState(false);
  const problems = overrideProblems(values, policy.policy_type);
  const set = (patch: Partial<OverrideValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "", { min: 3, max: 500 }) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("overrides.add")}
      description={t("overrides.addHint")}
      submitLabel={t("overrides.submit")}
      isSubmitting={request.isPending}
      isDirty={Boolean(values.branch_id || values.override_value || values.reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await request.mutateAsync({ policyId: policy.id, body: overrideBody(values, policy.policy_type) });
          toast.success(t("overrides.created"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="ovr-branch" label={t("common.branch")} required error={error("branch_id")}>
        <BranchSelect value={values.branch_id} onChange={(id) => set({ branch_id: id })} invalid={Boolean(error("branch_id"))} />
      </FormField>
      <label className="flex items-center gap-2 type-body-sm text-fg">
        <Switch checked={values.include_descendants} onCheckedChange={(value) => set({ include_descendants: value })} />
        {t("overrides.includeDescendants")}
      </label>
      <FormField id="ovr-value" label={t("overrides.value")} required error={error("override_value")}>
        <PolicyValueInput id="ovr-value" type={policy.policy_type} value={values.override_value} onChange={(value) => set({ override_value: value })} invalid={Boolean(error("override_value"))} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ovr-from" label={t("overrides.from")} required error={error("effective_from")}>
          <Input id="ovr-from" type="date" dir="ltr" value={values.effective_from} onChange={(event) => set({ effective_from: event.target.value })} />
        </FormField>
        <FormField id="ovr-to" label={t("overrides.expires")} description={t("overrides.expiresHint")} error={error("expires_at")}>
          <Input id="ovr-to" type="date" dir="ltr" value={values.expires_at} onChange={(event) => set({ expires_at: event.target.value })} />
        </FormField>
      </div>
      <FormField id="ovr-reason" label={t("common.reason")} required error={error("reason")}>
        <Textarea id="ovr-reason" rows={3} maxLength={500} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Extend needs the new expiry (§2).
 */
export function ExtendSheet({ current, onSubmit, onClose }: { current: string | null | undefined; onSubmit: (expiresAt: string) => Promise<void>; onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const [day, setDay] = useState(current?.slice(0, 10) ?? "");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = !/^\d{4}-\d{2}-\d{2}$/.test(day) ? "errors.dayRequired" : current && day <= current.slice(0, 10) ? "errors.extendLater" : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("overrides.extend")}
      description={t("overrides.extendHint")}
      submitLabel={t("overrides.extend")}
      isSubmitting={busy}
      isDirty={day !== (current?.slice(0, 10) ?? "")}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        setBusy(true);

        try {
          await onSubmit(day);
          onClose();
        } catch (failure) {
          showError(failure);
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="ovr-extend" label={t("overrides.expires")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="ovr-extend" type="date" dir="ltr" value={day} onChange={(event) => setDay(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
