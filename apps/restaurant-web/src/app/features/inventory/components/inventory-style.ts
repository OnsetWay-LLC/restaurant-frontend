import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Building2,
  ClipboardCheck,
  MapPin,
  SlidersHorizontal,
  Trash2,
  type LucideIcon,
} from "lucide-react";

import type {
  StatusBadgeStatus,
} from "@onsetway/ui";

import type {
  MovementType,
} from "../stock/stock.types";

import type {
  WarehouseType,
} from "../warehouses/warehouses.types";

export const WAREHOUSE_TYPE_ICON: Record<WarehouseType, LucideIcon> = {
  parent: Building2,
  child: MapPin,
};

/*
 * One colour + icon per movement type,
 * everywhere:
 *   receive     ↓ green   (stock in)
 *   issue       ↑ amber   (used)
 *   waste       🗑 red     (lost)
 *   adjustment  ⇅ blue    (correction)
 *   transfer    ⇄ grey
 *   count       ✓ grey
 */
export const MOVEMENT_STYLE: Record<
  MovementType,
  { icon: LucideIcon; status: StatusBadgeStatus }
> = {
  receive: { icon: ArrowDownToLine, status: "success" },
  issue: { icon: ArrowUpFromLine, status: "warning" },
  waste: { icon: Trash2, status: "error" },
  adjustment: { icon: SlidersHorizontal, status: "info" },
  transfer: { icon: ArrowLeftRight, status: "inactive" },
  count: { icon: ClipboardCheck, status: "inactive" },
};
