/*
 * ==========================================
 * INVENTORY ITEM
 * ==========================================
 *
 * Inventory — Items.md v1.0
 *
 * Something the restaurant stocks (rice,
 * olive oil, eggs…). Its base unit is set at
 * creation; every balance is kept in it.
 * Archived items keep their history but take
 * no new movements (§5).
 */
export const ITEM_STATUSES = [
  "active",
  "archived",
] as const;

export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const COSTING_METHODS = [
  "weighted_average",
  "fifo",
] as const;

export type CostingMethod = (typeof COSTING_METHODS)[number];

export interface ItemDto {
  id: string;
  branch_id: string | null;
  sku: string;
  name: string;
  base_uom_id: string;
  requires_batch_tracking: boolean;
  costing_method: string;
  moving_avg_cost?: string | null;
  reorder_level?: string | null;
  reorder_qty?: string | null;
  reorder_uom_id?: string | null;
  /*
   * Batches v1.2 §1.4 (both the item and the
   * inventory settings must allow it).
   */
  allow_negative_stock?: boolean;
  status: ItemStatus;
  created_at: string;
  updated_at: string | null;
}

export interface Item {
  id: string;

  /*
   * null = the whole restaurant.
   */
  branchId: string | null;

  sku: string;
  name: string;
  baseUomId: string;
  requiresBatchTracking: boolean;
  costingMethod: string;

  /*
   * Stock value ÷ quantity, kept by the
   * server (Costing v1.3 §0). null = no cost
   * yet.
   */
  movingAvgCost: string | null;

  allowNegativeStock: boolean;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string | null;
}

export interface ItemPage {
  items: ItemDto[];
  total: number;
  page: number;
  limit: number;
}

export interface ItemListParams {
  page: number;
  limit: number;
  search?: string;
  status?: ItemStatus;
  branchId?: string;
}

/*
 * POST /inventory/items (§2). Batch tracking
 * is always on now (Batches v1.2 §1.4) — not
 * sent.
 */
export interface CreateItemRequestDto {
  sku: string;
  name: string;
  base_uom_id: string;
  branch_id?: string | null;
  costing_method?: CostingMethod;
  allow_negative_stock?: boolean;
}

/*
 * PATCH: sku / name / status (§5) and
 * allow_negative_stock (Batches v1.2 §1.4),
 * only what changed. The costing method has
 * its own endpoint (Costing v1.3 §4).
 */
export interface UpdateItemRequestDto {
  sku?: string;
  name?: string;
  status?: ItemStatus;
  allow_negative_stock?: boolean;
}

/*
 * ==========================================
 * STOCK VALUE (Costing v1.3 §3)
 * ==========================================
 */
export interface ItemValuationDto {
  item_id: string;
  costing_method: string;
  moving_avg_cost: string | null;
  qty_on_hand: string;
  total_value: string;
  layers: {
    batch_id: string;
    batch_no: string;
    expiry_date: string;
    unit_cost: string | null;
    qty_on_hand: string;
    value: string;
  }[];
  unbatched_qty: string;
}

export interface ItemValuation {
  itemId: string;
  costingMethod: string;
  movingAvgCost: string | null;
  qtyOnHand: string;
  totalValue: string;

  /*
   * Batches with stock and the cost of each
   * unit in them.
   */
  layers: {
    batchId: string;
    batchNo: string;
    expiryDate: string;
    unitCost: string | null;
    qtyOnHand: string;
    value: string;
  }[];

  /*
   * Old stock from before batches (valued at
   * the average).
   */
  unbatchedQty: string;
}
