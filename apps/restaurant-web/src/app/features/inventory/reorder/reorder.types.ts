/*
 * ==========================================
 * REORDER LEVELS
 * ==========================================
 *
 * Inventory Completion v1.5 §3
 *
 * The level belongs to the ITEM, but it is
 * checked per BRANCH (all its warehouses
 * together); the head office (branch_id
 * null = "Main warehouses") on its own.
 *
 * After every movement: stock ≤ level → one
 * open alert for that item + branch (updated
 * while it keeps going down, never doubled);
 * stock > level → closed by itself.
 */
export interface ReorderBranchDto {
  branch_id: string | null;
  branch_name: string | null;
  qty_on_hand: string;
  below_level: boolean;
  open_alert_id: string | null;
}

export interface ReorderBranch {
  branchId: string | null;
  branchName: string | null;
  qtyOnHand: string;
  belowLevel: boolean;
  openAlertId: string | null;
}

export interface ReorderPolicyDto {
  item_id: string;
  sku: string | null;
  name: string;
  base_uom_id: string;

  /*
   * null = not watched.
   */
  reorder_level: string | null;
  reorder_qty: string | null;
  reorder_uom_id: string | null;

  /*
   * The level in the base unit (what the
   * branches' stock is compared with).
   */
  reorder_level_base: string | null;
  branches: ReorderBranchDto[];
}

export interface ReorderPolicy {
  itemId: string;
  baseUomId: string;
  level: string | null;
  qty: string | null;
  uomId: string | null;
  levelBase: string | null;
  branches: ReorderBranch[];
}

/*
 * PUT /inventory/items/:id/reorder-policy.
 * reorder_level null = stop watching.
 */
export interface ReorderPolicyRequestDto {
  reorder_level: number | null;
  reorder_qty?: number;
  reorder_uom_id?: string;
}

export const ALERT_SEVERITIES = [
  "critical",
  "high",
  "normal",
] as const;

export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = [
  "open",
  "resolved",
] as const;

export type AlertStatus = (typeof ALERT_STATUSES)[number];

export type ResolvedReason =
  | "stock_replenished"
  | "policy_changed"
  | "policy_removed";

export interface ReorderAlertDto {
  id: string;
  item_id: string;
  item_sku: string | null;
  item_name: string;
  base_uom_id: string;
  branch_id: string | null;
  branch_name: string | null;

  /*
   * Base unit.
   */
  current_qty: string;
  reorder_level: string;
  reorder_qty: string | null;
  reorder_uom_id: string | null;
  shortage_qty: string;
  severity: AlertSeverity;
  status: AlertStatus;
  triggered_at: string;
  updated_at: string | null;
  resolved_at: string | null;
  resolved_reason: ResolvedReason | null;
}

export interface ReorderAlert {
  id: string;
  itemId: string;
  itemSku: string | null;
  itemName: string;
  baseUomId: string;
  branchId: string | null;
  branchName: string | null;
  currentQty: string;
  level: string;
  reorderQty: string | null;
  reorderUomId: string | null;
  shortageQty: string;
  severity: AlertSeverity;
  status: AlertStatus;
  triggeredAt: string;
  updatedAt: string | null;
  resolvedAt: string | null;
  resolvedReason: ResolvedReason | null;
}

export interface ReorderAlertPageDto {
  items: ReorderAlertDto[];
  total: number;
  page: number;
  limit: number;
}

export interface ReorderAlertParams {
  page: number;
  limit: number;
  status?: AlertStatus;
  branchId?: string;
  itemId?: string;
}
