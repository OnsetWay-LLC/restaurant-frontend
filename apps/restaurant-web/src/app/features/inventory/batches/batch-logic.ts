import {
  receiveKindOf,
} from "../stock/stock.types";

import {
  CircleCheck,
  CircleSlash,
  Clock3,
  Lock,
  PackageX,
  type LucideIcon,
} from "lucide-react";

import type {
  StatusBadgeStatus,
} from "@onsetway/ui";

import {
  randomCode,
} from "../../../lib/random-code";

import {
  parseQty,
} from "../inventory-format";

import type {
  CreatableMovementType,
} from "../stock/stock.types";

import type {
  BatchDetail,
  BatchDetailDto,
  BatchPage,
  BatchPageDto,
  BatchRow,
  BatchRowDto,
  BatchStatus,
  InventorySettings,
  InventorySettingsDto,
} from "./batches.types";

export function mapBatchRow(dto: BatchRowDto): BatchRow {
  return {
    key: `${dto.batch_id}:${dto.warehouse_id}`,
    batchId: dto.batch_id,
    itemId: dto.item_id,
    sku: dto.sku ?? null,
    itemName: dto.item_name,
    baseUomId: dto.base_uom_id,
    batchNo: dto.batch_no,
    supplierRef: dto.supplier_batch_ref ?? null,
    expiryDate: dto.expiry_date,
    receivedAt: dto.received_at,
    qtyReceived: dto.qty_received,
    isBlocked: Boolean(dto.is_blocked),
    blockedReason: dto.blocked_reason ?? null,
    warehouseId: dto.warehouse_id,
    branchId: dto.branch_id ?? null,
    qtyOnHand: dto.qty_on_hand,
    daysToExpiry: dto.days_to_expiry,
    status: dto.status,
  };
}

export function mapBatchPage(dto: BatchPageDto): BatchPage {
  return {
    items: dto.items.map(mapBatchRow),
    total: dto.total,
    today: dto.today,
    nearExpiryAlertDays: dto.near_expiry_alert_days,
  };
}

export function mapBatchDetail(dto: BatchDetailDto): BatchDetail {
  return {
    id: dto.id,
    itemId: dto.item_id,
    batchNo: dto.batch_no,
    supplierRef: dto.supplier_batch_ref ?? null,
    expiryDate: dto.expiry_date,
    receivedAt: dto.received_at,
    qtyReceived: dto.qty_received,
    unitCost: dto.unit_cost ?? null,
    sourceType: dto.source_type,
    receiveKind: receiveKindOf(dto.receive_kind),
    supplierId: dto.supplier_id ?? null,
    supplierName: dto.supplier_name ?? null,
    isBlocked: Boolean(dto.is_blocked),
    blockedReason: dto.blocked_reason ?? null,
    blockedAt: dto.blocked_at ?? null,
    sku: dto.sku ?? null,
    itemName: dto.item_name,
    baseUomId: dto.base_uom_id,
    qtyOnHand: dto.qty_on_hand,
    daysToExpiry: dto.days_to_expiry,
    status: dto.status,
    warehouses: (dto.warehouses ?? []).map((row) => ({
      warehouseId: row.warehouse_id,
      branchId: row.branch_id ?? null,
      qtyOnHand: row.qty_on_hand,
    })),
  };
}

export function mapInventorySettings(dto: InventorySettingsDto): InventorySettings {
  return {
    allowNegativeStock: Boolean(dto.allow_negative_stock),
    nearExpiryAlertDays: dto.near_expiry_alert_days,
    updatedAt: dto.updated_at ?? null,
    supplyLinkMode: dto.supply_link_mode ?? null,
    autoVoucherForMovements: dto.auto_voucher_for_movements !== false,
  };
}

/*
 * ==========================================
 * STATUS LOOK (§5 table)
 * ==========================================
 *
 *   active       green   ✓
 *   near_expiry  amber   clock
 *   expired      red     ⊘
 *   depleted     grey    empty box
 *   blocked      locked  lock
 */
export const BATCH_STATUS_STYLE: Record<
  BatchStatus,
  { icon: LucideIcon; status: StatusBadgeStatus }
