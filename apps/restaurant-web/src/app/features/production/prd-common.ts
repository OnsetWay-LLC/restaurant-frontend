import type {
  Names,
} from "../menu/menu-common";

import {
  makeArea,
} from "./kit/area";

import type {
  OrderStatus,
  SettingsRow,
} from "./prd-logic";

/*
 * ==========================================
 * PRODUCTION ORDERS — SHARED (K2 + Q2 §5–6 + X1)
 * ==========================================
 *
 * Under /recipes/production-orders,
 * /recipes/production-reworks,
 * /recipes/production-config and
 * /recipes/production-reports. Every write
 * refreshes production, recipes (batches) and
 * stock.
 */
export const PRD = {
  view: "prd.order.view",
  create: "prd.order.create",
  spoilage: "prd.spoilage.record",
  close: "prd.order.close",
  reopen: "prd.order.reopen",
  reworkCreate: "prd.rework.create",
  reworkApprove: "prd.rework.approve",
  config: "prd.config.manage",
  report: "prd.report.view",
  resetLock: "prd.pick.reset_lock",
  override: "prd.pick.override",
} as const;

export const prd = makeArea("production", ["recipes", "inventory"]);

export const ORDERS = "/recipes/production-orders";
export const REWORKS = "/recipes/production-reworks";
export const CONFIG = "/recipes/production-config";
export const REPORTS = "/recipes/production-reports";

export interface PickBatch {
  batch_id: string;
  batch_no?: string | null;
  qty: string;
  expiry_date?: string | null;
}

export interface PickLine {
  id: string;
  inventory_item_id?: string;
  item_name: string;
  required_qty?: string | null;
  planned_qty?: string | null;
  picked_qty?: string | null;
  uom_code?: string | null;
  base_uom_code?: string | null;
  suggested_batches?: PickBatch[] | null;
  override_batches?: PickBatch[] | null;
  picked_by?: string | null;
  picked_by_name?: string | null;
  picked_at?: string | null;
  pin_confirmed_at?: string | null;
  override_note?: string | null;
}

export interface Spoilage {
  id: string;
  reason_id: string;
  reason_name?: string | null;
  batch_id?: string | null;
  batch_no?: string | null;
  supplier_name?: string | null;
  item_name?: string | null;
  qty: string;
  amount?: string | null;
  notes?: string | null;
}

export interface OrderEvent {
  id?: string;
  action?: string;
  event?: string;
  status?: string;
  actor_name?: string | null;
  at?: string;
  created_at?: string;
  note?: string | null;
  reason?: string | null;
}

export interface OrderTransfer {
  id: string;
  transfer_id?: string;
  transfer_no?: string | null;
  status?: string | null;
}

export interface Rework {
  id: string;
  order_id?: string | null;
  warehouse_id: string;
  warehouse_name?: string | null;
  source_item_name?: string | null;
  target_item_name?: string | null;
  source_qty: string;
  target_qty: string;
  status: "approved" | "pending_approval" | "rejected" | string;
  reason?: string | null;
  created_by_name?: string | null;
  created_at?: string;
}

export interface OrderRow {
  id: string;
  order_no?: string | null;
  recipe_id: string;
  recipe_name: string;
  recipe_names?: Names | null;
  branch_id?: string | null;
  branch_name?: string | null;
  warehouse_id: string;
  warehouse_name?: string | null;
  status: OrderStatus;
  planned_qty: string;
  actual_qty?: string | null;
  uom_code?: string | null;
  yield_pct?: string | null;
  variance_pct?: string | null;
  within_tolerance?: boolean | null;
  committed_at?: string | null;
  created_at?: string;
  source_type?: "kitchen" | "central_kitchen" | null;
  station?: string | null;
  pick_strategy?: "fefo" | "fifo" | null;
}

export interface OrderDetail extends OrderRow {
  planned_output_base_qty?: string | null;
  actual_output_base_qty?: string | null;
  variance_qty?: string | null;
  tolerance_pct_snapshot?: string | null;
  tolerance_pct?: string | null;
  tolerance_source?: "recipe" | "category" | "branch" | "tenant" | "system" | null;
  variance_reason_id?: string | null;
  financial_impact?: string | null;
  rework_recovered?: string | null;
  net_financial_impact?: string | null;
  journal_status?: "posted" | "pending_gl_mapping" | null;
  journal_entry_id?: string | null;
  reopen_count?: number;
  notes?: string | null;
  pick_lines?: PickLine[];
  spoilage?: Spoilage[];
  history?: OrderEvent[];
  transfers?: OrderTransfer[];
  reworks?: Rework[];
  warnings?: string[];
}

export interface Reason {
  id: string;
  code: string;
  name?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  names?: Names | null;
  is_active?: boolean;
  requires_batch?: boolean;
}

export interface Tolerance {
  id: string;
  scope_type: "recipe" | "category" | "branch" | "tenant";
  scope_ref?: string | null;
  scope_name?: string | null;
  category_key?: string | null;
  tolerance_pct: string;
}

export interface YieldPoint {
  key?: string;
  label?: string | null;
  name?: string | null;
  period?: string;
  orders?: number;
  avg_yield_pct?: string | null;
  yield_pct?: string | null;
  variance_pct?: string | null;
}

export type { SettingsRow };

/*
 * A reason's name: the reader's language, then
 * Arabic/English, then its code is never shown.
 */
export function reasonName(reason: Reason | undefined, language: string): string {
  if (!reason) return "";

  return reason.names?.[language] || (language === "ar" ? reason.name_ar : reason.name_en) || reason.name || reason.name_ar || reason.name_en || "";
}

export const useReasons = (includeInactive = false) => prd.useAreaList<Reason>(["reasons", includeInactive], `${CONFIG}/reasons`, { include_inactive: includeInactive || undefined });
export const useProductionSettings = (enabled = true) => prd.useAreaList<SettingsRow>(["settings"], `${CONFIG}/settings`, {}, enabled);
