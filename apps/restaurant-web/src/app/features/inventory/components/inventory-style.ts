import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Building2,
  ChefHat,
  CircleDot,
  ClipboardCheck,
  CookingPot,
  MapPin,
  Store,
  Package,
  Refrigerator,
  SlidersHorizontal,
  Snowflake,
  Trash2,
  Truck,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import type {
  StatusBadgeStatus,
} from "@onsetway/ui";

import type {
  MovementType,
} from "../stock/stock.types";

import type {
  AnyStorageKind,
  WarehouseType,
} from "../warehouses/warehouses.types";

export const WAREHOUSE_TYPE_ICON: Record<WarehouseType, LucideIcon> = {
  parent: Building2,
  child: MapPin,
  store: Store,
};

/*
 * Storage kind (v1.5 §1.1): one icon each,
 * the two system kinds included.
 */
export const STORAGE_KIND_ICON: Record<AnyStorageKind, LucideIcon> = {
  general: Package,
  cold_storage: Refrigerator,
  freezer: Snowflake,
  kitchen_prep: ChefHat,
  in_transit: Truck,
  scrap: Trash2,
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
  production: { icon: CookingPot, status: "info" },
  supplier_return: { icon: Undo2, status: "warning" },
};

/*
 * A value the screen doesn't know yet (the
 * Backend added a type or status): calm grey
 * and a neutral dot, never a broken page.
 */
export const UNKNOWN_STYLE: { icon: LucideIcon; status: StatusBadgeStatus } = {
  icon: CircleDot,
  status: "inactive",
};