import {
  useState,
} from "react";

import {
  ChevronRight,
  FileSpreadsheet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Skeleton,
} from "@onsetway/ui";

import {
  previousPeriod,
  useSheets,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../../lib/calendar-day";

import {
  monthName,
} from "./month-name";

import {
  AttendanceBar,
  SheetFigures,
  SheetStatusBadge,
} from "./sheet-ui";

/*
 * ==========================================
 * ONE EMPLOYEE'S MONTHLY SHEET
 * ==========================================
 *
 * The employee file's tab. The list needs a
 * month (GET /attendance/monthly-sheets?
 * period&employee_id): pick one (last month by
 * default) and see that month's sheet, with a
 * link to its full page.
 */
export function EmployeeMonthlyPanel({
  employeeId,
}: {
  employeeId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const today =
    todayDay();

  const [
    period,
    setPeriod,
  ] =
    useState(() => previousPeriod(today));

  const query =
    useSheets({
      period,
      employeeId,
    });

  const sheet =
    query.data?.[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-56">
          <FormField
            id="employee-sheet-period"
            label={t("list.period")}
          >
            <Input
              id="employee-sheet-period"
              type="month"
              max={today.slice(0, 7)}
              value={period}
              onChange={(event) => {
                if (event.target.value) setPeriod(event.target.value);
              }}
            />
          </FormField>
        </div>
        <Link
          to={`/attendance/monthly-sheets?period=${period}`}
          className="type-body-sm font-semibold text-brand-primary hover:underline"
        >
          {t("profile.openList")}
        </Link>
      </div>

      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("profile.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("profile.retry")}
        />
      ) : !sheet ? (
        <EmptyState
          icon={
            <FileSpreadsheet
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("profile.empty", { month: monthName(period) })}
          description={t("profile.emptyHint")}
        />
      ) : (
        <Link
          to={`/attendance/monthly-sheets/${sheet.id}`}
          className="group block space-y-4 rounded-card border border-border bg-surface p-5 shadow-xs transition-colors hover:border-brand-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring dark:shadow-none"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
              {t("detail.subtitle", { month: monthName(sheet.period) })}
              <SheetStatusBadge sheet={sheet} />
            </p>
            <span className="inline-flex items-center gap-1 type-body-sm font-semibold text-brand-primary">
              {t("profile.open")}
              <ChevronRight
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
            </span>
          </div>
          <AttendanceBar sheet={sheet} />
          <SheetFigures sheet={sheet} />
        </Link>
      )}
    </div>
  );
}
