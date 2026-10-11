import {
  useState,
} from "react";

import {
  Gift,
  Plus,
  Scale,
  TrendingDown,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  DISC,
  DisciplineCard,
  formatDays,
  useDisciplineList,
  type Discipline,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../../lib/calendar-day";

import {
  DisciplineDetailSheet,
} from "./DisciplineDetailSheet";

import {
  DisciplineFormSheet,
} from "./DisciplineFormSheet";

import {
  useDisciplineDecisions,
} from "./use-discipline-decisions";

const LIMIT = 50;

/*
 * Approved this year, by kind (amounts and
 * days are kept apart: days become money only
 * at payroll).
 */
function yearTotals(rows: readonly Discipline[], year: string) {
  const approved = rows.filter((row) => row.status === "approved" && row.period.startsWith(year));
  const sum = (type: Discipline["type"], key: "amount" | "days") =>
    approved.filter((row) => row.type === type).reduce((total, row) => total + (row[key] ?? 0), 0);

  return {
    incentives: approved.filter((row) => row.type === "incentive").length,
    penalties: approved.filter((row) => row.type === "penalty").length,
    bonusAmount: sum("incentive", "amount"),
    bonusDays: sum("incentive", "days"),
    deductionAmount: sum("penalty", "amount"),
    deductionDays: sum("penalty", "days"),
  };
}

/*
 * ==========================================
 * ONE EMPLOYEE'S PENALTIES & INCENTIVES
 * ==========================================
 *
 * The employee file's tab: GET /hr/
 * disciplinary-actions?employee_id (newest
 * first), this year's approved totals, "Record"
 * with the employee already chosen, and the
 * same approve / reject / withdraw buttons as
 * the list.
 */
export function EmployeeDisciplinePanel({
  employeeId,
  employeeName,
}: {
  employeeId: string;
  employeeName: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canCreate =
    useCan(DISC.create);

  const query =
    useDisciplineList({
      employeeId,
      page: 1,
      limit: LIMIT,
    });

  const decisions =
    useDisciplineDecisions();

  const [
    recording,
    setRecording,
  ] =
    useState(false);

  const [
    opened,
    setOpened,
  ] =
    useState<string | null>(null);

  const year =
    todayDay().slice(0, 4);

  const rows =
    query.data?.items ?? [];

  const totals =
    yearTotals(rows, year);

  const number = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }).format(value);

  const valueText = (amount: number, days: number) =>
    [
      amount > 0 ? number(amount) : null,
      days > 0 ? t("card.days", { count: days, days: formatDays(days, locale) }) : null,
    ]
      .filter(Boolean)
      .join(" + ") || "—";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">
          {t("profile.description", { year })}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/hr/disciplinary-actions?status=approved`}
            className="type-body-sm font-semibold text-brand-primary hover:underline"
          >
            {t("profile.openList")}
          </Link>
          {canCreate && (
            <Button
              size="sm"
              onClick={() => setRecording(true)}
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("list.record")}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          tone="success"
          icon={<Gift />}
          label={t("profile.incentives", { count: totals.incentives })}
          value={valueText(totals.bonusAmount, totals.bonusDays)}
        />
        <StatTile
          tone="danger"
          icon={<TrendingDown />}
          label={t("profile.penalties", { count: totals.penalties })}
          value={valueText(totals.deductionAmount, totals.deductionDays)}
        />
      </div>

      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("profile.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("profile.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={
            <Scale
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("profile.empty")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((row) => (
            <DisciplineCard
              key={row.id}
              row={row}
              onOpen={() => setOpened(row.id)}
              actions={decisions.actionsFor(row)}
            />
          ))}
        </ul>
      )}

      {decisions.dialogs}

      {recording && (
        <DisciplineFormSheet
          employee={{ id: employeeId, name: employeeName }}
          onOpenChange={setRecording}
        />
      )}

      {opened && (
        <DisciplineDetailSheet
          id={opened}
          onOpenChange={(open) => {
            if (!open) setOpened(null);
          }}
        />
      )}
    </div>
  );
}
