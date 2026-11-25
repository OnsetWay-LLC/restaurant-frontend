import type {
  DocumentApproval,
  DocumentApprovalDto,
} from "../../approvals/approvals.types";

/*
 * ==========================================
 * STOCK COUNTS
 * ==========================================
 *
 * Inventory Completion v1.5 §2
 *
 * open → (people type what they counted) →
 * posted, or open → cancelled.
 *
 *   full  the whole warehouse; FREEZES it
 *         (no movement) until approved or
 *         cancelled; book quantities fixed
 *   spot  one shelf and / or some items; no
 *         freeze; book quantities re-read at
 *         approval
 *
 * One line per item + shelf + batch that
 * holds stock. Quantities are in the item's
 * BASE unit, as strings ("48.0000").
 */
/*
 * pending_approval (APR §4): sent for
 * signatures; the last one posts it, a
 * rejection opens it again for counting.
 */
export const COUNT_STATUSES = [
  "open",
  "pending_approval",
  "posted",
  "cancelled",
  /*
   * 2026-11: a posted count undone (every
   * adjustment and its entry reversed).
   */
  "reversed",
] as const;

export type CountStatus = (typeof COUNT_STATUSES)[number];

export const COUNT_TYPES = [
  "full",
  "spot",
] as const;

export type CountType = (typeof COUNT_TYPES)[number];

export interface CountLineDto {
  id: string;
  count_id: string;
  item_id: string;
  item_sku: string | null;
  item_name: string;
  base_uom_id: string;
  location_id: string | null;
  location_code: string | null;
  location_name: string | null;
  batch_id: string | null;
  batch_no: string | null;
  expiry_date: string | null;
  expected_qty: string;

  /*
   * null = not counted yet.
   */
  counted_qty: string | null;
  variance_qty: string | null;

  /*
   * Known after approval only.
   */
  variance_value: string | null;
  counted_at: string | null;
  counted_by: string | null;

  /*
   * The adjustment movement; null when there
   * was no difference.
   */
  adjustment_group_id: string | null;
}

export interface CountLine {
  id: string;
  itemId: string;
  itemSku: string | null;
  itemName: string;
  baseUomId: string;
  locationId: string | null;
  locationCode: string | null;
  locationName: string | null;
  batchId: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  expectedQty: string;
  countedQty: string | null;
  varianceQty: string | null;
  varianceValue: string | null;
  countedAt: string | null;
  adjustmentGroupId: string | null;
}

export interface CountDto {
  id: string;
  count_number: string;
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  branch_id: string | null;
  count_type: CountType;
  location_id: string | null;
  location_code: string | null;
  status: CountStatus;
  froze_warehouse: boolean;
  notes: string | null;
  total_variance_value: string | null;
  lines_total: number;
  lines_counted: number;
  created_at: string;
  created_by: string | null;
  posted_at: string | null;
  posted_by: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;

  /*
   * 2026-11: set once a posted count is
   * reversed.
   */
  reversed_at?: string | null;
  reversed_by?: string | null;
  reverse_reason?: string | null;

  /*
   * APR §4 (details only).
   */
  submitted_at?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  approval?: DocumentApprovalDto | null;

  /*
   * Not in the list.
   */
  lines?: CountLineDto[];
}

export interface Count {
  id: string;
  number: string;
  warehouseId: string;
  warehouseName: string;
  branchId: string | null;
  type: CountType;
  locationId: string | null;
  locationCode: string | null;
  status: CountStatus;
  frozeWarehouse: boolean;
  notes: string | null;
  totalVarianceValue: string | null;
  linesTotal: number;
  linesCounted: number;
  createdAt: string;
  postedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  reversedAt: string | null;
  reverseReason: string | null;
  submittedAt: string | null;
  rejectionReason: string | null;
  approval: DocumentApproval | null;
  lines: CountLine[];
}

export interface CountPageDto {
  items: CountDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CountListParams {
  page: number;
  limit: number;
  warehouseId?: string;
  status?: CountStatus;
  type?: CountType;
}

/*
 * POST /inventory/stock-counts. location_id /
 * item_ids: spot only, at least one of them
 * (item_ids up to 500).
 */
export interface CreateCountRequestDto {
  warehouse_id: string;
  count_type: CountType;
  location_id?: string;
  item_ids?: string[];
  notes?: string;
}

/*
 * POST /inventory/stock-counts/:id/lines —
 * stock found that the books don't have
 * (book quantity 0).
 */
export interface AddCountLineRequestDto {
  item_id: string;
  location_id: string;
  batch_id?: string;
  counted_qty: number;
}
