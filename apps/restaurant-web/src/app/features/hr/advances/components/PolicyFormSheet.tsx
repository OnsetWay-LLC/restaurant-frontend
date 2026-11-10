import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  SegmentedControl,
  Select,
  SelectableCardGroup,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  policySchema,
  toPolicyForm,
  toPolicyRequest,
  type PolicyFormValues,
} from "../advance-admin-logic";

import {
  useSaveAdvancePolicy,
} from "../advance-admin.queries";

import {
  ENFORCEMENTS,
  MAX_AMOUNT_TYPES,
  PERCENTAGE_BASES,
  type AdvancePolicy,
} from "../advance-admin.types";

type NumberField = "minServiceMonths" | "maxConcurrent" | "maxInstallments" | "maxPercentOfSalary" | "minNetSalary" | "maxDeferrals";

/*
 * ==========================================
 * ADVANCE POLICY — ADD / EDIT (W3 §1)
 * ==========================================
 *
 * PUT /employee-advances/policy
 * (hr.advance_policy.configure). No branch =
 * the restaurant's default; a branch's own
 * policy wins there, and switching it off
 * stops the checks in that branch. Empty
 * limits = no limit. Advances already over a
 * new limit stay as they are (existing_over_
 * limit, a warning only).
 */
export function PolicyFormSheet({
  policy,
  branchOptions,
  onOpenChange,
}: {
  /*
   * null = a new policy
   */
  policy: AdvancePolicy | null;
  /*
   * A new branch policy: the branches without
   * one. Empty for the default policy.
   */
  branchOptions: { id: string; name: string }[];
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const save =
    useSaveAdvancePolicy();

  const forBranch =
    policy ? policy.branchId !== null : branchOptions.length > 0;

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<PolicyFormValues>({
      schema: policySchema.refine((v) => !forBranch || Boolean(v.branchId), { path: ["branchId"], message: "form.branchRequired" }),
      defaultValues: toPolicyForm(policy),
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control: form.control,
    });

  const numberField = (name: NumberField, hint?: string) => (
    <FormField
      id={`policy-${name}`}
      label={t(`policy.fields.${name}`)}
      description={hint}
      error={fieldErrorText(errors[name], t)}
    >
      <Input
        id={`policy-${name}`}
        inputMode={name === "maxPercentOfSalary" || name === "minNetSalary" ? "decimal" : "numeric"}
        dir="ltr"
        isInvalid={Boolean(errors[name])}
        {...form.register(name)}
      />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(policy ? "policy.editTitle" : forBranch ? "policy.newBranchTitle" : "policy.newDefaultTitle")}
      description={t("policy.formDescription")}
      submitLabel={t("policy.save")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        const result =
          await save.mutateAsync(toPolicyRequest(v));

        toast.success(t("policy.saved"));

        if (result.overLimit > 0) toast.warning(t("policy.overLimit", { count: result.overLimit }));

        onOpenChange(false);
      })}
      size="md"
    >
      {!policy && forBranch && (
        <Controller
          control={form.control}
          name="branchId"
          render={({ field }) => (
            <FormField
              id="policy-branch"
              label={t("policy.branch")}
              required
              error={fieldErrorText(errors.branchId, t)}
            >
              <Select
                aria-label={t("policy.branch")}
                dir={i18n.dir()}
                value={field.value || undefined}
                placeholder={t("policy.branchPlaceholder")}
                onValueChange={(next) => field.onChange(next ?? "")}
                isInvalid={Boolean(errors.branchId)}
                options={branchOptions.map((branch) => ({ value: branch.id, label: branch.name }))}
              />
            </FormField>
          )}
        />
      )}

      <Controller
        control={form.control}
        name="active"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
            <span>
              <span className="block type-body-sm font-medium text-fg">{t("policy.fields.active")}</span>
              <span className="block type-caption text-fg-secondary">{t(forBranch ? "policy.activeBranchHint" : "policy.activeHint")}</span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-label={t("policy.fields.active")}
            />
          </label>
        )}
      />

      <Controller
        control={form.control}
        name="enforcement"
        render={({ field }) => (
          <FormField
            id="policy-enforcement"
            label={t("policy.fields.enforcement")}
            required
          >
            <SelectableCardGroup
              aria-label={t("policy.fields.enforcement")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={ENFORCEMENTS.map((entry) => ({
                value: entry,
                title: t(`policy.enforcement.${entry}`),
                description: t(`policy.enforcement.${entry}Hint`),
              }))}
            />
          </FormField>
        )}
      />

      <section className="space-y-3 rounded-2xl border border-border p-4">
        <h3 className="type-label text-fg">{t("policy.amountSection")}</h3>
        <Controller
          control={form.control}
          name="maxAmountType"
          render={({ field }) => (
            <div className="scrollbar-none overflow-x-auto">
              <div className="min-w-max">
                <SegmentedControl
                  aria-label={t("policy.fields.maxAmountType")}
                  dir={i18n.dir()}
                  size="sm"
                  value={field.value}
                  onValueChange={(next) => {
                    field.onChange(next);
                    form.clearErrors("maxAmountValue");
                  }}
                  options={MAX_AMOUNT_TYPES.map((entry) => ({
                    value: entry,
                    label: t(`policy.maxAmountTypes.${entry}`),
                  }))}
                />
              </div>
            </div>
          )}
        />
        {values.maxAmountType !== "none" && (
          <FormField
            id="policy-maxAmountValue"
            label={t(values.maxAmountType === "fixed" ? "policy.fields.maxAmountFixed" : "policy.fields.maxAmountPercent")}
            required
            error={fieldErrorText(errors.maxAmountValue, t)}
          >
            <Input
              id="policy-maxAmountValue"
              inputMode="decimal"
              dir="ltr"
              isInvalid={Boolean(errors.maxAmountValue)}
              {...form.register("maxAmountValue")}
            />
          </FormField>
        )}
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        {numberField("minServiceMonths", t("policy.emptyNoLimit"))}
        {numberField("maxConcurrent", t("policy.emptyNoLimit"))}
        {numberField("maxInstallments", t("policy.maxInstallmentsHint"))}
        {numberField("maxDeferrals", t("policy.maxDeferralsHint"))}
      </div>

      <section className="space-y-3 rounded-2xl border border-border p-4">
        <h3 className="type-label text-fg">{t("policy.salarySection")}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {numberField("maxPercentOfSalary", t("policy.emptyNoLimit"))}
          {numberField("minNetSalary", t("policy.minNetSalaryHint"))}
        </div>
        <Controller
          control={form.control}
          name="percentageBase"
          render={({ field }) => (
            <FormField
              id="policy-percentageBase"
              label={t("policy.fields.percentageBase")}
              description={t("policy.percentageBaseHint")}
            >
              <SegmentedControl
                aria-label={t("policy.fields.percentageBase")}
                dir={i18n.dir()}
                size="sm"
                value={field.value}
                onValueChange={field.onChange}
                options={PERCENTAGE_BASES.map((entry) => ({
                  value: entry,
                  label: t(`policy.bases.${entry}`),
                }))}
              />
            </FormField>
          )}
        />
      </section>
    </FormSheet>
  );
}
