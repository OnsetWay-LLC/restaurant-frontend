import type {
  ReactNode,
} from "react";

import {
  ArrowLeftRight,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useLinkedItem,
} from "@onsetway/ui";

import {
  formatBranchDateTime,
  formatDay,
} from "@onsetway/app-kit";

import type {
  Correction,
} from "../attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

import {
  DecisionBadge,
  DirectionBadge,
} from "./attendance-ui";

/*
 * ==========================================
 * CORRECTION ROW
 * ==========================================
 *
 * One correction request: the day, add or
 * replace, the time asked for, the reason,
 * its status and why it was rejected. Used by
 * the manager's list and «My attendance».
 */
export function CorrectionRow({
  row,
  locale,
  actions,
  showEmployee = true,
  linked = false,
}: {
  row: Correction;
  locale: string;
  actions?: ReactNode;
  showEmployee?: boolean;
  /*
   * Opened from a notification: scrolled to and
   * highlighted.
   */
  linked?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const zone =
    useBranchZone(row.branchId);

  const mark =
    useLinkedItem(linked);

  return (
    <li
      ref={mark.ref}
      className={`grid gap-3 px-4 py-3.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto] lg:items-center lg:gap-6 ${mark.className}`}
    >
      <div className="min-w-0 space-y-1">
        {showEmployee && (
          <Link
            to={`/hr/employees/${row.employeeId}?tab=attendance`}
            className="block truncate font-semibold text-fg hover:text-brand-primary"
          >
            {row.employeeName}
          </Link>
        )}
        <p className="type-body-sm text-fg-secondary">
          {formatDay(row.workDate, locale, {
            weekday: "long",
            day: "numeric",
            month: "short",
          })}
        </p>
        <DecisionBadge status={row.status} />
      </div>
      <div className="space-y-1.5">
        <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
          {row.checkInId ? (
            <span className="inline-flex items-center gap-1 text-fg-secondary">
              <ArrowLeftRight
                aria-hidden="true"
                className="size-3.5"
              />
              {t("corrections.replace")}
            </span>
          ) : (
            <span className="text-fg-secondary">
              {t("corrections.add")}
            </span>
          )}
          <DirectionBadge direction={row.direction} />
          <span className="font-semibold">
            {formatBranchDateTime(row.requestedTime, zone, locale)}
          </span>
        </p>
        <p
          dir="auto"
          className="type-body-sm text-fg-secondary"
        >
          {row.reason}
        </p>
        {row.status === "rejected" && row.rejectionReason && (
          <p className="type-caption text-danger">
            {t("corrections.rejectedBecause", {
              reason: row.rejectionReason,
            })}
          </p>
        )}
      </div>
      <div className="lg:justify-self-end">
        {actions}
      </div>
    </li>
  );
}
