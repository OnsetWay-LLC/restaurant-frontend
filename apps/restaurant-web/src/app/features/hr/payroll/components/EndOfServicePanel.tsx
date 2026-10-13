import {
  useState,
} from "react";

import {
  Award,
  CalendarClock,
  CalendarRange,
  Calculator,
  Coins,
  Hourglass,
  Settings2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  formatPay,
  PAY,
  usePayLocale,
  useEndOfService,
} from "@onsetway/self-service";

import {
  formatDay,
} from "../../../../lib/calendar-day";

/*
 * ==========================================
 * END OF SERVICE (employee file tab)
 * ==========================================
 *
 * GET /hr/employees/:id/end-of-service?as_of=
 * (hr.payroll.view, v1.2 §3): what the
 * employee would be owed on a date — by
 * default the end of service, or today.
 *
 * Service (years, months, days), the basis and
 * its day value, the years counted and the
 * amount; under the minimum service: "not
 * owed" and why. The formula is spelled out
 * with the employee's numbers.
 *
 * A calculation only: nothing is paid or
 * posted from here (project decision).
 */
export function EndOfServicePanel({
  employeeId,
}: {
  employeeId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    usePayLocale();

  const canSettings =
    useCan(PAY.settings);

  const [
    asOf,
    setAsOf,
  ] =
    useState("");

  const query =
    useEndOfService(employeeId, asOf);

  const eos =
    query.data;

  const money = (value: number) =>
    formatPay(value, locale, eos?.currency);

  const number = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 4 }).format(value);

  const date = (day: string) =>
    formatDay(day, locale, { day: "numeric", month: "long", year: "numeric" });

  const badDate =
    query.isError && toApiError(query.error).code === "INVALID_END_DATE";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-56">
          <FormField
            id="eos-as-of"
            label={t("eos.asOf")}
            description={t("eos.asOfHint")}
          >
            <Input
              id="eos-as-of"
              type="date"
              value={asOf}
              onChange={(event) => setAsOf(event.target.value)}
            />
          </FormField>
        </div>
        {canSettings && (
          <Link
            to="/settings/payroll"
            className="inline-flex items-center gap-1 type-body-sm font-semibold text-brand-primary hover:underline"
          >
            <Settings2
              aria-hidden="true"
              className="size-4"
            />
            {t("eos.settings")}
          </Link>
        )}
      </div>

      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : badDate ? (
        <InfoBanner
          tone="warning"
          icon={<CalendarClock />}
          title={tErrors("server.INVALID_END_DATE")}
        />
      ) : query.isError || !eos ? (
        <ErrorState
          title={t("eos.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("eos.retry")}
        />
      ) : (
        <>
          <InfoBanner
            tone={eos.entitled ? "success" : "warning"}
            icon={<Award />}
            title={eos.entitled ? t("eos.owed", { amount: money(eos.amount), date: date(eos.endDate) }) : t("eos.notOwed")}
            description={eos.entitled ? t("eos.calcOnly") : t("eos.notOwedHint", { count: eos.minServiceMonths, months: eos.serviceMonths })}
          />

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatTile
              tone="neutral"
              icon={<CalendarRange />}
              label={t("eos.service")}
              value={t("eos.serviceValue", { years: number(eos.serviceYears), months: eos.serviceMonths, days: eos.serviceDays })}
            />
            <StatTile
              tone="neutral"
              icon={<Coins />}
              label={t(`eos.basis.${eos.basis}`)}
              value={money(eos.basisAmount)}
            />
            <StatTile
              tone="info"
              icon={<Hourglass />}
              label={t("eos.counted")}
              value={number(eos.countedYears)}
            />
            <StatTile
              tone={eos.entitled ? "success" : "warning"}
              icon={<Award />}
              label={t("eos.amount")}
              value={money(eos.amount)}
            />
          </div>

          <SectionCard
            title={t("eos.howTitle")}
            icon={<Calculator />}
          >
            <dl className="grid gap-3 type-body-sm sm:grid-cols-2">
              <div>
                <dt className="type-caption text-fg-muted">{t("eos.dates")}</dt>
                <dd className="text-fg">{t("eos.datesValue", { from: date(eos.hireDate), to: date(eos.endDate) })}</dd>
              </div>
              <div>
                <dt className="type-caption text-fg-muted">{t("eos.salaryParts")}</dt>
                <dd className="text-fg">{t("eos.salaryPartsValue", { base: money(eos.baseSalary), allowances: money(eos.allowances) })}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="type-caption text-fg-muted">{t("eos.formula")}</dt>
                <dd className="tabular-nums text-fg">
                  {t("eos.formulaValue", {
                    day: money(eos.dayValue),
                    days: number(eos.daysPerYear),
                    years: number(eos.countedYears),
                    amount: money(eos.amount),
                  })}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="type-caption text-fg-muted">{t("eos.rules")}</dt>
                <dd className="text-fg-secondary">
                  {t(eos.prorate ? "eos.rulesProrate" : "eos.rulesWhole", { count: eos.minServiceMonths })}
                </dd>
              </div>
            </dl>
          </SectionCard>
        </>
      )}
    </div>
  );
}
