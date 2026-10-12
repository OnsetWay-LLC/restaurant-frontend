import type {
  ReactNode,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  AlarmClock,
  CalendarClock,
  CalendarHeart,
  CalendarX2,
  Clock3,
  LogOut,
  Timer,
  TriangleAlert,
} from "lucide-react";

import {
  Meter,
  StatTile,
  StatusBadge,
} from "@onsetway/ui";

import {
  formatMinutes,
} from "@onsetway/app-kit";

import {
  formatDays,
} from "../../leaves/leave-logic";

import {
  attendancePercent,
  SHEET_TONE,
  sheetTab,
} from "../monthly-logic";

import type {
  MonthlySheet,
} from "../monthly.types";

/*
 * ==========================================
 * MONTHLY SHEET — SHARED BITS
 * ==========================================
 *
 * The manager screens and the employee's own
 * sheet («My account») show a month the same way.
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
 * Every figure of the month as tiles: net
 * hours, lateness, early leave, absence,
 * approved overtime (and what it counts as),
 * leave, short leave, missing punches.
 */
export function SheetStats({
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

  const minutes = (value: number) =>
    formatMinutes(value, locale);

  const daysText = (value: number) =>
    t("figures.daysValue", { count: value, days: formatDays(value, locale) });

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <StatTile
        tone="success"
        icon={<Clock3 />}
        label={t("stats.net")}
        value={minutes(sheet.net)}
      />
      <StatTile
        tone={sheet.lateDays > 0 ? "warning" : "neutral"}
        icon={<AlarmClock />}
        label={t("stats.late")}
        value={sheet.lateDays > 0 ? t("figures.lateValue", { count: sheet.lateDays, minutes: minutes(sheet.late) }) : "—"}
      />
      <StatTile
        tone={sheet.earlyLeave > 0 ? "warning" : "neutral"}
        icon={<LogOut />}
        label={t("stats.earlyLeave")}
        value={sheet.earlyLeave > 0 ? minutes(sheet.earlyLeave) : "—"}
      />
      <StatTile
        tone={sheet.absenceDays > 0 ? "danger" : "neutral"}
        icon={<CalendarX2 />}
        label={t("stats.absence")}
        value={sheet.absenceDays > 0 ? daysText(sheet.absenceDays) : "—"}
      />
      <StatTile
        tone={sheet.overtime > 0 ? "info" : "neutral"}
        icon={<Timer />}
        label={t("stats.overtime")}
        value={
          sheet.overtime > 0
            ? t("stats.overtimeValue", { time: minutes(sheet.overtime), weighted: minutes(Math.round(sheet.overtimeWeighted)) })
            : "—"
        }
      />
      <StatTile
        tone={sheet.paidLeaveDays + sheet.unpaidLeaveDays > 0 ? "info" : "neutral"}
        icon={<CalendarHeart />}
        label={t("stats.leave")}
        value={t("stats.leaveValue", { paid: formatDays(sheet.paidLeaveDays, locale), unpaid: formatDays(sheet.unpaidLeaveDays, locale) })}
      />
      <StatTile
        tone="neutral"
        icon={<CalendarClock />}
        label={t("stats.shortLeave")}
        value={sheet.shortLeave > 0 ? minutes(sheet.shortLeave) : "—"}
      />
      <StatTile
        tone={sheet.incompleteDays > 0 ? "warning" : "neutral"}
        icon={<TriangleAlert />}
        label={t("stats.incomplete")}
        value={sheet.incompleteDays > 0 ? daysText(sheet.incompleteDays) : "—"}
      />
    </div>
  );
}
