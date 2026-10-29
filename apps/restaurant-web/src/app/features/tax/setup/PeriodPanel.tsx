import {
  CalendarRange,
  Save,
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
  FormField,
  Input,
  SectionCard,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  FormAlertBox,
  fieldErrorText,
  formatDay,
  useServerForm,
} from "@onsetway/app-kit";

import {
  periodFormSchema,
  periodPreview,
  type PeriodFormValues,
} from "../tax-logic";

import {
  usePutTaxSettings,
  useTaxSettings,
} from "../tax.queries";

import {
  TAX_PERIOD_MONTHS,
  type TaxSettings,
} from "../tax.types";

/*
 * ==========================================
 * TAX PERIOD (§2)
 * ==========================================
 *
 * How often tax is declared (1, 2, 3, 4, 6
 * or 12 months) from a start date — both or
 * neither. The next periods are shown so the
 * owner sees what they chose.
 */
const NONE = "__none__";

function PeriodForm({
  settings,
  canConfigure,
}: {
  settings: TaxSettings;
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

  const put =
    usePutTaxSettings();

  const defaults: PeriodFormValues = {
    months: settings.taxPeriodMonths ? String(settings.taxPeriodMonths) : "",
    startDate: settings.taxPeriodStartDate ?? "",
  };

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<PeriodFormValues>({
      schema: periodFormSchema,
      defaultValues: defaults,
      fieldCodes: {
        TAX_PERIOD_INCOMPLETE: "startDate",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as PeriodFormValues;

  const preview =
    values.months && values.startDate ? periodPreview(Number(values.months), values.startDate) : [];

  const onSubmit =
    submit(async (form_) => {
      await put.mutateAsync({
        tax_period_months: form_.months ? Number(form_.months) : null,
        tax_period_start_date: form_.startDate || null,
      });
      toast.success(t("period.saved"));
    });

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      className="space-y-4"
    >
      {alert && <FormAlertBox alert={alert} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="months"
          render={({ field }) => (
            <FormField
              id="tax-period-months"
              label={t("period.months")}
              error={fieldErrorText(errors.months, t)}
            >
              <Select
                aria-label={t("period.months")}
                dir={i18n.dir()}
                disabled={!canConfigure}
                value={field.value || NONE}
                onValueChange={(value) => field.onChange(value === NONE ? "" : value)}
                isInvalid={Boolean(errors.months)}
                options={[
                  { value: NONE, label: t("period.notSet") },
                  ...TAX_PERIOD_MONTHS.map((months) => ({ value: String(months), label: t("period.every", { count: months }) })),
                ]}
              />
            </FormField>
          )}
        />
        <FormField
          id="tax-period-start"
          label={t("period.start")}
          error={fieldErrorText(errors.startDate, t)}
        >
          <Input
            id="tax-period-start"
            type="date"
            disabled={!canConfigure}
            isInvalid={Boolean(errors.startDate)}
            {...form.register("startDate")}
          />
        </FormField>
      </div>

      {preview.length > 0 && (
        <div className="rounded-card bg-surface-muted/60 p-3">
          <p className="mb-1.5 type-caption font-semibold text-fg-secondary">{t("period.preview")}</p>
          <ol className="space-y-1 type-caption text-fg">
            {preview.map((period, index) => (
              <li key={period.from}>
                {index + 1}. <bdi>{t("period.range", { from: formatDay(period.from, locale), to: formatDay(period.to, locale) })}</bdi>
              </li>
            ))}
          </ol>
        </div>
      )}

      {canConfigure && (
        <div className="flex justify-end gap-2">
          {isDirty && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => form.reset(defaults)}
            >
              {t("form.discard")}
            </Button>
          )}
          <Button
            type="submit"
            disabled={!isDirty || isSubmitting}
          >
            <Save
              aria-hidden="true"
              className="size-4"
            />
            {isSubmitting ? t("form.saving") : t("form.save")}
          </Button>
        </div>
      )}
    </form>
  );
}

export function PeriodPanel({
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

  const settings =
    useTaxSettings();

  if (settings.isPending || !settings.data) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <SectionCard
      title={t("period.title")}
      icon={<CalendarRange />}
    >
      <p className="mb-3 type-caption text-fg-muted">{t("period.intro")}</p>
      <PeriodForm
        key={settings.data.updatedAt ?? "new"}
        settings={settings.data}
        canConfigure={canConfigure}
      />
    </SectionCard>
  );
}
