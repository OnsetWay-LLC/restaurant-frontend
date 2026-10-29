import {
  useState,
} from "react";

import {
  ListOrdered,
  Plus,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  Input,
  SegmentedControl,
  Select,
  Skeleton,
  StatusBadge,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  formatDay,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import type {
  Provider,
} from "../providers/providers.types";

import {
  LIST_STATUS,
  priceListFormSchema,
  priceListFormValues,
  toPriceListBody,
  type PriceListFormValues,
} from "./catalog-logic";

import {
  usePriceLists,
  useSavePriceList,
} from "./catalog.queries";

import type {
  PriceList,
} from "./catalog.types";

/*
 * ==========================================
 * PLATFORM PRICE LISTS (DLV §6)
 * ==========================================
 *
 * One list per company: general (no branch)
 * or for a branch linked to it. Built from
 * the menu's delivery prices plus a markup
 * (% on items, combos and add-ons; an amount
 * on items and combos only), rounded to a
 * step. One draft and one published list per
 * company × branch.
 */
export function PriceListFormSheet({
  provider,
  list,
  onOpenChange,
  onSaved,
}: {
  provider: Provider;
  list: PriceList | null;
  onOpenChange: (open: boolean) => void;
  onSaved?: (list: PriceList) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const {
    currency,
  } =
    useMoney();

  const save =
    useSavePriceList(provider.id, list?.id ?? null);

  const currencies =
    [...new Set([currency ?? "", ...provider.branches.map((branch) => branch.currency ?? "")].filter(Boolean))];

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<PriceListFormValues>({
      schema: priceListFormSchema,
      defaultValues: priceListFormValues(list, currency ?? ""),
      fieldCodes: {
        DLV_PROVIDER_BRANCH_NOT_LINKED: "branchId",
        DLV_DRAFT_EXISTS: "branchId",
        DLV_CURRENCY_MISMATCH: "currency",
        CURRENCY_NOT_USED: "currency",
        DLV_MARKUP_REQUIRED: "markupPercent",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as PriceListFormValues;

  const onSubmit =
    submit(async (form_) => {
      const saved = await save.mutateAsync(toPriceListBody(form_, Boolean(list)));

      toast.success(list ? t("priceLists.updated", { name: saved.name }) : t("priceLists.created", { name: saved.name }));
      onSaved?.(saved);
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={list ? t("priceLists.editTitle", { name: list.name }) : t("priceLists.newTitle", { provider: provider.name })}
      description={t("priceLists.formDescription")}
      submitLabel={list ? t("common.save") : t("priceLists.create")}
      submitDisabled={Boolean(list) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="price-list-name"
        label={t("priceLists.fields.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="price-list-name"
          autoComplete="off"
          maxLength={120}
          placeholder={t("priceLists.fields.namePlaceholder", { provider: provider.name })}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="branchId"
        render={({ field }) => (
          <FormField
            id="price-list-branch"
            label={t("priceLists.fields.branch")}
            description={list ? t("priceLists.fields.branchLocked") : t("priceLists.fields.branchHint")}
            error={fieldErrorText(errors.branchId, t)}
          >
            <Select
              aria-label={t("priceLists.fields.branch")}
              dir={i18n.dir()}
              value={field.value || "__general__"}
              disabled={Boolean(list)}
              isInvalid={Boolean(errors.branchId)}
              onValueChange={(value) => field.onChange(value === "__general__" ? "" : value)}
              options={[
                { value: "__general__", label: t("priceLists.general") },
                ...provider.branches.map((branch) => ({ value: branch.branchId, label: `${branch.branchName ?? branch.branchId} · ${branch.currency ?? ""}` })),
              ]}
            />
          </FormField>
        )}
      />

      {!values.branchId && !list && currencies.length > 1 && (
        <Controller
          control={form.control}
          name="currency"
          render={({ field }) => (
            <FormField
              id="price-list-currency"
              label={t("priceLists.fields.currency")}
              description={t("priceLists.fields.currencyHint")}
              error={fieldErrorText(errors.currency, t)}
            >
              <Select
                aria-label={t("priceLists.fields.currency")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={currencies.map((code) => ({ value: code, label: code }))}
              />
            </FormField>
          )}
        />
      )}

      <Controller
        control={form.control}
        name="markupMode"
        render={({ field }) => (
          <FormField
            id="price-list-markup"
            label={t("priceLists.fields.markup")}
            description={t(`priceLists.markupHint.${field.value}`)}
          >
            <SegmentedControl
              aria-label={t("priceLists.fields.markup")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={(["percent", "amount", "none"] as const).map((mode) => ({ value: mode, label: t(`priceLists.markup.${mode}`) }))}
            />
          </FormField>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {values.markupMode === "percent" && (
          <FormField
            id="price-list-percent"
            label={t("priceLists.fields.percent")}
            required
            error={fieldErrorText(errors.markupPercent, t)}
          >
            <Input
              id="price-list-percent"
              dir="ltr"
              inputMode="decimal"
              className="w-28"
              isInvalid={Boolean(errors.markupPercent)}
              {...form.register("markupPercent")}
            />
          </FormField>
        )}
        {values.markupMode === "amount" && (
          <FormField
            id="price-list-amount"
            label={t("priceLists.fields.amount")}
            required
            error={fieldErrorText(errors.markupAmount, t)}
          >
            <Input
              id="price-list-amount"
              dir="ltr"
              inputMode="decimal"
              className="w-28"
              isInvalid={Boolean(errors.markupAmount)}
              {...form.register("markupAmount")}
            />
          </FormField>
        )}
        <FormField
          id="price-list-rounding"
          label={t("priceLists.fields.rounding")}
          description={t("priceLists.fields.roundingHint")}
          error={fieldErrorText(errors.roundingStep, t)}
        >
          <Input
            id="price-list-rounding"
            dir="ltr"
            inputMode="decimal"
            className="w-28"
            isInvalid={Boolean(errors.roundingStep)}
            {...form.register("roundingStep")}
          />
        </FormField>
      </div>

      <FormField
        id="price-list-from"
        label={t("priceLists.fields.from")}
        description={t("priceLists.fields.fromHint")}
      >
        <Input
          id="price-list-from"
          type="date"
          {...form.register("effectiveFrom")}
        />
      </FormField>
    </FormSheet>
  );
}

export function PriceListsTab({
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

  const navigate =
    useNavigate();

  const lists =
    usePriceLists(provider.id);

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const list =
    lists.data ?? [];

  if (lists.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-caption text-fg-muted">{t("priceLists.intro")}</p>
        {canManage && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            {t("priceLists.add")}
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={<ListOrdered className="size-6" />}
            title={t("priceLists.empty")}
            description={t("priceLists.emptyHint")}
          />
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((entry) => (
            <li key={entry.id}>
              <Link
                to={`/delivery/price-lists/${entry.id}`}
                className={`block h-full space-y-2 rounded-card border border-border bg-surface p-4 transition-colors hover:border-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${entry.status === "archived" ? "opacity-70" : ""}`}
              >
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{entry.name}</span>
                  <StatusBadge status={LIST_STATUS[entry.status]}>{t(`priceLists.status.${entry.status}`)}</StatusBadge>
                  <Badge variant="neutral">{t("priceLists.version", { n: entry.version })}</Badge>
                </p>
                <p className="type-caption text-fg-secondary">
                  {entry.branchName ?? t("priceLists.general")} · <bdi dir="ltr">{entry.currency}</bdi> ·{" "}
                  {entry.markupMode === "percent"
                    ? t("priceLists.markupPercentOf", { n: entry.markupPercent ?? 0 })
                    : entry.markupMode === "amount"
                      ? t("priceLists.markupAmountOf", { n: entry.markupAmount ?? 0 })
                      : t("priceLists.markup.none")}
                </p>
                <p className="type-caption text-fg-muted">
                  {entry.generatedAt
                    ? t("priceLists.countsLine", { items: entry.counts.items, combos: entry.counts.combos, modifiers: entry.counts.modifiers, overrides: entry.counts.overrides })
                    : t("priceLists.notGenerated")}
                </p>
                {(entry.publishedAt || entry.effectiveFrom) && (
                  <p className="type-caption text-fg-muted">
                    {entry.publishedAt ? (
                      <bdi>{t("priceLists.publishedAt", { at: formatDateTime(entry.publishedAt, locale) })}</bdi>
                    ) : (
                      <bdi>{t("priceLists.fromDay", { day: formatDay(entry.effectiveFrom!, locale) })}</bdi>
                    )}
                  </p>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <PriceListFormSheet
          provider={provider}
          list={null}
          onOpenChange={setCreating}
          onSaved={(saved) => navigate(`/delivery/price-lists/${saved.id}`)}
        />
      )}
    </div>
  );
}
