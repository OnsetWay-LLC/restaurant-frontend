import type {
  ReceiveKind,
} from "../stock/stock.types";

/*
 * ==========================================
 * BATCHES (Batches, Expiry & FEFO v1.2 §5)
 * ==========================================
 *
 * Every receipt makes a batch with a number
 * and an expiry date. Its status is worked
 * out by the server:
 *   active       fine
 *   near_expiry  ends within the alert days
 *   expired      past its date (waste only)
 *   depleted     nothing left
 *   blocked      stopped by hand
 */
export const BATCH_STATUSES = [
  "active",
  "near_expiry",
  "expired",
  "depleted",
  "blocked",
] as const;

export type BatchStatus = (typeof BATCH_STATUSES)[number];

/*
 * One row per (batch × warehouse).
 */
export interface BatchRowDto {
  batch_id: string;
  item_id: string;
  sku: string | null;
  item_name: string;
  base_uom_id: string;
  batch_no: string;
  supplier_batch_ref: string | null;
  expiry_date: string;
  received_at: string;
  qty_received: string;
  is_blocked: boolean;
  blocked_reason: string | null;
  warehouse_id: string;
  branch_id: string | null;
  qty_on_hand: string;
  days_to_expiry: number;
  status: BatchStatus;
}

export interface BatchRow {
  /*
   * batch × warehouse, for React keys.
   */
  key: string;
  batchId: string;
  itemId: string;
  sku: string | null;
  itemName: string;
  baseUomId: string;
  batchNo: string;
  supplierRef: string | null;
  expiryDate: string;
  receivedAt: string;
  qtyReceived: string;
  isBlocked: boolean;
  blockedReason: string | null;
  warehouseId: string;
  branchId: string | null;
  qtyOnHand: string;

  /*
   * Negative = expired that many days ago.
   */
  daysToExpiry: number;
  status: BatchStatus;
}

export interface BatchPageDto {
  items: BatchRowDto[];
  total: number;
  page: number;
  limit: number;

  /*
   * The restaurant's today (use it, not the
   * device clock) and the alert window.
   */
  today: string;
  near_expiry_alert_days: number;
}

export interface BatchPage {
  items: BatchRow[];
  total: number;
  today: string;
  nearExpiryAlertDays: number;
}

export interface BatchListParams {
  page: number;
  limit: number;
  itemId?: string;
  warehouseId?: string;
  branchId?: string;
  status?: BatchStatus;
  expiringWithinDays?: number;
  includeDepleted?: boolean;
}

export interface BatchDetailDto {
  id: string;
  item_id: string;
  batch_no: string;
  supplier_batch_ref: string | null;
  expiry_date: string;
  received_at: string;
  qty_received: string;
  unit_cost: string | null;
  source_type: string;
  receive_kind?: string | null;
  supplier_id?: string | null;
  supplier_name?: string | null;
  is_blocked: boolean;
  blocked_reason: string | null;
  blocked_at: string | null;
  blocked_by: string | null;
  created_at: string;
  created_by: string | null;
  sku: string | null;
  item_name: string;
  base_uom_id: string;
  qty_on_hand: string;
  days_to_expiry: number;
  status: BatchStatus;
  warehouses: {
    warehouse_id: string;
    branch_id: string | null;
    qty_on_hand: string;
  }[];
}

export interface BatchDetail {
  id: string;
  itemId: string;
  batchNo: string;
  supplierRef: string | null;
  expiryDate: string;
  receivedAt: string;
  qtyReceived: string;
  unitCost: string | null;
  sourceType: string;
  receiveKind: ReceiveKind | null;
  supplierId: string | null;
  supplierName: string | null;
  isBlocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  sku: string | null;
  itemName: string;
  baseUomId: string;

  /*
   * Only the warehouses the user can see.
   */
  qtyOnHand: string;
  daysToExpiry: number;
  status: BatchStatus;
  warehouses: {
    warehouseId: string;
    branchId: string | null;
    qtyOnHand: string;
  }[];
}

/*
 * ==========================================
 * INVENTORY SETTINGS (§6)
 * ==========================================
 */
export interface InventorySettingsDto {
  id: number;
  allow_negative_stock: boolean;
  near_expiry_alert_days: number;
  updated_at: string | null;
  updated_by: string | null;
  /*
   * After-test §D (shown only; changed on
   * the Supply links page).
   */
  supply_link_mode?: "automatic" | "manual";
  /*
   * 2026-11-19: an issue / waste / adjustment
   * / opening movement makes a POSTED voucher
   * by itself. Missing = on (the default).
   */
  auto_voucher_for_movements?: boolean;
}

export interface InventorySettings {
  allowNegativeStock: boolean;
  nearExpiryAlertDays: number;
  updatedAt: string | null;
  supplyLinkMode: "automatic" | "manual" | null;
  autoVoucherForMovements: boolean;
}

export interface UpdateInventorySettingsDto {
  allow_negative_stock?: boolean;
  near_expiry_alert_days?: number;
  auto_voucher_for_movements?: boolean;
}
