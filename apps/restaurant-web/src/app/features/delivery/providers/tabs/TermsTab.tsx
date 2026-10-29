import {
  useState,
} from "react";

import {
  CalendarClock,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Skeleton,
  StatusBadge,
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
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  canDeleteTerms,
  termsFormSchema,
  termsFormValues,
  termsState,
  toTermsBody,
  type TermsFormValues,
} from "../providers-logic";

import {
  useAddTerms,
  useDeleteTerms,
  useTerms,
} from "../providers.queries";

import {
  SETTLEMENT_CYCLES,
  type Terms,
} from "../providers.types";

/*
 * ==========================================
 * TERMS — a timeline (DLV §4)
 * ==========================================
 *
 * How often the company settles, the grace
 * days, who collects the money, the tax on
 * its commission and the price tolerance.
 * New terms close the previous ones the day
 * before. Only the latest ones can be
 * deleted, and only before they start.
 */
function TermsSheet({
  providerId,
  latest,
  onOpenChange,
}: {
  providerId: string;
  latest: Terms | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const today =
    todayDay();

  const add =
    useAddTerms(providerId);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<TermsFormValues>({
      schema: termsFormSchema(latest?.from ?? null),
      defaultValues: termsFormValues(latest, latest && latest.from >= today ? latest.from : today),
      fieldCodes: {
        DLV_TERMS_BACKDATED: "from",
        DLV_TERMS_DATE_CONFLICT: "from",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const taxed =
    useWatch({ control: form.control, name: "taxTreatment" }) === "taxable";

  const onSubmit =
    submit(async (values) => {
      await add.mutateAsync(toTermsBody(values));
      toast.success(t("terms.saved"));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("terms.newTitle")}
      description={latest ? t("terms.newDescription") : t("terms.firstDescription")}
      submitLabel={t("terms.create")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="cycle"
          render={({ field }) => (
            <FormField
              id="terms-cycle"
              label={t("terms.fields.cycle")}
            >
              <SegmentedControl
                aria-label={t("terms.fields.cycle")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={SETTLEMENT_CYCLES.map((cycle) => ({ value: cycle, label: t(`terms.cycle.${cycle}`) }))}
              />
            </FormField>
          )}
        />
        <FormField
          id="terms-grace"
          label={t("terms.fields.graceDays")}
          error={fieldErrorText(errors.graceDays, t)}
        >
          <Input
            id="terms-grace"
            dir="ltr"
            inputMode="numeric"
            className="w-24"
            isInvalid={Boolean(errors.graceDays)}
            {...form.register("graceDays")}
          />
        </FormField>
      </div>

      <Controller
        control={form.control}
        name="collection"
        render={({ field }) => (
          <FormField
            id="terms-collection"
            label={t("terms.fields.collection")}
          >
            <SegmentedControl
              aria-label={t("terms.fields.collection")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={(["provider_collects", "restaurant_collects"] as const).map((mode) => ({ value: mode, label: t(`terms.collection.${mode}`) }))}
            />
          </FormField>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="taxTreatment"
          render={({ field }) => (
            <FormField
              id="terms-tax"
              label={t("terms.fields.commissionTax")}
            >
              <SegmentedControl
                aria-label={t("terms.fields.commissionTax")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                options={(["taxable", "exempt"] as const).map((mode) => ({ value: mode, label: t(`terms.tax.${mode}`) }))}
              />
            </FormField>
          )}
        />
        {taxed && (
          <FormField
            id="terms-tax-rate"
            label={t("terms.fields.taxRate")}
            error={fieldErrorText(errors.taxRate, t)}
          >
            <Input
              id="terms-tax-rate"
              dir="ltr"
              inputMode="decimal"
              className="w-24"
              isInvalid={Boolean(errors.taxRate)}
              {...form.register("taxRate")}
            />
          </FormField>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="terms-tolerance"
          label={t("terms.fields.priceTolerance")}
          description={t("terms.fields.priceToleranceHint")}
          error={fieldErrorText(errors.priceTolerance, t)}
        >
          <Input
            id="terms-tolerance"
            dir="ltr"
            inputMode="decimal"
            className="w-28"
            isInvalid={Boolean(errors.priceTolerance)}
            {...form.register("priceTolerance")}
          />
        </FormField>
        <FormField
          id="terms-from"
          label={t("terms.fields.from")}
          description={latest ? t("terms.fields.fromHint") : t("terms.fields.fromFirstHint")}
          required
          error={fieldErrorText(errors.from, t)}
        >
          <Input
            id="terms-from"
            type="date"
            isInvalid={Boolean(errors.from)}
            {...form.register("from")}
          />
        </FormField>
      </div>

      <FormField
        id="terms-notes"
        label={t("terms.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Input
          id="terms-notes"
          autoComplete="off"
          maxLength={500}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}

export function TermsTab({
  providerId,
  canManage,
}: {
  providerId: string;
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

  const today =
    todayDay();

  const terms =
    useTerms(providerId);

  const remove =
    useDeleteTerms(providerId);

  const errorToast =
    useErrorToast();

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const [
    deleting,
    setDeleting,
  ] =
    useState<Terms | null>(null);

  const list =
    [...(terms.data ?? [])].sort((a, b) => (a.from < b.from ? 1 : -1));

  if (terms.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-caption text-fg-muted">{t("terms.intro")}</p>
        {canManage && (
          <Button onClick={() => setAdding(true)}>
            <Plus className="size-4" />
            {t("terms.add")}
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={<CalendarClock className="size-6" />}
            title={t("terms.empty")}
            description={t("terms.emptyHint")}
          />
        </div>
      ) : (
        <ol className="space-y-2">
          {list.map((entry) => {
            const state = termsState(entry, today);

            return (
              <li
                key={entry.id}
                className={`flex flex-col gap-2 rounded-card border bg-surface p-4 sm:flex-row sm:items-start ${state === "current" ? "border-success/50" : "border-border"} ${state === "past" ? "opacity-70" : ""}`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={state === "current" ? "active" : state === "scheduled" ? "info" : "inactive"}>{t(`terms.state.${state}`)}</StatusBadge>
                    <bdi className="type-body-sm font-medium text-fg">
                      {entry.to
                        ? t("terms.period", { from: formatDay(entry.from, locale), to: formatDay(entry.to, locale) })
                        : t("terms.since", { from: formatDay(entry.from, locale) })}
                    </bdi>
                  </p>
                  <p className="type-caption text-fg-secondary">
                    {t(`terms.cycle.${entry.cycle}`)} · {t("terms.graceN", { count: entry.graceDays })} · {t(`terms.collection.${entry.collection}`)}
                  </p>
                  <p className="type-caption text-fg-muted">
                    {entry.taxTreatment === "taxable" ? t("terms.taxedAt", { rate: entry.taxRate ?? 0 }) : t("terms.tax.exempt")}
                    {entry.priceTolerance !== null && ` · ${t("terms.tolerance", { amount: entry.priceTolerance })}`}
                  </p>
                  {entry.notes && <p className="type-caption text-fg-secondary">«{entry.notes}»</p>}
                </div>
                {canManage && canDeleteTerms(list, entry, today) && (
                  <IconButton
                    aria-label={t("terms.delete")}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => setDeleting(entry)}
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}

      {adding && (
        <TermsSheet
          providerId={providerId}
          latest={list[0] ?? null}
          onOpenChange={setAdding}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("terms.deleteTitle")}
          description={t("terms.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("terms.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("terms.deleted"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
