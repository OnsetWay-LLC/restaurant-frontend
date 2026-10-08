import {
  CalendarCheck2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  Skeleton,
} from "@onsetway/ui";

import {
  addDays,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useSummaries,
} from "@onsetway/self-service";

import {
  SummaryRow,
} from "../daily/DailyAttendancePage";

/*
 * ==========================================
 * EMPLOYEE — ATTENDANCE LOG (profile tab)
 * ==========================================
 *
 * GET /attendance/daily-summaries?employee_id=
 * (att.summary.view, v1.0 §11) — the last 30
 * days, with a link to the full daily screen
 * filtered on this employee.
 */
export function EmployeeAttendanceTab({
  employeeId,
}: {
  employeeId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const today =
    todayDay();

  const from =
    addDays(today, -29);

  const query =
    useSummaries({
      employeeId,
      from,
      to: today,
      page: 1,
      limit: 31,
    });

  const rows =
    [...(query.data?.items ?? [])].sort(
      (a, b) =>
        b.workDate.localeCompare(a.workDate),
    );

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">
          {t("profile.last30")}
        </p>
        <Link
          to={`/attendance/daily?employee=${employeeId}&from=${from}&to=${today}`}
          className="type-body-sm font-semibold text-brand-primary hover:underline"
        >
          {t("profile.openDaily")}
        </Link>
      </div>
      <div className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
        {query.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : query.isError ? (
          <ErrorState
            title={t("me.error")}
            onRetry={() => {
              void query.refetch();
            }}
            retryLabel={t("schedule.retry")}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={
              <CalendarCheck2
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("profile.empty")}
          />
        ) : (
          <ul className="divide-y divide-table-divider">
            {rows.map(
              (row) => (
                <SummaryRow
                  key={row.key}
                  row={row}
                  locale={locale}
                  showEmployee={false}
                />
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