> = {
  active: { icon: CircleCheck, status: "success" },
  near_expiry: { icon: Clock3, status: "warning" },
  expired: { icon: CircleSlash, status: "error" },
  depleted: { icon: PackageX, status: "inactive" },
  blocked: { icon: Lock, status: "locked" },
};

/*
 * ==========================================
 * A NEW BATCH NUMBER
 * ==========================================
 *
 * People rarely have one at hand, and the
 * Backend requires it on every receipt (§2).
 * We suggest one they can change:
 *   B-261004-7K2  (date + 3 random)
 */
export function suggestBatchNo(today: string): string {
  return `B-${today.slice(2).replaceAll("-", "")}-${randomCode(3)}`;
}

/*
 * ==========================================
 * WHICH BATCH WOULD FEFO TAKE? (§2, §4)
 * ==========================================
 *
 * Only a preview — the server decides. The
 * rows come sorted by expiry (soonest first).
 *
 *   issue          skips expired and blocked
 *   waste / less   expired allowed, blocked not
 */
export type BatchUse = "issue" | "remove";

export function batchUseOf(
  type: CreatableMovementType,
  adjustment: "increase" | "decrease",
): BatchUse | null {
  if (type === "issue") return "issue";
  if (type === "waste") return "remove";
  if (type === "adjustment" && adjustment === "decrease") return "remove";

  return null;
}

export function hasStock(row: Pick<BatchRow, "qtyOnHand">): boolean {
  return parseQty(row.qtyOnHand) > 0;
}

export function takenByFefo(row: Pick<BatchRow, "status" | "isBlocked" | "qtyOnHand">, use: BatchUse): boolean {
  if (!hasStock(row) || row.isBlocked || row.status === "blocked") {
    return false;
  }

  return use === "remove" || row.status !== "expired";
}

export function fefoBatch<T extends Pick<BatchRow, "status" | "isBlocked" | "qtyOnHand" | "expiryDate">>(
  rows: readonly T[],
  use: BatchUse,
): T | null {
  return (
    [...rows]
      .filter((row) => takenByFefo(row, use))
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))[0] ?? null
  );
}

/*
 * Can people pick this batch by hand?
 *   issue: not expired ("record it as
 *          waste"), not blocked
 *   waste / less: any batch with stock, even
 *          expired or blocked (§2)
 */
export function pickProblem(
  row: Pick<BatchRow, "status" | "isBlocked" | "qtyOnHand">,
  use: BatchUse,
): "empty" | "expired" | "blocked" | null {
  if (!hasStock(row)) return "empty";
  if (use === "remove") return null;
  if (row.isBlocked || row.status === "blocked") return "blocked";
  if (row.status === "expired") return "expired";

  return null;
}

/*
 * Picking another batch than FEFO's on an
 * issue = an override: it needs
 * inv.movement.override_fefo and a reason of
 * at least 3 letters (§4).
 */
export function isFefoOverride(
  use: BatchUse | null,
  pickedBatchId: string,
  fefoBatchId: string | null,
): boolean {
  return use === "issue" && Boolean(pickedBatchId) && pickedBatchId !== fefoBatchId;
}

export const REASON_MIN = 3;

export const REASON_MAX = 500;

export const BATCH_NO_MAX = 100;

/*
 * How FEFO would split a quantity (base
 * unit) over the batches — a preview so
 * people see "5 from A-001, 2 from B-001"
 * before saving. `short` > 0 = not enough in
 * batches that can go out.
 */
export function previewFefo<T extends Pick<BatchRow, "batchId" | "status" | "isBlocked" | "qtyOnHand" | "expiryDate">>(
  rows: readonly T[],
  use: BatchUse,
  qty: number,
): { takes: { row: T; qty: number }[]; short: number } {
  const takes: { row: T; qty: number }[] = [];
  let left = qty;

  for (const row of [...rows]
    .filter((candidate) => takenByFefo(candidate, use))
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate))) {
    if (left <= 0) {
      break;
    }

    const take = Math.min(left, parseQty(row.qtyOnHand));

    takes.push({ row, qty: take });
    left = Math.round((left - take) * 10_000) / 10_000;
  }

  return { takes, short: Math.max(0, left) };
}