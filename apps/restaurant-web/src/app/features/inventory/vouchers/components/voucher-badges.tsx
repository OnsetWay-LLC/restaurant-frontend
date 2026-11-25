import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleCheck,
  CircleX,
  FilePen,
  Hourglass,
  Undo2,
  Zap,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  isKnown,
  styleOf,
} from "../../../../lib/style-of";

import {
  UNKNOWN_STYLE,
} from "../../components/inventory-style";

import {
  StatusBadge,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import type {
  VoucherDirection,
  VoucherStatus,
} from "../vouchers.types";

const STATUS_STYLE: Record<
  VoucherStatus,
  { status: StatusBadgeStatus; icon: typeof FilePen }
> = {
  draft: { status: "pending", icon: FilePen },
  pending_approval: { status: "warning", icon: Hourglass },
  posted: { status: "success", icon: CircleCheck },
  cancelled: { status: "inactive", icon: CircleX },
  reversed: { status: "warning", icon: Undo2 },
};

/*
 * draft amber (nothing moved yet) · posted
 * green · cancelled grey · reversed orange.
 */
export function VoucherStatusBadge({
  status,
}: {
  status: VoucherStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  // A status the screen doesn't know yet: calm grey, never a crash.
  const style =
    styleOf(STATUS_STYLE, status, UNKNOWN_STYLE);

  const Icon =
    style.icon;

  return (
    <StatusBadge
      status={style.status}
      icon={<Icon />}
    >
      {isKnown(STATUS_STYLE, status) ? t(`vouchers.status.${status}`) : t("unknown.status")}
    </StatusBadge>
  );
}

/*
 * 2026-11-19 `is_automatic`: made by the
 * system for a direct stock movement (issue,
 * waste, adjustment, opening). Such vouchers
 * have no reference number — that's normal.
 */
export function VoucherAutomaticBadge() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <StatusBadge
      status="info"
      icon={<Zap />}
    >
      {t("vouchers.automatic.badge")}
    </StatusBadge>
  );
}

/*
 * In ↓ green · out ↑ amber (same colours as
 * receive / issue movements).
 */
export function VoucherDirectionBadge({
  direction,
}: {
  direction: VoucherDirection;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return direction === "in" ? (
    <StatusBadge
      status="success"
      icon={<ArrowDownToLine />}
    >
      {t("vouchers.direction.in")}
    </StatusBadge>
  ) : (
    <StatusBadge
      status="warning"
      icon={<ArrowUpFromLine />}
    >
      {t("vouchers.direction.out")}
    </StatusBadge>
  );
}
