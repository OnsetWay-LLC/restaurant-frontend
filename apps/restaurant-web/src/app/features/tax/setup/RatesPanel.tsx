import {
  useMemo,
  useState,
} from "react";

import {
  CalendarClock,
  Info,
  Percent,
  Plus,
  TriangleAlert,
  X,
} from "lucide-react";

import {
  Controller,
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
  InfoBanner,
  Input,
  Select,
  Skeleton,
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
} from "../../../templates/FormSheet";

import {
  Rate,
  RateStateBadge,
} from "../components/tax-ui";


import {
  useCountryName,
} from "../components/use-country-name";
import {
  rateFormSchema,
  rateState,
  rateTimelines,
  toRate,
  type RateFormValues,
} from "../tax-logic";

import {
  useCancelRate,
  useCreateRate,
  useTaxBranches,
  useTaxGroups,
  useTaxRates,
} from "../tax.queries";

import type {
  TaxGroup,
  TaxRate,
} from "../tax.types";

/*
 * ==========================================
 * HEAD-OFFICE RATES (§4)
 * ==========================================
 *
 * One timeline per standard group × country
 * (every country with a branch shows, even
 * before it has a rate). A new rate starts
 * today or later and closes the open one the
 * day before (16% until 31/10, 18% from
 * 1/11). Only a rate that hasn't started can
 * be cancelled; the one before takes its
 * days back.
 */
