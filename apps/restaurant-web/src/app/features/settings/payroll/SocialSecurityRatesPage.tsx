import {
  useState,
} from "react";

import {
  Building2,
  History,
  Lightbulb,
  Plus,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SectionCard,
  Skeleton,
  StatTile,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatPay,
  PAY,
  ssRateSchema,
  ssShare,
  toSsRateRequest,
  useAddSsRate,
  usePayLocale,
  useSsRates,
  type SsRateValues,
} from "@onsetway/self-service";

import {
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

const EXAMPLE_BASE = 500;

const pct = (value: number, locale: string) =>
  `${new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value)}%`;

/*
 * POST /hr/social-security-rates: a new rate
 * from a date. Same date twice →
 * EFFECTIVE_DATE_EXISTS (under the date).
 */
function AddRateSheet({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const add =
    useAddSsRate();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<SsRateValues>({
      schema: ssRateSchema,
      defaultValues: {
        effectiveFrom: todayDay(),
        employeeRate: "",
        employerRate: "",
        notes: "",
      },
      fieldCodes: {
        EFFECTIVE_DATE_EXISTS: "effectiveFrom",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const employee =
    Number(form.watch("employeeRate")) || 0;

  const employer =
    Number(form.watch("employerRate")) || 0;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("ss.addTitle")}
      description={t("ss.addDescription")}
      submitLabel={t("ss.addSubmit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await add.mutateAsync(toSsRateRequest(v));
        toast.success(t("ss.added"));
        onOpenChange(false);
      })}
      size="sm"
    >
      <FormField
        id="ss-from"
        label={t("ss.effectiveFrom")}
        description={t("ss.effectiveFromHint")}
        required
        error={fieldErrorText(errors.effectiveFrom, t)}
      >
        <Input
          id="ss-from"
          type="date"
          isInvalid={Boolean(errors.effectiveFrom)}
          {...form.register("effectiveFrom")}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="ss-employee"
          label={t("ss.employeeRate")}
          required
          error={fieldErrorText(errors.employeeRate, t)}
        >
          <Input
            id="ss-employee"
            inputMode="decimal"
            dir="ltr"
            placeholder="7.5"
            isInvalid={Boolean(errors.employeeRate)}
            {...form.register("employeeRate")}
          />
        </FormField>
        <FormField
          id="ss-employer"
          label={t("ss.employerRate")}
          required
          error={fieldErrorText(errors.employerRate, t)}
        >
          <Input
            id="ss-employer"
            inputMode="decimal"
            dir="ltr"
            placeholder="14.25"
            isInvalid={Boolean(errors.employerRate)}
            {...form.register("employerRate")}
          />
        </FormField>
      </div>
      <FormField
        id="ss-notes"
        label={t("ss.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Textarea
          id="ss-notes"
          rows={2}
          maxLength={500}
          {...form.register("notes")}
        />
      </FormField>
      <div className="flex items-start gap-2.5 rounded-2xl bg-surface-muted/70 p-3.5 type-body-sm text-fg-secondary">
        <Lightbulb
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-warning"
        />
        {t("ss.example", {
          base: formatPay(EXAMPLE_BASE, locale),
          employee: formatPay(ssShare(EXAMPLE_BASE, employee), locale),
          employer: formatPay(ssShare(EXAMPLE_BASE, employer), locale),
        })}
      </div>
      <InfoBanner
        tone="neutral"
        title={t("ss.noEdit")}
      />
    </FormSheet>
  );
}

/*
 * ==========================================
 * SETTINGS — SOCIAL SECURITY (/settings/social-security)
 * ==========================================
 *
 * GET /hr/social-security-rates
 * (hr.payroll.view): the rate in force (the
 * employee's share and the company's, in
 * percent) with an example, and every rate
 * before it.
 *
 * "New rate" (hr.statutory_config.configure):
 * rates are never edited or deleted — a new
 * one starts on its date. A run uses the rate
 * in force on the month's last day.
 *
 * The base (v1.2): basic + allowances +
 * recurring bonuses.
 */
export function SocialSecurityRatesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const canAdd =
    useCan(PAY.statutory);

  const query =
    useSsRates();

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const rates =
    query.data;

  const current =
    rates?.current ?? null;

  const date = (day: string) =>
    formatDay(day, locale, { day: "numeric", month: "long", year: "numeric" });

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("ss.title")}
        description={t("ss.description")}
        actions={
          canAdd ? (
            <Button onClick={() => setAdding(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("ss.add")}
            </Button>
          ) : undefined
        }
      />

      {query.isPending ? (
        <Skeleton className="h-48 rounded-card" />
      ) : query.isError || !rates ? (
        <ErrorState
          title={t("ss.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("ss.retry")}
        />
      ) : (
        <>
          {current ? (
            <SectionCard
              title={t("ss.current", { date: date(current.effectiveFrom) })}
              icon={<ShieldCheck />}
            >
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <StatTile
                    tone="info"
                    icon={<UserRound />}
                    label={t("ss.employeeRate")}
                    value={pct(current.employeeRate, locale)}
                  />
                  <StatTile
                    tone="neutral"
                    icon={<Building2 />}
                    label={t("ss.employerRate")}
                    value={pct(current.employerRate, locale)}
                  />
                </div>
                <div className="flex items-start gap-2.5 rounded-2xl bg-surface-muted/70 p-3.5 type-body-sm text-fg-secondary">
                  <Lightbulb
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-warning"
                  />
                  <div className="space-y-1">
                    <p>
                      {t("ss.example", {
                        base: formatPay(EXAMPLE_BASE, locale),
                        employee: formatPay(ssShare(EXAMPLE_BASE, current.employeeRate), locale),
                        employer: formatPay(ssShare(EXAMPLE_BASE, current.employerRate), locale),
                      })}
                    </p>
                    <p className="type-caption text-fg-muted">{t("ss.baseHint")}</p>
                  </div>
                </div>
              </div>
            </SectionCard>
          ) : (
            <InfoBanner
              tone="warning"
              icon={<ShieldCheck />}
              title={t("ss.none")}
              description={t("ss.noneHint")}
            />
          )}

          <SectionCard
            title={t("ss.history")}
            icon={<History />}
          >
            {rates.history.length === 0 ? (
              <EmptyState title={t("ss.historyEmpty")} />
            ) : (
              <ul className="divide-y divide-table-divider rounded-card border border-border">
                {rates.history.map((rate) => (
                  <li
                    key={rate.id}
                    className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center sm:gap-6"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                        {t("ss.from", { date: date(rate.effectiveFrom) })}
                        {current?.id === rate.id && <span className="rounded-full bg-success/15 px-2 py-0.5 type-caption font-semibold text-success">{t("ss.inForce")}</span>}
                      </p>
                      {rate.notes && (
                        <p
                          dir="auto"
                          className="type-caption text-fg-muted"
                        >
                          {rate.notes}
                        </p>
                      )}
                    </div>
                    <span className="type-body-sm text-fg-secondary">
                      {t("ss.employeeRate")}: <span className="font-semibold tabular-nums text-fg">{pct(rate.employeeRate, locale)}</span>
                    </span>
                    <span className="type-body-sm text-fg-secondary">
                      {t("ss.employerRate")}: <span className="font-semibold tabular-nums text-fg">{pct(rate.employerRate, locale)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </>
      )}

      {adding && <AddRateSheet onOpenChange={setAdding} />}
    </section>
  );
}
