import {
  ArrowDownToLine,
  ArrowUpFromLine,
  CircleCheck,
  CircleX,
  FilePen,
  Undo2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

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

  const style =
    STATUS_STYLE[status];

  const Icon =
    style.icon;

  return (
    <StatusBadge
      status={style.status}
      icon={<Icon />}
    >
      {t(`vouchers.status.${status}`)}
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
