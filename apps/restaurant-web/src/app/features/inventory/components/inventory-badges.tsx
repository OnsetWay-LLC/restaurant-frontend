import {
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

import type {
  MovementType,
} from "../stock/stock.types";

import type {
  WarehouseStatus,
  WarehouseType,
} from "../warehouses/warehouses.types";

import {
  MOVEMENT_STYLE,
} from "./inventory-style";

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
    <Badge variant={type === "parent" ? "primary" : "neutral"}>
      {t(`warehouses.types.${type}.short`)}
    </Badge>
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

  const style =
    MOVEMENT_STYLE[type];

  const Icon =
    style.icon;

  return (
    <StatusBadge
      status={style.status}
      icon={<Icon />}
    >
      {t(`movements.types.${type}.label`)}
    </StatusBadge>
  );
}
