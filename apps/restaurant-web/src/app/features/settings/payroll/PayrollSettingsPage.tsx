import {
  useEffect,
  type ReactNode,
} from "react";

import {
  Award,
  CalendarDays,
  Lightbulb,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SelectableCardGroup,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  dayAndHour,
  eosBasisAmount,
  eosPreview,
  formatPay,
  PAY,
  payrollSettingsSchema,
  settingsToValues,
  toSettingsPatch,
  usePayLocale,
  usePayrollSettings,
  useUpdatePayrollSettings,
  type PayrollSettingsValues,
} from "@onsetway/self-service";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

/*
 * The examples' employee: 600 a month, 100 of
 * allowances, 2 years and 6 months of service.
 */
const EXAMPLE = { salary: 600, allowances: 100, serviceDays: 912, serviceMonths: 30 };

function Card({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <header className="flex items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4">{icon}</span>
        <div>
          <h2 className="type-body font-semibold text-fg">{title}</h2>
          <p className="type-body-sm text-fg-secondary">{description}</p>
        </div>
      </header>
      {children}
    </div>
  );
}

function Example({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl bg-surface-muted/70 p-3.5 type-body-sm text-fg-secondary">
      <Lightbulb
        aria-hidden="true"
        className="mt-0.5 size-4 shrink-0 text-warning"
      />
      <div className="space-y-1">{children}</div>
    </div>
  );
}

/*
 * ==========================================
 * SETTINGS — PAYROLL (/settings/payroll)
 * ==========================================
 *
 * GET / PUT /hr/payroll-settings
 * (hr.payroll.view / hr.payroll_settings.configure):
 *
 * - Day and hour value: day = base ÷ divisor
 *   (1–31), hour = day ÷ hours per day (1–24).
 *   Used for absence, unpaid leave, penalties
 *   in days and overtime.
 * - End of service (v1.2 §3): the basis (base,
 *   or base + allowances), days per year
 *   (0–365), the minimum service (months), and
 *   whether a part year counts.
 *
 * Each part has a live example that follows
 * what you type. Only what changed is sent;
 * leaving with unsaved changes asks first.
 */
