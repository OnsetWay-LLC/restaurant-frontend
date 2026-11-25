import {
  Archive,
  Lock,
  Snowflake,
  Undo2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  StatusBadge,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  BATCH_STATUS_STYLE,
} from "../batches/batch-logic";

import type {
  BatchStatus,
} from "../batches/batches.types";

import type {
  MovementType,
} from "../stock/stock.types";

import type {
  AnyStorageKind,
  WarehouseStatus,
  WarehouseType,
} from "../warehouses/warehouses.types";

import {
  MOVEMENT_STYLE,
  STORAGE_KIND_ICON,
  UNKNOWN_STYLE,
} from "./inventory-style";

import {
  isKnown,
  styleOf,
} from "../../../lib/style-of";

/*
 * Frozen reads as "cold" (info blue +
 * snowflake), active as green.
 */
export function WarehouseStatusBadge({
  status,
}: {
  status: WarehouseStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return status === "frozen" ? (
    <StatusBadge
      status="info"
      icon={<Snowflake />}
    >
      {t("warehouses.status.frozen")}
    </StatusBadge>
  ) : (
    <StatusBadge status="active">
      {t("warehouses.status.active")}
    </StatusBadge>
  );
}

export function WarehouseTypeBadge({
  type,
}: {
  type: WarehouseType;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <Badge variant={type === "parent" ? "primary" : type === "store" ? "success" : "neutral"}>
      {t(`warehouses.types.${type}.short`)}
    </Badge>
  );
}

/*
 * Made by the server (in transit / scrap):
 * read-only, never picked to move stock.
 */
export function SystemWarehouseBadge() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <StatusBadge
      status="inactive"
      icon={<Lock />}
    >
      {t("warehouses.system.badge")}
    </StatusBadge>
  );
}

/*
 * Icon + word: general, cold room, freezer,
 * kitchen prep (and the system kinds).
 */
export function StorageKindLabel({
  kind,
  className = "",
}: {
  kind: AnyStorageKind;
  className?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const Icon =
    STORAGE_KIND_ICON[kind] ?? UNKNOWN_STYLE.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 type-caption text-fg-secondary ${className}`}
    >
      <Icon
        aria-hidden="true"
        className="size-3.5 shrink-0"
      />
      {isKnown(STORAGE_KIND_ICON, kind) ? t(`warehouses.storage.${kind}.label`) : t("unknown.storage")}
    </span>
  );
}

/*
 * Active green; archived grey with a box
 * (kept for history, no new movements).
 */
export function ItemStatusBadge({
  status,
}: {
  status: "active" | "archived";
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return status === "archived" ? (
    <StatusBadge
      status="inactive"
      icon={<Archive />}
    >
      {t("items.status.archived")}
    </StatusBadge>
  ) : (
    <StatusBadge status="active">
      {t("items.status.active")}
    </StatusBadge>
  );
}

export function MovementTypeBadge({
  type,
  isReversal = false,
}: {
  type: MovementType;
  isReversal?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (isReversal) {
    return (
      <StatusBadge
        status="inactive"
        icon={<Undo2 />}
      >
        {t("movements.reversal")}
      </StatusBadge>
    );
  }

  /*
   * A movement type the screen doesn't know
   * yet: "Other movement", never a crash.
   */
  const style =
    styleOf(MOVEMENT_STYLE, type, UNKNOWN_STYLE);

  const Icon =
    style.icon;

  return (
    <StatusBadge
      status={style.status}
      icon={<Icon />}
    >
      {isKnown(MOVEMENT_STYLE, type) ? t(`movements.types.${type}.label`) : t("unknown.movement")}
    </StatusBadge>
  );
}

/*
 * Batch status (Batches v1.2 §5): colour +
 * icon + word, so it reads without colour.
 */
export function BatchStatusBadge({
  status,
}: {
  status: BatchStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const style =
    styleOf(BATCH_STATUS_STYLE, status, UNKNOWN_STYLE);

  const Icon =
    style.icon;

  return (
    <StatusBadge
      status={style.status}
      icon={<Icon />}
    >
      {isKnown(BATCH_STATUS_STYLE, status) ? t(`batches.status.${status}`) : t("unknown.status")}
    </StatusBadge>
  );
}

/*
 * "15 Oct 2026" + "in 14 days" / "today" /
 * "3 days ago" (days_to_expiry from the
 * server — the restaurant's calendar).
 */
export function ExpiryText({
  expiryDate,
  daysToExpiry,
  status,
  compact = false,
}: {
  expiryDate: string;
  daysToExpiry: number;
  status?: BatchStatus;
  compact?: boolean;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const tone =
    daysToExpiry < 0 ||
    status === "expired"
      ? "text-danger"
      : status === "near_expiry"
        ? "text-warning"
        : "text-fg-muted";

  const relative =
    daysToExpiry === 0
      ? t("batches.expiry.today")
      : daysToExpiry > 0
        ? t("batches.expiry.inDays", {
            count: daysToExpiry,
          })
        : t("batches.expiry.daysAgo", {
            count: -daysToExpiry,
          });

  return (
    <span className="block min-w-0">
      <span className="block type-body-sm font-medium text-fg">
        {formatDay(
          expiryDate,
          locale,
        )}
      </span>
      {!compact && (
        <span className={`block type-caption ${tone}`}>
          {relative}
        </span>
      )}
    </span>
  );
}