import {
  useState,
} from "react";

import {
  Pencil,
  Percent,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  formatDay,
  todayDay,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  useMenuItemSearch,
} from "../../../tax/tax.queries";

import {
  ruleFormSchema,
  ruleFormValues,
  toRuleBody,
  type RuleFormValues,
} from "../providers-logic";

import {
  useDeleteRule,
  useMenuCategories,
  useRules,
  useSaveRule,
} from "../providers.queries";

import {
  CALC_TYPES,
  COMMISSION_BASES,
  SCOPE_TYPES,
  type CommissionRule,
  type Provider,
} from "../providers.types";

/*
 * ==========================================
 * COMMISSION RULES (DLV §5)
 * ==========================================
 *
 * Each rule applies to the whole company, a
 * branch, a category, an item or an order
 * type, and is a %, a fixed amount, both, or
 * tiers. On every line the most precise rule
 * wins (item → category → order type →
 * branch → company), then the higher
 * priority, then the most recent. Rules of
 * the same scope and priority can't overlap
 * in dates.
 */
function ItemPicker({
  value,
  label,
  onChange,
  isInvalid,
}: {
  value: string;
  label: string;
  onChange: (id: string, name: string) => void;
  isInvalid: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const [
    query,
    setQuery,
  ] =
    useState("");

  const items =
    useMenuItemSearch(useDebouncedValue(query, 300));

  return (
    <Combobox
      id="rule-scope-item"
      value={value}
      selectedLabel={label || undefined}
      onValueChange={(id) => onChange(id, (items.data ?? []).find((item) => item.id === id)?.name ?? "")}
      onQueryChange={setQuery}
      isLoading={items.isFetching}
      loadingLabel={t("rules.searching")}
      placeholder={t("rules.pickItem")}
      emptyLabel={t("rules.noItems")}
      isInvalid={isInvalid}
      options={(items.data ?? []).map((item) => ({ value: item.id, label: item.name, description: item.category_name ?? undefined }))}
    />
  );
}

function RuleFormSheet({
  provider,
  rule,
  onOpenChange,
}: {
  provider: Provider;
  rule: CommissionRule | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const save =
    useSaveRule(provider.id, rule?.id ?? null);

  const categories =
    useMenuCategories();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RuleFormValues>({
      schema: ruleFormSchema,
      defaultValues: ruleFormValues(rule, todayDay()),
      fieldCodes: {
        DLV_INVALID_SCOPE: "scopeId",
        INVALID_DATE_RANGE: "to",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as RuleFormValues;

  const tiers =
    useFieldArray({ control: form.control, name: "tiers" });

  const onSubmit =
    submit(async (form_) => {
      await save.mutateAsync(toRuleBody(form_, Boolean(rule)));
      toast.success(rule ? t("rules.updated") : t("rules.created"));
      onOpenChange(false);
    });

  const percent =
    values.calcType === "percentage" || values.calcType === "hybrid";

  const fixed =
    values.calcType === "fixed_amount" || values.calcType === "hybrid";

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={rule ? t("rules.editTitle") : t("rules.newTitle", { name: provider.name })}
      description={t("rules.formDescription")}
      submitLabel={rule ? t("common.save") : t("rules.create")}
      submitDisabled={Boolean(rule) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      <FormField
        id="rule-name"
        label={t("rules.fields.name")}
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="rule-name"
          autoComplete="off"
          maxLength={120}
          placeholder={t("rules.fields.namePlaceholder")}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="scopeType"
        render={({ field }) => (
          <FormField
            id="rule-scope"
            label={t("rules.fields.scope")}
            description={rule ? t("rules.fields.scopeLocked") : t("rules.fields.scopeHint")}
          >
            <Select
              aria-label={t("rules.fields.scope")}
              dir={i18n.dir()}
              value={field.value}
              disabled={Boolean(rule)}
              onValueChange={(value) => {
                field.onChange(value);
                form.setValue("scopeId", "");
                form.setValue("scopeLabel", "");
              }}
              options={SCOPE_TYPES.map((scope) => ({ value: scope, label: t(`rules.scope.${scope}`) }))}
            />
          </FormField>
        )}
      />

      {!rule && values.scopeType === "branch" && (
        <Controller
          control={form.control}
          name="scopeId"
          render={({ field }) => (
            <FormField
              id="rule-scope-branch"
              label={t("rules.scope.branch")}
              required
              error={fieldErrorText(errors.scopeId, t)}
            >
              <Select
                aria-label={t("rules.scope.branch")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                placeholder={t("rules.pickBranch")}
                isInvalid={Boolean(errors.scopeId)}
                options={provider.branches.map((branch) => ({ value: branch.branchId, label: branch.branchName ?? branch.branchId }))}
              />
            </FormField>
          )}
        />
      )}
      {!rule && values.scopeType === "category" && (
        <Controller
          control={form.control}
          name="scopeId"
          render={({ field }) => (
            <FormField
              id="rule-scope-category"
              label={t("rules.scope.category")}
              required
              error={fieldErrorText(errors.scopeId, t)}
            >
              <Select
                aria-label={t("rules.scope.category")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                placeholder={t("rules.pickCategory")}
                isInvalid={Boolean(errors.scopeId)}
                options={(categories.data ?? []).map((category) => ({ value: category.id, label: category.name }))}
              />
            </FormField>
          )}
        />
      )}
      {!rule && values.scopeType === "menu_item" && (
        <FormField
          id="rule-scope-item"
          label={t("rules.scope.menu_item")}
          required
          error={fieldErrorText(errors.scopeId, t)}
        >
          <ItemPicker
            value={values.scopeId}
            label={values.scopeLabel}
            isInvalid={Boolean(errors.scopeId)}
            onChange={(id, name) => {
              form.setValue("scopeId", id, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
              form.setValue("scopeLabel", name);
            }}
          />
        </FormField>
      )}
      {!rule && values.scopeType === "order_type" && (
        <Controller
          control={form.control}
          name="scopeValue"
          render={({ field }) => (
            <SegmentedControl
              aria-label={t("rules.scope.order_type")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={(["delivery", "pickup"] as const).map((type) => ({ value: type, label: t(`rules.orderType.${type}`) }))}
            />
          )}
        />
      )}
      {rule && rule.scopeLabel && <p className="type-caption text-fg-secondary">{rule.scopeLabel}</p>}

      <Controller
        control={form.control}
        name="calcType"
        render={({ field }) => (
          <FormField
            id="rule-calc"
            label={t("rules.fields.calc")}
          >
            <SegmentedControl
              aria-label={t("rules.fields.calc")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={CALC_TYPES.map((type) => ({ value: type, label: t(`rules.calc.${type}`) }))}
            />
          </FormField>
        )}
      />

      {(percent || fixed) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {percent && (
            <FormField
              id="rule-percent"
              label={t("rules.fields.percent")}
              required
              error={fieldErrorText(errors.ratePercent, t)}
            >
              <Input
                id="rule-percent"
                dir="ltr"
                inputMode="decimal"
                className="w-28"
                isInvalid={Boolean(errors.ratePercent)}
                {...form.register("ratePercent")}
              />
            </FormField>
          )}
          {fixed && (
            <FormField
              id="rule-fixed"
              label={t("rules.fields.fixed")}
              description={t("rules.fields.fixedHint")}
              required
              error={fieldErrorText(errors.fixedAmount, t)}
            >
              <Input
                id="rule-fixed"
                dir="ltr"
                inputMode="decimal"
                className="w-28"
                isInvalid={Boolean(errors.fixedAmount)}
                {...form.register("fixedAmount")}
              />
            </FormField>
          )}
        </div>
      )}

      {values.calcType === "tiered" && (
        <fieldset className="space-y-2 rounded-card border border-border p-3">
          <legend className="px-1 type-label font-medium text-fg">{t("rules.tiers.title")}</legend>
          <p className="type-caption text-fg-muted">{t("rules.tiers.hint")}</p>
          {tiers.fields.map((tier, index) => {
            const last = index === tiers.fields.length - 1;

            return (
              <div
                key={tier.id}
                className="flex flex-wrap items-center gap-2 type-body-sm"
              >
                <span className="w-24 text-fg-secondary">{last ? t("rules.tiers.rest") : t("rules.tiers.upTo")}</span>
                {!last && (
                  <Input
                    aria-label={t("rules.tiers.limit", { n: index + 1 })}
                    dir="ltr"
                    inputMode="decimal"
                    className="w-24"
                    {...form.register(`tiers.${index}.upTo` as const)}
                  />
                )}
                <Controller
                  control={form.control}
                  name={`tiers.${index}.type` as const}
                  render={({ field }) => (
                    <SegmentedControl
                      aria-label={t("rules.tiers.kind", { n: index + 1 })}
                      dir={i18n.dir()}
                      size="sm"
                      value={field.value}
                      onValueChange={field.onChange}
                      options={[
                        { value: "percent", label: "%" },
                        { value: "fixed", label: t("rules.tiers.amount") },
                      ]}
                    />
                  )}
                />
                <Input
                  aria-label={t("rules.tiers.value", { n: index + 1 })}
                  dir="ltr"
                  inputMode="decimal"
                  className="w-24"
                  {...form.register(`tiers.${index}.value` as const)}
                />
                {tiers.fields.length > 1 && (
                  <IconButton
                    aria-label={t("rules.tiers.remove", { n: index + 1 })}
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 />}
                    onClick={() => tiers.remove(index)}
                  />
                )}
              </div>
            );
          })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => tiers.insert(Math.max(0, tiers.fields.length - 1), { upTo: "", type: "percent", value: "" })}
          >
            <Plus className="size-4" />
            {t("rules.tiers.add")}
          </Button>
          {errors.tiers?.message && <p className="type-caption text-danger">{t(errors.tiers.message)}</p>}
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="base"
          render={({ field }) => (
            <FormField
              id="rule-base"
              label={t("rules.fields.base")}
            >
              <Select
                aria-label={t("rules.fields.base")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={COMMISSION_BASES.map((base) => ({ value: base, label: t(`rules.base.${base}`) }))}
              />
            </FormField>
          )}
        />
        <FormField
          id="rule-cap"
          label={t("rules.fields.cap")}
          description={t("rules.fields.capHint")}
          error={fieldErrorText(errors.cap, t)}
        >
          <Input
            id="rule-cap"
            dir="ltr"
            inputMode="decimal"
            className="w-28"
            isInvalid={Boolean(errors.cap)}
            {...form.register("cap")}
          />
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="rule-priority"
          label={t("rules.fields.priority")}
          description={t("rules.fields.priorityHint")}
          error={fieldErrorText(errors.priority, t)}
        >
          <Input
            id="rule-priority"
            dir="ltr"
            inputMode="numeric"
            className="w-24"
            isInvalid={Boolean(errors.priority)}
            {...form.register("priority")}
          />
        </FormField>
        <FormField
          id="rule-from"
          label={t("rules.fields.from")}
          required
          error={fieldErrorText(errors.from, t)}
        >
          <Input
            id="rule-from"
            type="date"
            isInvalid={Boolean(errors.from)}
            {...form.register("from")}
          />
        </FormField>
        <FormField
          id="rule-to"
          label={t("rules.fields.to")}
          error={fieldErrorText(errors.to, t)}
        >
          <Input
            id="rule-to"
            type="date"
            isInvalid={Boolean(errors.to)}
            {...form.register("to")}
          />
        </FormField>
      </div>

      {rule && (
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3.5">
              <span className="font-medium text-fg">{t("rules.fields.active")}</span>
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </label>
          )}
        />
      )}
    </FormSheet>
  );
}

/*
 * "20% + 0.250 · cap 1.000" in words.
 */
function useRuleSummary() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  return (rule: CommissionRule): string => {
    const parts: string[] = [];

    if (rule.calcType === "tiered") {
      parts.push(
        rule.tiers
          .map((tier) => `${tier.upTo === null ? t("rules.tiers.rest") : `≤ ${tier.upTo}`}: ${tier.type === "percent" ? `${tier.value}%` : tier.value}`)
          .join(" · "),
      );
    } else {
      if (rule.ratePercent !== null) {
        parts.push(`${rule.ratePercent}%`);
      }

      if (rule.fixedAmount !== null) {
        parts.push(t("rules.fixedOnce", { amount: rule.fixedAmount }));
      }
    }

    if (rule.cap !== null) {
      parts.push(t("rules.capOf", { amount: rule.cap }));
    }

    return parts.join(" + ");
  };
}

export function CommissionsTab({
  provider,
  canManage,
}: {
  provider: Provider;
  canManage: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const rules =
    useRules(provider.id);

  const remove =
    useDeleteRule();

  const errorToast =
    useErrorToast();

  const summary =
    useRuleSummary();

  const [
    editing,
    setEditing,
  ] =
    useState<{ rule: CommissionRule | null } | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<CommissionRule | null>(null);

  const list =
    rules.data ?? [];

  if (rules.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-caption text-fg-muted">{t("rules.intro")}</p>
        {canManage && (
          <Button onClick={() => setEditing({ rule: null })}>
            <Plus className="size-4" />
            {t("rules.add")}
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={<Percent className="size-6" />}
            title={t("rules.empty")}
            description={t("rules.emptyHint")}
          />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {list.map((rule) => (
            <li
              key={rule.id}
              className={`flex flex-col gap-2 p-4 sm:flex-row sm:items-center ${rule.isActive ? "" : "opacity-60"}`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{t(`rules.scope.${rule.scopeType}`)}</Badge>
                  <span className="font-semibold text-fg">
                    {rule.scopeType === "order_type" && rule.scopeValue ? t(`rules.orderType.${rule.scopeValue}`) : rule.scopeLabel ?? provider.name}
                  </span>
                  {rule.name && <span className="type-caption text-fg-muted">· {rule.name}</span>}
                  {!rule.isActive && <Badge variant="neutral">{t("zones.inactive")}</Badge>}
                </p>
                <p className="type-body-sm text-fg">
                  <bdi dir="ltr">{summary(rule)}</bdi>
                  <span className="text-fg-muted"> · {t(`rules.base.${rule.base}`)}</span>
                </p>
                <p className="type-caption text-fg-muted">
                  {t("zones.priorityN", { n: rule.priority })} ·{" "}
                  <bdi>{rule.to ? t("terms.period", { from: formatDay(rule.from, locale), to: formatDay(rule.to, locale) }) : t("terms.since", { from: formatDay(rule.from, locale) })}</bdi>
                </p>
              </div>
              {canManage && (
                <div className="flex shrink-0 gap-1">
                  <IconButton
                    aria-label={t("common.edit")}
                    variant="ghost"
                    icon={<Pencil />}
                    onClick={() => setEditing({ rule })}
                  />
                  <IconButton
                    aria-label={t("rules.delete")}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => setDeleting(rule)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <RuleFormSheet
          provider={provider}
          rule={editing.rule}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("rules.deleteTitle")}
          description={t("rules.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("rules.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("rules.deleted"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
