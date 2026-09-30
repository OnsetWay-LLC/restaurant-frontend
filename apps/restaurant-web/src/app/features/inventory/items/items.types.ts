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
 * stays off (batches are not built yet, §7).
 */
export interface CreateItemRequestDto {
  sku: string;
  name: string;
  base_uom_id: string;
  branch_id?: string | null;
  costing_method?: CostingMethod;
}

/*
 * PATCH: only sku / name / status, and only
 * what changed (§5). Anything else → 400.
 */
export interface UpdateItemRequestDto {
  sku?: string;
  name?: string;
  status?: ItemStatus;
}