function RateFormSheet({
  groups,
  countries,
  preset,
  onOpenChange,
}: {
  groups: TaxGroup[];
  countries: string[];
  preset: { groupId: string; countryCode: string } | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const countryName =
    useCountryName();

  const today =
    todayDay();

  const create =
    useCreateRate();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RateFormValues>({
      schema: rateFormSchema(today),
      defaultValues: {
        groupId: preset?.groupId ?? (groups.length === 1 ? groups[0]!.id : ""),
        countryCode: preset?.countryCode ?? (countries.length === 1 ? countries[0]! : ""),
        rate: "",
        effectiveFrom: today,
      },
      fieldCodes: {
        TAX_RATE_PERIOD_OVERLAP: "effectiveFrom",
        EFFECTIVE_DATE_IN_PAST: "effectiveFrom",
        RATES_NOT_ALLOWED_FOR_TREATMENT: "groupId",
        TAX_GROUP_INACTIVE: "groupId",
        TAX_GROUP_NOT_FOUND: "groupId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(async (values) => {
      await create.mutateAsync({
        tax_group_id: values.groupId,
        country_code: values.countryCode.trim().toUpperCase(),
        rate_value: toRate(values.rate),
        effective_from: values.effectiveFrom,
      });
      toast.success(t("rates.created", { rate: values.rate.trim() }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("rates.newTitle")}
      description={t("rates.newDescription")}
      submitLabel={t("rates.create")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <Controller
        control={form.control}
        name="groupId"
        render={({ field }) => (
          <FormField
            id="tax-rate-group"
            label={t("rates.fields.group")}
            required
            error={fieldErrorText(errors.groupId, t)}
          >
            <Select
              aria-label={t("rates.fields.group")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              placeholder={t("rates.fields.pickGroup")}
              isInvalid={Boolean(errors.groupId)}
              options={groups.map((group) => ({ value: group.id, label: `${group.name} · ${group.code}` }))}
            />
          </FormField>
        )}
      />

      <FormField
        id="tax-rate-country"
        label={t("rates.fields.country")}
        description={t("rates.fields.countryHint", { list: countries.map((code) => `${countryName(code)} (${code})`).join("، ") || "—" })}
        required
        error={fieldErrorText(errors.countryCode, t)}
      >
        <Input
          id="tax-rate-country"
          dir="ltr"
          autoComplete="off"
          maxLength={2}
          className="w-24 font-mono uppercase"
          placeholder="JO"
          isInvalid={Boolean(errors.countryCode)}
          {...form.register("countryCode")}
        />
      </FormField>

      <FormField
        id="tax-rate-value"
        label={t("rates.fields.rate")}
        required
        error={fieldErrorText(errors.rate, t)}
      >
        <div className="flex items-center gap-2">
          <Input
            id="tax-rate-value"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            className="w-32"
            placeholder="16"
            isInvalid={Boolean(errors.rate)}
            {...form.register("rate")}
          />
          <Percent
            aria-hidden="true"
            className="size-4 text-fg-muted"
          />
        </div>
      </FormField>

      <FormField
        id="tax-rate-from"
        label={t("rates.fields.from")}
        description={t("rates.fields.fromHint")}
        required
        error={fieldErrorText(errors.effectiveFrom, t)}
      >
        <Input
          id="tax-rate-from"
          type="date"
          min={today}
          isInvalid={Boolean(errors.effectiveFrom)}
          {...form.register("effectiveFrom")}
        />
      </FormField>
    </FormSheet>
  );
}

export function RatesPanel({
  canConfigure,
}: {
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const countryName =
    useCountryName();

  const errorToast =
    useErrorToast();

  const groups =
    useTaxGroups();

  const rates =
    useTaxRates();

  const branches =
    useTaxBranches();

  const cancel =
    useCancelRate();

  const today =
    todayDay();

  const [
    adding,
    setAdding,
  ] =
    useState<{ groupId: string; countryCode: string } | null | undefined>(undefined);

  const [
    cancelling,
    setCancelling,
  ] =
    useState<TaxRate | null>(null);

  const standard =
    (groups.data ?? []).filter((group) => group.treatment === "standard" && group.isActive);

  const countries =
    useMemo(
      () => [...new Set((branches.data ?? []).filter((branch) => branch.isActive && branch.countryCode).map((branch) => branch.countryCode!))].sort(),
      [branches.data],
    );

  const timelines =
    useMemo(
      () => rateTimelines(rates.data ?? [], groups.data ?? [], countries, today),
      [rates.data, groups.data, countries, today],
    );

  if (groups.isPending || rates.isPending || branches.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-body-sm text-fg-secondary">{t("rates.intro")}</p>
        {canConfigure && standard.length > 0 && (
          <Button onClick={() => setAdding(null)}>
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("rates.add")}
          </Button>
        )}
      </div>

      {timelines.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <Percent
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("rates.empty")}
            description={t("rates.emptyHint")}
          />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {timelines.map((line) => (
            <section
              key={`${line.groupId}-${line.countryCode}`}
              aria-label={`${line.groupName} · ${countryName(line.countryCode)}`}
              className="flex flex-col rounded-card border border-border bg-surface"
            >
              <header className="flex items-start justify-between gap-3 border-b border-border p-4">
                <div className="min-w-0">
                  <p className="font-semibold text-fg">{line.groupName}</p>
                  <p className="type-caption text-fg-muted">
                    {countryName(line.countryCode)}{" "}
                    <bdi
                      dir="ltr"
                      className="font-mono"
                    >
                      ({line.countryCode})
                    </bdi>
                  </p>
                </div>
                <div className="text-end">
                  {line.current ? (
                    <>
                      <Rate
                        value={line.current.rate}
                        className="type-section-title font-bold text-fg"
                      />
                      <p className="type-caption text-fg-muted">{t("rates.today")}</p>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 type-caption font-semibold text-danger">
                      <TriangleAlert
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t("rates.noneToday")}
                    </span>
                  )}
                </div>
              </header>

              <ol className="flex-1 divide-y divide-border">
                {line.rates.length === 0 && <li className="p-4 type-caption text-fg-muted">{t("rates.noPeriods")}</li>}
                {line.rates.map((rate) => {
                  const state = rateState(rate, today);

                  return (
                    <li
                      key={rate.id}
                      className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 ${state === "cancelled" || state === "past" ? "opacity-70" : ""}`}
                    >
                      <Rate
                        value={rate.rate}
                        className={`w-16 font-semibold ${state === "cancelled" ? "text-fg-muted line-through" : "text-fg"}`}
                      />
                      <span className="flex min-w-0 flex-1 items-center gap-1.5 type-caption text-fg-secondary">
                        <CalendarClock
                          aria-hidden="true"
                          className="size-3.5 shrink-0"
                        />
                        <bdi>
                          {rate.effectiveTo
                            ? t("rates.period", { from: formatDay(rate.effectiveFrom, locale), to: formatDay(rate.effectiveTo, locale) })
                            : t("rates.since", { from: formatDay(rate.effectiveFrom, locale) })}
                        </bdi>
                      </span>
                      <RateStateBadge state={state} />
                      {canConfigure && state === "scheduled" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setCancelling(rate)}
                        >
                          <X
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("rates.cancel")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ol>

              {canConfigure && (
                <footer className="border-t border-border p-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAdding({ groupId: line.groupId, countryCode: line.countryCode })}
                  >
                    <Plus
                      aria-hidden="true"
                      className="size-4"
                    />
                    {line.rates.length > 0 ? t("rates.change") : t("rates.add")}
                  </Button>
                </footer>
              )}
            </section>
          ))}
        </div>
      )}

      {(groups.data ?? []).some((group) => group.treatment !== "standard") && (
        <InfoBanner
          tone="neutral"
          icon={<Info />}
          title={t("rates.otherTreatments")}
        />
      )}

      {adding !== undefined && (
        <RateFormSheet
          groups={standard}
          countries={countries}
          preset={adding}
          onOpenChange={(open) => {
            if (!open) {
              setAdding(undefined);
            }
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setCancelling(null);
            }
          }}
          title={t("rates.cancelTitle", { group: cancelling.groupName ?? cancelling.groupCode, rate: cancelling.rate })}
          description={t("rates.cancelDescription", { from: formatDay(cancelling.effectiveFrom, locale) })}
          cancelLabel={t("form.back")}
          confirmLabel={t("rates.cancel")}
          confirmLoadingLabel={t("form.saving")}
          onConfirm={async () => {
            await cancel.mutateAsync(cancelling.id);
            toast.success(t("rates.cancelled"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
