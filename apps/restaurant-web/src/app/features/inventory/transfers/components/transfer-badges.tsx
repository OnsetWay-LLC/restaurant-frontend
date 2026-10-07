import {
  ArrowLeft,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Clock,
  FilePen,
  Hourglass,
  PackageCheck,
  Truck,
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
  TransferStatus,
} from "../transfers.types";

const STATUS_STYLE: Record<
  TransferStatus,
  { status: StatusBadgeStatus; icon: typeof FilePen }
> = {
  draft: { status: "inactive", icon: FilePen },
  pending_approval: { status: "pending", icon: Hourglass },
  approved: { status: "info", icon: ClipboardCheck },
  in_transit: { status: "warning", icon: Truck },
  received: { status: "active", icon: PackageCheck },
  closed: { status: "success", icon: CircleCheck },
  cancelled: { status: "inactive", icon: CircleX },
  reversed: { status: "error", icon: Undo2 },
};

/*
 * draft grey · waiting amber · approved blue
 * · on the road orange · received / closed
 * green · cancelled grey · reversed red.
 */
export function TransferStatusBadge({
  status,
}: {
  status: TransferStatus;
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
      {t(`transfers.status.${status}`)}
    </StatusBadge>
  );
}

/*
 * In transit > 24 h or past the expected
 * arrival (§4.9): red.
 */
export function OverdueBadge() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <StatusBadge
      status="error"
      icon={<Clock />}
    >
      {t("transfers.overdue")}
    </StatusBadge>
  );
}

/*
 * Central store ← → Abdoun store (the arrow
 * follows the reading direction).
 */
export function TransferRoute({
  from,
  to,
  className = "",
}: {
  from: string;
  to: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex min-w-0 flex-wrap items-center gap-1.5 ${className}`}>
      <span className="truncate">
        {from}
      </span>
      <ArrowLeft
        aria-hidden="true"
        className="size-3.5 shrink-0 text-brand-primary ltr:rotate-180"
      />
      <span className="truncate">
        {to}
      </span>
    </span>
  );
}
