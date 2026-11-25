import {
  CircleCheck,
  CircleX,
  ClipboardList,
  Hourglass,
  ScanSearch,
  Snowflake,
  Undo2,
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

import {
  formatQty,
  isolate,
} from "../../inventory-format";

import type {
  VarianceTone,
} from "../count-logic";

import type {
  CountStatus,
  CountType,
} from "../counts.types";

const STATUS_STYLE: Record<
  CountStatus,
  { status: StatusBadgeStatus; icon: typeof ClipboardList }
> = {
  open: { status: "pending", icon: ClipboardList },
  pending_approval: { status: "warning", icon: Hourglass },
  posted: { status: "success", icon: CircleCheck },
  cancelled: { status: "inactive", icon: CircleX },
  reversed: { status: "inactive", icon: Undo2 },
};

/*
 * open amber (counting) · posted green ·
 * cancelled grey.
 */
export function CountStatusBadge({
  status,
}: {
  status: CountStatus;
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
      {isKnown(STATUS_STYLE, status) ? t(`counts.status.${status}`) : t("unknown.status")}
    </StatusBadge>
  );
}

/*
 * Full (freezes the warehouse ❄) · spot.
 */
export function CountTypeBadge({
  type,
}: {
  type: CountType;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return type === "full" ? (
    <StatusBadge
      status="info"
      icon={<Snowflake />}
    >
      {t("counts.type.full.label")}
    </StatusBadge>
  ) : (
    <StatusBadge
      status="inactive"
      icon={<ScanSearch />}
    >
      {t("counts.type.spot.label")}
    </StatusBadge>
  );
}

const TONE_CLASS: Record<VarianceTone, string> = {
  shortage: "bg-danger/10 text-danger",
  surplus: "bg-success/10 text-success",
  match: "bg-surface-muted text-fg-secondary",
};

/*
 * −1 red (shortage) · +2 green (surplus) ·
 * "matches" grey.
 */
export function VarianceChip({
  variance,
  tone,
  unit,
  locale,
}: {
  variance: number;
  tone: VarianceTone;
  unit: string;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 type-caption font-semibold tabular-nums ${TONE_CLASS[tone]}`}
    >
      {tone === "match"
        ? t("counts.variance.match")
        : isolate(
            `${formatQty(variance, locale, { signed: true })} ${unit}`,
          )}
    </span>
  );
}
