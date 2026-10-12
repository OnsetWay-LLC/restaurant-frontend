import type {
  ReactNode,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "@onsetway/ui";

import {
  formatBranchTime,
  formatDay,
  formatMinutes,
} from "@onsetway/app-kit";

import type {
  DailySummary,
} from "../attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

import {
  FlagBadges,
} from "./attendance-ui";

/*
 * ==========================================
 * ONE DAY OF ATTENDANCE
 * ==========================================
 *
 * The day, planned vs actual times, net /
 * standard, late, early leave, overtime and
 * flags. Used by the manager screens (daily,
 * the employee's file, the monthly sheet) and
 * the employee's own monthly sheet.
 *
 * `employee`: the name line (e.g. a link to
 * their file) on lists of many employees.
 */
export function DaySummaryRow({
  row,
  locale,
  employee,
}: {
  row: DailySummary;
  locale: string;
  employee?: ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const zone =
    useBranchZone(row.branchId);

  const time = (iso: string | null) =>
    formatBranchTime(iso, zone, locale);

  return (
    <li className="grid gap-3 px-4 py-3.5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1.4fr)] lg:items-center lg:gap-6">
      <div className="min-w-0 space-y-1">
        {employee}
        <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg-secondary">
          {formatDay(row.workDate, locale, {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
          {row.dayType !== "normal_day" && (
            <StatusBadge status="info">
              {t(`dayTypes.${row.dayType}`)}
            </StatusBadge>
          )}
        </p>
      </div>

      <div className="type-body-sm text-fg-secondary">
        <p>
          {row.plannedStart
            ? t("daily.planned", {
                from: time(row.plannedStart),
                to: time(row.plannedEnd),
              })
            : t("daily.noShift")}
        </p>
        <p className="font-medium text-fg">
          {t("daily.actual", {
            from: time(row.firstIn),
            to: time(row.lastOut),
          })}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 lg:justify-end">
        <Metric
          label={t("daily.net")}
          value={`${formatMinutes(row.net, locale)} / ${formatMinutes(row.standard, locale)}`}
        />
        {row.late > 0 && (
          <Metric
            label={t("daily.late")}
            value={formatMinutes(row.late, locale)}
            tone="warning"
          />
        )}
        {row.earlyLeave > 0 && (
          <Metric
            label={t("daily.earlyLeave")}
            value={formatMinutes(row.earlyLeave, locale)}
            tone="warning"
          />
        )}
        {row.overtime > 0 && (
          <Metric
            label={t("daily.overtime")}
            value={formatMinutes(row.overtime, locale)}
            tone="success"
          />
        )}
        <FlagBadges flags={row.flags} />
      </div>
    </li>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warning" | "success";
}) {
  return (
    <span className="type-caption text-fg-secondary">
      {label}{" "}
      <span
        className={`font-semibold tabular-nums ${
          tone === "warning"
            ? "text-warning"
            : tone === "success"
              ? "text-success"
              : "text-fg"
        }`}
      >
        {value}
      </span>
    </span>
  );
}
