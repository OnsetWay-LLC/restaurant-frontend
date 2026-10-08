import type {
  ReactNode,
} from "react";

import {
  MapPin,
  Wifi,
  Wrench,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  formatBranchDateTime,
} from "@onsetway/app-kit";

import type {
  Punch,
} from "../attendance.types";

import {
  useBranchZone,
} from "../../zone-context";

import {
  DirectionBadge,
} from "./attendance-ui";

/*
 * ==========================================
 * PUNCH ROW
 * ==========================================
 *
 * One punch: direction, time in the branch's
 * zone, how it was checked (network, GPS +
 * distance, correction); replaced ones are
 * struck through. Used by the manager's
 * punches list and «My attendance».
 */
export function PunchRow({
  punch,
  locale,
  showEmployee = true,
  action,
}: {
  punch: Punch;
  locale: string;
  showEmployee?: boolean;
  action?: ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const zone =
    useBranchZone(punch.branchId);

  const how =
    punch.method === "correction" || punch.verifiedBy === "correction"
      ? { icon: <Wrench aria-hidden="true" className="size-3.5" />, text: t("punches.how.correction") }
      : punch.verifiedBy === "gps"
        ? {
            icon: <MapPin aria-hidden="true" className="size-3.5" />,
            text: punch.distance !== null ? t("punches.how.gpsDistance", { meters: Math.round(punch.distance) }) : t("punches.how.gps"),
          }
        : punch.verifiedBy === "ip_and_gps"
          ? { icon: <MapPin aria-hidden="true" className="size-3.5" />, text: t("punches.how.both") }
          : { icon: <Wifi aria-hidden="true" className="size-3.5" />, text: t("punches.how.ip") };

  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
        punch.voided
          ? "opacity-60"
          : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <DirectionBadge direction={punch.direction} />
        <div className="min-w-0">
          {showEmployee && punch.employeeName && (
            <Link
              to={`/hr/employees/${punch.employeeId}?tab=attendance`}
              className="block truncate font-semibold text-fg hover:text-brand-primary"
            >
              {punch.employeeName}
            </Link>
          )}
          <p
            className={`type-body-sm text-fg-secondary ${
              punch.voided
                ? "line-through"
                : ""
            }`}
          >
            {formatBranchDateTime(punch.at, zone, locale)}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1 type-caption text-fg-secondary">
          {how.icon}
          {how.text}
        </span>
        {punch.voided && (
          <span className="type-caption font-semibold text-fg-muted">
            {t("punches.voided")}
          </span>
        )}
        {action}
      </div>
    </li>
  );
}
