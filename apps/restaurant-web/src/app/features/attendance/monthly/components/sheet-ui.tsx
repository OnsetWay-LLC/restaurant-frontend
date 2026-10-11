import type {
  ReactNode,
} from "react";

import {
  ChevronRight,
  TriangleAlert,
  Undo2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Meter,
  StatusBadge,
} from "@onsetway/ui";

import {
  attendancePercent,
  formatDays,
  SHEET_TONE,
  sheetTab,
  type MonthlySheet,
} from "@onsetway/self-service";

import {
  formatMinutes,
} from "../../../../lib/calendar-day";

/*
 * ==========================================
 * MONTHLY SHEET — SHARED BITS
 * ==========================================
 */
function useSheetLocale() {
  return i18n.resolvedLanguage ?? "en";
}

/*
 * Draft · Sent back · Waiting for HR ·
 * Approved (locked).
 */
export function SheetStatusBadge({
  sheet,
}: {
  sheet: Pick<MonthlySheet, "status" | "rejectionReason">;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const tab =
    sheetTab(sheet);

  return (
    <StatusBadge status={SHEET_TONE[tab]}>
      {t(`tabs.${tab}`)}
    </StatusBadge>
  );
}

function Figure({
  label,
  value,
  hint,
  tone,
}: {
  label: ReactNode;
  value: ReactNode;
  /*
   * A second, smaller line (e.g. the minutes
   * under "12 days").
   */
  hint?: ReactNode;
  tone?: "warning" | "danger" | "success" | "info";
}) {
  const color =
    tone === "warning"
      ? "text-warning"
      : tone === "danger"
        ? "text-danger"
        : tone === "success"
          ? "text-success"
          : tone === "info"
            ? "text-info"
            : "text-fg";

  return (
    <span className="flex min-w-0 flex-col">
      <span className="truncate type-caption text-fg-muted">{label}</span>
      <span className={`whitespace-nowrap type-body-sm font-semibold tabular-nums ${color}`}>{value}</span>
      {hint && <span className="whitespace-nowrap type-caption tabular-nums text-fg-muted">{hint}</span>}
    </span>
  );
}

/*
 * The month in a few numbers: lateness,
 * absence, approved overtime, leave. A zero is
 * shown quietly, anything to look at in colour.
 */
export function SheetFigures({
  sheet,
}: {
  sheet: MonthlySheet;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const locale =
    useSheetLocale();

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
      <Figure
        label={t("figures.late")}
        value={sheet.lateDays > 0 ? t("figures.daysValue", { count: sheet.lateDays, days: formatDays(sheet.lateDays, locale) }) : "—"}
        hint={sheet.lateDays > 0 ? formatMinutes(sheet.late, locale) : undefined}
        tone={sheet.lateDays > 0 ? "warning" : undefined}
      />
      <Figure
        label={t("figures.absence")}
        value={sheet.absenceDays > 0 ? t("figures.daysValue", { count: sheet.absenceDays, days: formatDays(sheet.absenceDays, locale) }) : "—"}
        tone={sheet.absenceDays > 0 ? "danger" : undefined}
      />
      <Figure
        label={t("figures.overtime")}
        value={sheet.overtime > 0 ? formatMinutes(sheet.overtime, locale) : "—"}
        tone={sheet.overtime > 0 ? "success" : undefined}
      />
      <Figure
        label={t("figures.leave")}
        value={
          sheet.paidLeaveDays + sheet.unpaidLeaveDays > 0
            ? t("figures.daysValue", {
                count: sheet.paidLeaveDays + sheet.unpaidLeaveDays,
                days: formatDays(sheet.paidLeaveDays + sheet.unpaidLeaveDays, locale),
              })
            : "—"
        }
        tone={sheet.paidLeaveDays + sheet.unpaidLeaveDays > 0 ? "info" : undefined}
      />
    </div>
  );
}

/*
 * Days worked of days scheduled, as a bar.
 */
export function AttendanceBar({
  sheet,
}: {
  sheet: MonthlySheet;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const percent =
    attendancePercent(sheet);

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 type-caption">
        <span className="text-fg-muted">{t("figures.worked")}</span>
        <span className="font-semibold tabular-nums text-fg">
          {t("figures.workedValue", { worked: sheet.workedDays, scheduled: sheet.scheduledDays })}
        </span>
      </div>
      <Meter
        value={sheet.workedDays}
        max={Math.max(sheet.scheduledDays, 1)}
        label={t("figures.worked")}
        tone={percent >= 95 ? "success" : percent >= 80 ? "warning" : "danger"}
      />
    </div>
  );
}

/*
 * One employee's sheet in the list; the whole
 * row opens the sheet.
 */
export function SheetRow({
  sheet,
}: {
  sheet: MonthlySheet;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  return (
    <li>
      <Link
        to={`/attendance/monthly-sheets/${sheet.id}`}
        className="group grid gap-3 px-4 py-4 transition-colors hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring lg:grid-cols-[minmax(0,1fr)_minmax(0,10rem)_minmax(0,2fr)_auto] lg:items-center lg:gap-6"
      >
        <div className="min-w-0 space-y-1">
          <p className="flex flex-wrap items-center gap-2">
            <bdi className="truncate font-semibold text-fg group-hover:text-brand-primary">{sheet.employeeName}</bdi>
            <SheetStatusBadge sheet={sheet} />
          </p>
          <p className="type-caption text-fg-muted">
            <bdi>{sheet.employeeCode}</bdi>
          </p>
          {sheet.incompleteDays > 0 && sheet.status !== "approved" && (
            <p className="inline-flex items-center gap-1 type-caption font-medium text-warning">
              <TriangleAlert
                aria-hidden="true"
                className="size-3.5"
              />
              {t("row.incomplete", { count: sheet.incompleteDays })}
            </p>
          )}
          {sheet.status === "draft" && sheet.rejectionReason && (
            <p className="inline-flex items-start gap-1 type-caption text-danger">
              <Undo2
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0"
              />
              <span dir="auto">{t("row.returned", { reason: sheet.rejectionReason })}</span>
            </p>
          )}
        </div>

        <AttendanceBar sheet={sheet} />

        <SheetFigures sheet={sheet} />

        <ChevronRight
          aria-hidden="true"
          className="hidden size-5 text-fg-muted transition-transform group-hover:translate-x-0.5 lg:block rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
        />
      </Link>
    </li>
  );
}
