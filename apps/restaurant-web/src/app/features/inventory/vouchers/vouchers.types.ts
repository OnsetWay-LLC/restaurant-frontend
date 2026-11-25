import type {
  DocumentApproval,
  DocumentApprovalDto,
} from "../../approvals/approvals.types";

/*
 * ==========================================
 * STOCK-IN / STOCK-OUT VOUCHERS
 * ==========================================
 *
 * Inventory Completion v1.5 §5
 *
 * A voucher = many items at once (a kitchen
 * issue, a purchase invoice…). Draft first —
 * nothing moves — then posted: every line
 * becomes a stock movement + a journal
 * entry, all or nothing.
 */
export const VOUCHER_DIRECTIONS = [
  "in",
  "out",
] as const;

export type VoucherDirection = (typeof VOUCHER_DIRECTIONS)[number];

/*
 * What a voucher type does (§5.3): it decides
 * the stock change and the entry. One list
 * per direction.
 */
export const BASE_EFFECTS_BY_DIRECTION = {
  out: ["issue", "waste", "adjustment"],
  in: ["purchase", "opening", "adjustment"],
} as const satisfies Record<VoucherDirection, readonly string[]>;

export type OutEffect = (typeof BASE_EFFECTS_BY_DIRECTION.out)[number];

export type InEffect = (typeof BASE_EFFECTS_BY_DIRECTION.in)[number];

export type BaseEffect = OutEffect | InEffect;

/*
 * pending_approval (APR §4): sent for
 * signatures; the last one posts it, a
 * rejection sends it back to draft.
 */
export const VOUCHER_STATUSES = [
  "draft",
  "pending_approval",
  "posted",
  "cancelled",
  "reversed",
] as const;

export type VoucherStatus = (typeof VOUCHER_STATUSES)[number];

export interface VoucherTypeDto {
  id: string;

  /*
   * KITCHEN_ISSUE, CUSTOM_1… — never shown.
   */
  code: string;
  name: string;
  direction: VoucherDirection;
  base_effect: BaseEffect;
  is_system: boolean;
  is_active: boolean;
  sort_order: number;

  /*
   * Weekly edits v2 §2: KIT → vouchers of this
   * type are numbered KIT-<branch>-000001.
   * null = IN- / OUT- by direction.
   */
  number_prefix?: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
}

export interface VoucherType {
  id: string;
  code: string;
  name: string;
  direction: VoucherDirection;
  baseEffect: BaseEffect;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
  numberPrefix: string | null;
}

export interface CreateVoucherTypeRequestDto {
  name: string;
  direction: VoucherDirection;
  base_effect: BaseEffect;
  sort_order?: number;
  number_prefix?: string;
}

export interface UpdateVoucherTypeRequestDto {
  name?: string;
  base_effect?: BaseEffect;
  is_active?: boolean;
  sort_order?: number;

  /*
   * null removes the prefix.
   */
  number_prefix?: string | null;
}

export interface VoucherLineDto {
  id: string;
  voucher_id: string;
  line_no: number;
  item_id: string;
  item_sku: string | null;
  item_name: string;
  qty: string;
  uom_id: string;
  location_id: string | null;
  location_code: string | null;
  batch_id: string | null;

  /*
   * The batch number when the line uses an
   * existing batch.
   */
  existing_batch_no: string | null;

  /*
   * A new batch (stock in).
   */
  batch_no: string | null;
  expiry_date: string | null;
  unit_cost: string | null;
  notes: string | null;

  /*
   * Filled once posted.
   */
  movement_group_id: string | null;
  total_cost: string | null;
  journal_entry: { id: string; entry_number: string } | null;
}

export interface VoucherLine {
  id: string;
  lineNo: number;
  itemId: string;
  itemSku: string | null;
  itemName: string;
  qty: string;
  uomId: string;
  locationId: string | null;
  locationCode: string | null;
  batchId: string | null;
  existingBatchNo: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  unitCost: string | null;
  notes: string | null;
  movementGroupId: string | null;
  totalCost: string | null;
  journalEntry: { id: string; entryNumber: string } | null;
}

export interface VoucherDto {
  id: string;

  /*
   * IN-HQ-000001 / OUT-HQ-000001: given when
   * the draft is made, per branch and
   * direction, no gaps.
   */
  voucher_number: string;
  direction: VoucherDirection;
  voucher_type_id: string;
  voucher_type_code: string;
  voucher_type_name: string;
  base_effect: BaseEffect;
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  branch_id: string | null;
  supplier_id: string | null;
  supplier_name: string | null;
  reference_no: string | null;
  notes: string | null;
  status: VoucherStatus;
  lines_count: number;

  /*
   * null while a draft.
   */
  total_cost: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
  posted_at: string | null;
  posted_by: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  reversed_at: string | null;
  reversed_by: string | null;
  reverse_reason: string | null;

  /*
   * APR §4: who sent it for approval, the
   * last rejection, and the approval path
   * (details only).
   */
  submitted_at?: string | null;
  submitted_by?: string | null;
  rejected_at?: string | null;
  rejected_by?: string | null;
  rejection_reason?: string | null;
  approval?: DocumentApprovalDto | null;

  /*
   * 2026-11-19: made by the system for a
   * direct stock movement (already POSTED, no
   * reference number). Missing = false.
   */
  is_automatic?: boolean;

  /*
   * Only on GET /:id and the action answers.
   */
  lines?: VoucherLineDto[];
}

export interface Voucher {
  id: string;
  number: string;
  direction: VoucherDirection;
  typeId: string;
  typeCode: string;
  typeName: string;
  baseEffect: BaseEffect;
  warehouseId: string;
  warehouseName: string;
  branchId: string | null;
  supplierId: string | null;
  supplierName: string | null;
  referenceNo: string | null;
  notes: string | null;
  status: VoucherStatus;
  linesCount: number;
  totalCost: string | null;
  createdAt: string;
  postedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  reversedAt: string | null;
  reverseReason: string | null;
  submittedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  approval: DocumentApproval | null;
  isAutomatic: boolean;
  lines: VoucherLine[];
}

export interface VoucherPageDto {
  items: VoucherDto[];
  total: number;
  page: number;
  limit: number;
}

export interface VoucherListParams {
  page: number;
  limit: number;
  direction?: VoucherDirection;
  status?: VoucherStatus;
  voucherTypeId?: string;
  warehouseId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface VoucherLineRequestDto {
  item_id: string;
  qty: number;
  uom_id: string;
  location_id?: string;
  batch_id?: string;
  batch_no?: string;
  expiry_date?: string;
  unit_cost?: number;
  notes?: string;
}

export interface CreateVoucherRequestDto {
  voucher_type_id: string;
  warehouse_id: string;
  supplier_id?: string;
  reference_no?: string;
  notes?: string;
  lines: VoucherLineRequestDto[];
}

/*
 * PATCH (draft only): `lines` replaces every
 * line; null clears supplier / reference /
 * notes.
 */
export interface UpdateVoucherRequestDto {
  voucher_type_id?: string;
  warehouse_id?: string;
  supplier_id?: string | null;
  reference_no?: string | null;
  notes?: string | null;
  lines?: VoucherLineRequestDto[];
}