export function PayrollSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    usePayLocale();

  const canEdit =
    useCan(PAY.settings);

  const query =
    usePayrollSettings();

  const update =
    useUpdatePayrollSettings();

  const settings =
    query.data;

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<PayrollSettingsValues>({
      schema: payrollSettingsSchema,
      defaultValues: {
        dayDivisor: "",
        hoursPerDay: "",
        eosBasis: "base_salary",
        eosDaysPerYear: "",
        eosMinServiceMonths: "",
        eosProrate: true,
      },
    });

  useEffect(() => {
    if (settings) form.reset(settingsToValues(settings));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const values =
    useWatch({ control: form.control }) as PayrollSettingsValues;

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const money = (value: number) =>
    formatPay(value, locale);

  const divisor =
    Number(values.dayDivisor) || 0;

  const value =
    dayAndHour(EXAMPLE.salary, divisor, Number(values.hoursPerDay) || 0);

  const basis =
    eosBasisAmount(values.eosBasis, EXAMPLE.salary, EXAMPLE.allowances);

  const eos =
    eosPreview({
      basisAmount: basis,
      dayDivisor: divisor,
      daysPerYear: Number(values.eosDaysPerYear) || 0,
      serviceDays: EXAMPLE.serviceDays,
      serviceMonths: EXAMPLE.serviceMonths,
      minServiceMonths: Number(values.eosMinServiceMonths) || 0,
      prorate: values.eosProrate,
    });

  const onSubmit =
    submit(async (v) => {
      if (!settings) return;

      const patch =
        toSettingsPatch(settings, v);

      if (Object.keys(patch).length === 0) return;

      await update.mutateAsync(patch);
      toast.success(t("settings.saved"));
    });

  return (
    <section className="space-y-5">
      <LeavePageGuard when={isDirty} />

      <PageHeader
        title={t("settings.title")}
        description={t("settings.description")}
      />

      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-48 rounded-card" />
          <Skeleton className="h-64 rounded-card" />
        </div>
      ) : query.isError || !settings ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon("composite.errorDescription")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            void onSubmit(event);
          }}
          className="space-y-5"
        >
          <FormAlertBox alert={alert} />

          {!canEdit && (
            <InfoBanner
              tone="neutral"
              title={t("settings.readOnly")}
            />
          )}

          <fieldset
            disabled={!canEdit}
            className="space-y-5"
          >
            <Card
              icon={<CalendarDays />}
              title={t("settings.day.title")}
              description={t("settings.day.description")}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="payroll-day-divisor"
                  label={t("settings.day.divisor")}
                  description={t("settings.day.divisorHint")}
                  required
                  error={fieldErrorText(errors.dayDivisor, t)}
                >
                  <Input
                    id="payroll-day-divisor"
                    inputMode="numeric"
                    dir="ltr"
                    className="max-w-32 tabular-nums"
                    isInvalid={Boolean(errors.dayDivisor)}
                    {...form.register("dayDivisor")}
                  />
                </FormField>
                <FormField
                  id="payroll-hours"
                  label={t("settings.day.hours")}
                  description={t("settings.day.hoursHint")}
                  required
                  error={fieldErrorText(errors.hoursPerDay, t)}
                >
                  <Input
                    id="payroll-hours"
                    inputMode="decimal"
                    dir="ltr"
                    className="max-w-32 tabular-nums"
                    isInvalid={Boolean(errors.hoursPerDay)}
                    {...form.register("hoursPerDay")}
                  />
                </FormField>
              </div>
              <Example>
                <p>{t("settings.day.example", { salary: money(EXAMPLE.salary), day: money(value.day), hour: money(value.hour) })}</p>
              </Example>
            </Card>

            <Card
              icon={<Award />}
              title={t("settings.eos.title")}
              description={t("settings.eos.description")}
            >
              <Controller
                control={form.control}
                name="eosBasis"
                render={({ field }) => (
                  <fieldset className="space-y-2">
                    <legend className="type-label text-fg">{t("settings.eos.basis")}</legend>
                    <SelectableCardGroup
                      aria-label={t("settings.eos.basis")}
                      dir={i18n.dir()}
                      value={field.value}
                      onValueChange={(next) => field.onChange(next)}
                      className="sm:grid-cols-2"
                      options={[
                        { value: "base_salary", title: t("settings.eos.bases.base_salary"), description: t("settings.eos.bases.base_salaryHint") },
                        { value: "base_plus_allowances", title: t("settings.eos.bases.base_plus_allowances"), description: t("settings.eos.bases.base_plus_allowancesHint") },
                      ]}
                    />
                  </fieldset>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id="payroll-eos-days"
                  label={t("settings.eos.daysPerYear")}
                  description={t("settings.eos.daysPerYearHint")}
                  required
                  error={fieldErrorText(errors.eosDaysPerYear, t)}
                >
                  <Input
                    id="payroll-eos-days"
                    inputMode="decimal"
                    dir="ltr"
                    className="max-w-32 tabular-nums"
                    isInvalid={Boolean(errors.eosDaysPerYear)}
                    {...form.register("eosDaysPerYear")}
                  />
                </FormField>
                <FormField
                  id="payroll-eos-min"
                  label={t("settings.eos.minMonths")}
                  description={t("settings.eos.minMonthsHint")}
                  required
                  error={fieldErrorText(errors.eosMinServiceMonths, t)}
                >
                  <Input
                    id="payroll-eos-min"
                    inputMode="numeric"
                    dir="ltr"
                    className="max-w-32 tabular-nums"
                    isInvalid={Boolean(errors.eosMinServiceMonths)}
                    {...form.register("eosMinServiceMonths")}
                  />
                </FormField>
              </div>
              <Controller
                control={form.control}
                name="eosProrate"
                render={({ field }) => (
                  <label className="flex items-start justify-between gap-4 rounded-2xl border border-border p-4">
                    <span>
                      <span className="block type-body-sm font-semibold text-fg">{t("settings.eos.prorate")}</span>
                      <span className="block type-caption text-fg-secondary">{t("settings.eos.prorateHint")}</span>
                    </span>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      aria-label={t("settings.eos.prorate")}
                    />
                  </label>
                )}
              />
              <Example>
                <p className="font-semibold text-fg">{t("settings.eos.exampleTitle")}</p>
                <p>{t("settings.eos.exampleEmployee", { salary: money(EXAMPLE.salary), allowances: money(EXAMPLE.allowances) })}</p>
                <p className="tabular-nums">
                  {eos.entitled
                    ? t("settings.eos.exampleResult", {
                        basis: money(basis),
                        divisor,
                        days: values.eosDaysPerYear || "0",
                        years: new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(eos.years),
                        amount: money(eos.amount),
                      })
                    : t("settings.eos.exampleNotEntitled", { months: values.eosMinServiceMonths || "0" })}
                </p>
              </Example>
              <p className="type-caption text-fg-muted">{t("settings.eos.calcOnly")}</p>
            </Card>
          </fieldset>

          {canEdit && (
            <div className="flex justify-end">
              <Button
                type="submit"
                isLoading={isSubmitting}
                disabled={!isDirty}
              >
                {t("settings.save")}
              </Button>
            </div>
          )}
        </form>
      )}
    </section>
  );
}
