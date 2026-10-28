import {
  useState,
} from "react";

import {
  CalendarX2,
  ScanSearch,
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
  Switch,
  toast,
} from "@onsetway/ui";

import {
  ATT,
  formatDays,
  useAbsences,
  useVoidAbsence,
  type Absence,
} from "@onsetway/self-service";

import {
  addDays,
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useHrErrorToast,
} from "../../hr/use-hr-error-toast";

import {
  BranchFilter,
  DayRangeFields,
} from "../components/attendance-ui";

import {
  AbsenceRunSheet,
  VoidAbsenceDialog,
} from "./components/AbsenceSheets";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * ABSENCES — /attendance/absences
 * ==========================================
 *
 * GET /attendance/absences (att.summary.view):
 * who was absent, which day, what it cost (a
 * day off the balance, or off the salary).
 * Excused ones are struck through with the
 * reason ("Show excused").
 *
 * "Find absences" (att.absence.run) and
 * "Excuse" (att.absence.void).
 */
export function AbsencesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canRun =
    useCan(ATT.absenceRun);

  const canVoid =
    useCan(ATT.absenceVoid);

  const showError =
    useHrErrorToast();

  const today =
    todayDay();

  const list =
    useListUrlState([
      "branch",
      "from",
      "to",
      "voided",
    ]);

  const from =
    list.filters.from ?? addDays(today, -30);

  const to =
    list.filters.to ?? today;

  const query =
    useAbsences({
      branchId: list.filters.branch ?? undefined,
      dateFrom: from,
      dateTo: to,
      includeVoided: list.filters.voided === "1",
      page: list.page,
      limit: PAGE_SIZE,
    });

  const voidAbsence =
    useVoidAbsence();

  const [
    running,
    setRunning,
  ] =
    useState(false);

  const [
    voiding,
    setVoiding,
  ] =
    useState<Absence | null>(null);

  const rows =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(1, Math.ceil(total / PAGE_SIZE));

  const day = (value: string) =>
    formatDay(value, locale, { weekday: "long", day: "numeric", month: "short" });

  return (
    <>
      <ListPageTemplate
        title={t("absences.title")}
        description={t("absences.description")}
        total={query.data ? total : undefined}
        primaryAction={
          canRun ? (
            <Button onClick={() => setRunning(true)}>
              <ScanSearch
                aria-hidden="true"
                className="size-4"
              />
              {t("absences.runOpen")}
            </Button>
          ) : undefined
        }
        summary={
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) => list.setFilter("branch", next)}
            />
            <DayRangeFields
              from={from}
              to={to}
              onChange={(range) => list.setFilters({ from: range.from, to: range.to })}
            />
            <label className="flex min-h-10 items-center justify-between gap-3 rounded-input border border-border px-3">
              <span className="type-body-sm text-fg">{t("absences.showVoided")}</span>
              <Switch
                checked={list.filters.voided === "1"}
                onCheckedChange={(checked) => list.setFilter("voided", checked ? "1" : null)}
                aria-label={t("absences.showVoided")}
              />
            </label>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.branch || list.filters.from || list.filters.to || list.filters.voided)}
        onClearFilters={() => list.setFilters({ branch: null, from: null, to: null, voided: null })}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <CalendarX2
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("absences.empty"),
          description: canRun ? t("absences.emptyHint") : undefined,
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${row.voidedAt ? "opacity-60" : ""}`}
            >
              <div className="min-w-0">
                {row.employeeId ? (
                  <Link
                    to={`/hr/employees/${row.employeeId}?tab=leaves`}
                    className="font-semibold text-fg hover:text-brand-primary"
                  >
                    <bdi>{row.employeeName}</bdi>
                  </Link>
                ) : (
                  <p className="font-semibold text-fg"><bdi>{row.employeeName}</bdi></p>
                )}
                <p className={`type-body-sm text-fg-secondary ${row.voidedAt ? "line-through" : ""}`}>
                  {day(row.workDate)}
                </p>
                {row.voidedAt && row.voidReason && (
                  <p className="type-caption text-fg-muted">
                    {t("absences.excused", { reason: row.voidReason })}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {row.leaveDays > 0 && (
                  <span className="rounded-full bg-info/12 px-2.5 py-0.5 type-caption font-semibold text-info">
                    {t("absences.fromLeave", { count: row.leaveDays, days: formatDays(row.leaveDays, locale) })}
                  </span>
                )}
                {row.salaryDays > 0 && (
                  <span className="rounded-full bg-danger/12 px-2.5 py-0.5 type-caption font-semibold text-danger">
                    {t("absences.fromSalary", { count: row.salaryDays, days: formatDays(row.salaryDays, locale) })}
                  </span>
                )}
                {canVoid && !row.voidedAt && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setVoiding(row)}
                  >
                    {t("absences.void")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {running && (
        <AbsenceRunSheet onOpenChange={setRunning} />
      )}

      {voiding && (
        <VoidAbsenceDialog
          name={voiding.employeeName}
          day={day(voiding.workDate)}
          onVoid={async (reason) => {
            await voidAbsence.mutateAsync({ id: voiding.id, reason });
            toast.success(t("absences.voided"));
            setVoiding(null);
          }}
          onError={showError}
          onOpenChange={(open) => {
            if (!open) setVoiding(null);
          }}
        />
      )}
    </>
  );
}
