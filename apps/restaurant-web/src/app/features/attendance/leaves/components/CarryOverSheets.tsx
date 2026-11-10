import {
  CalendarSync,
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
  FormField,
  InfoBanner,
  Input,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  formatDays,
  type LeaveType,
} from "@onsetway/self-service";

import {
  formatDay,
  todayDay,
} from "../../../../lib/calendar-day";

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
  carryOverSchema,
  MAX_EXPIRY_MONTHS,
  rolloverSchema,
  toCarryOverForm,
  toCarryOverRequest,
  toRolloverRequest,
  type CarryOverFormValues,
  type RolloverFormValues,
} from "../carry-over-logic";

import {
  useCarryOvers,
  useRunRollover,
  useSaveCarryOverPolicy,
} from "../carry-over.api";

/*
 * ==========================================
 * CARRY-OVER OF A LEAVE TYPE (W3 §6)
 * ==========================================
 *
 * PUT /attendance/leave-types/:id/carry-over-
 * policy (att.leave_type.configure). Off by
 * default. What's left at year end moves to
 * the next year (up to the cap), is used
 * first, and what isn't used within the
 * expiry months (1–24, 3 by default) is
 * taken back.
 */
export function CarryOverSheet({
  type,
  onOpenChange,
}: {
  type: LeaveType;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const save =
    useSaveCarryOverPolicy();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<CarryOverFormValues>({
      schema: carryOverSchema,
      defaultValues: toCarryOverForm(type),
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const enabled =
    useWatch({ control: form.control, name: "enabled" });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("carryOver.title", { name: type.name })}
      description={t("carryOver.description")}
      submitLabel={t("carryOver.save")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await save.mutateAsync({ typeId: type.id, body: toCarryOverRequest(v, type) });
        toast.success(t("carryOver.saved", { name: type.name }));
        onOpenChange(false);
      })}
      size="sm"
    >
      <Controller
        control={form.control}
        name="enabled"
        render={({ field }) => (
          <label className="flex items-center justify-between gap-3 rounded-input border border-border px-4 py-3">
            <span>
              <span className="block type-body-sm font-medium text-fg">{t("carryOver.enabled")}</span>
              <span className="block type-caption text-fg-secondary">{t("carryOver.enabledHint")}</span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
              aria-label={t("carryOver.enabled")}
            />
          </label>
        )}
      />

      {enabled && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="carry-max"
            label={t("carryOver.maxDays")}
            description={t("carryOver.maxDaysHint")}
            error={fieldErrorText(errors.maxDays, t)}
          >
            <Input
              id="carry-max"
              inputMode="decimal"
              dir="ltr"
              isInvalid={Boolean(errors.maxDays)}
              {...form.register("maxDays")}
            />
          </FormField>
          <FormField
            id="carry-expiry"
            label={t("carryOver.expiryMonths")}
            description={t("carryOver.expiryMonthsHint", { max: MAX_EXPIRY_MONTHS })}
            required
            error={fieldErrorText(errors.expiryMonths, t)}
          >
            <Input
              id="carry-expiry"
              inputMode="numeric"
              dir="ltr"
              isInvalid={Boolean(errors.expiryMonths)}
              {...form.register("expiryMonths")}
            />
          </FormField>
        </div>
      )}

      <InfoBanner
        tone="neutral"
        title={t("carryOver.rulesTitle")}
        description={t("carryOver.rules")}
      />
    </FormSheet>
  );
}

/*
 * ==========================================
 * RUN THE YEAR-END CARRY-OVER (W3 §6)
 * ==========================================
 *
 * POST /attendance/leave-rollover/run
 * (att.leave_entitlement.configure). It also
 * runs by itself every 6 hours; running it by
 * hand moves balances now. Empty year = the
 * server's choice (the current one).
 */
export function RolloverSheet({
  year,
  onOpenChange,
}: {
  year: number;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const run =
    useRunRollover();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<RolloverFormValues>({
      schema: rolloverSchema,
      defaultValues: {
        year: String(year),
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("rollover.title")}
      description={t("rollover.description")}
      submitLabel={t("rollover.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty || Boolean(year)}
      alert={alert}
      onSubmit={submit(async (v) => {
        const result =
          await run.mutateAsync(toRolloverRequest(v));

        toast.success(
          t("rollover.done", {
            year: result.year,
            employees: t("rollover.employees", { count: result.employees }),
            days: formatDays(result.carriedDays, locale),
          }),
          result.expiredRecords > 0
            ? { description: t("rollover.expired", { count: result.expiredRecords, days: formatDays(result.expiredDays, locale) }) }
            : undefined,
        );
        onOpenChange(false);
      })}
      size="sm"
    >
      <FormField
        id="rollover-year"
        label={t("rollover.year")}
        description={t("rollover.yearHint")}
        error={fieldErrorText(errors.year, t)}
      >
        <Input
          id="rollover-year"
          inputMode="numeric"
          dir="ltr"
          isInvalid={Boolean(errors.year)}
          {...form.register("year")}
        />
      </FormField>
      <InfoBanner
        tone="neutral"
        icon={<CalendarSync />}
        title={t("rollover.autoNote")}
      />
    </FormSheet>
  );
}

/*
 * ==========================================
 * CARRIED OVER INTO THIS YEAR (W3 §6)
 * ==========================================
 *
 * GET /attendance/leave-rollover/carry-overs
 * ?year&employee_id: per leave type, what came
 * from last year, used, taken back (expired)
 * and when what's left expires. Nothing shown
 * when nothing was carried.
 */
export function CarryOversList({
  employeeId,
  year,
}: {
  employeeId: string;
  year: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const query =
    useCarryOvers(year, employeeId);

  const today =
    todayDay();

  if (query.isPending) return <Skeleton className="h-16 w-full" />;

  const rows =
    query.data ?? [];

  if (query.isError || rows.length === 0) return null;

  return (
    <section className="space-y-2">
      <h3 className="inline-flex items-center gap-1.5 type-label text-fg">
        <CalendarSync
          aria-hidden="true"
          className="size-4 text-fg-muted"
        />
        {t("carried.title", { year })}
      </h3>
      <ul className="grid gap-2 sm:grid-cols-2">
        {rows.map((row) => {
          const expired =
            Boolean(row.expiresOn && row.expiresOn < today);

          return (
            <li
              key={row.id}
              className="space-y-1 rounded-2xl border border-border bg-surface-muted/40 px-3.5 py-3"
            >
              <p className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold text-fg">{row.typeName ?? t("carried.type")}</span>
                <span className="font-bold tabular-nums text-fg">{t("carried.days", { count: row.carried, days: formatDays(row.carried, locale) })}</span>
              </p>
              <p className="flex flex-wrap gap-x-3 type-caption text-fg-secondary">
                <span>{t("carried.used", { days: formatDays(row.used, locale) })}</span>
                {row.expired > 0 && <span className="text-danger">{t("carried.expired", { days: formatDays(row.expired, locale) })}</span>}
                {row.left > 0 && row.expiresOn && (
                  <span className={expired ? "text-danger" : "text-warning"}>
                    {t("carried.expiresOn", {
                      days: formatDays(row.left, locale),
                      date: formatDay(row.expiresOn, locale, { day: "numeric", month: "short", year: "numeric" }),
                    })}
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
