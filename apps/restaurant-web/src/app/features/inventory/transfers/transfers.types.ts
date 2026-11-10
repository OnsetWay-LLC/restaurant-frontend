import type {
  DocumentApproval,
  DocumentApprovalDto,
} from "../../approvals/approvals.types";

/*
 * ==========================================
 * TRANSFERS (TRF)
 * ==========================================
 *
 * Inventory Completion v1.5 §4
 *
 * draft ─submit→ pending_approval ─approve→
 * approved ─goods issue→ in_transit ─(receipts
 * / returns / write-offs)→ received ─finalize→
 * closed ─reverse→ reversed
 *
 * reject → back to draft; cancel from draft /
 * pending / approved; recall (before any
 * receipt) → cancelled.
 *
 * Stock leaves the source into "Goods in
 * transit" (SYS-TRANSIT) and reaches the
 * destination with each receipt. Every
 * document posts its own entry; cost never
 * changes. Quantities are in the item's BASE
 * unit, as strings.
 */
export const TRANSFER_STATUSES = [
  "draft",
  "pending_approval",
  "approved",
  "in_transit",
  "received",
  "closed",
  "cancelled",
  "reversed",
] as const;

export type TransferStatus = (typeof TRANSFER_STATUSES)[number];

export const TRANSFER_VOUCHER_TYPES = [
  "GIV",
  "GRV",
  "RTV",
  "WOF",
  "REV",
] as const;

export type TransferVoucherType = (typeof TRANSFER_VOUCHER_TYPES)[number];

export const REJECTION_REASONS = [
  "damaged",
  "expired",
  "wrong_item",
  "quality",
  "excess",
  "other",
] as const;

export type RejectionReason = (typeof REJECTION_REASONS)[number];

export const VARIANCE_TYPES = [
  "damage",
  "theft",
  "count_error",
  "expiry",
  "lost",
  "other",
] as const;

export type VarianceType = (typeof VARIANCE_TYPES)[number];

export const TRANSFER_EVENTS = [
  "created",
  "submitted",
  "approved",
  /*
   * APR §5: one level signed (more to go).
   */
  "approval_signed",
  "rejected",
  "cancelled",
  "goods_issued",
  "shipment_updated",
  "received",
  "received_with_rejection",
  "returned",
  "variance_written_off",
  "fully_received",
  "closed",
  "recalled",
  "reversed",
] as const;

export type TransferEventType = (typeof TRANSFER_EVENTS)[number];

export interface TransferLineDto {
  id: string;
  transfer_id: string;
  line_no: number;
  item_id: string;
  item_sku: string | null;
  item_name: string;
  base_uom_id: string;
  qty_entered: string;
  uom_entered_id: string;
  requested_qty: string;
  batch_id: string | null;
  batch_no: string | null;
  from_location_id: string | null;
  from_location_code: string | null;
  notes: string | null;
  reserved_qty: string;
  issued_qty: string;
  short_reason: string | null;
  received_qty: string;
  rejected_qty: string;
  rejection_reason: RejectionReason | null;
  returned_qty: string;
  written_off_qty: string;
  in_transit_qty: string;
  rejected_pending_qty: string;
  awaiting_receipt_qty: string;
}

export interface TransferLine {
  id: string;
  lineNo: number;
  itemId: string;
  itemSku: string | null;
  itemName: string;
  baseUomId: string;
  qtyEntered: string;
  uomEnteredId: string;
  requestedQty: string;
  batchId: string | null;
  batchNo: string | null;
  fromLocationId: string | null;
  fromLocationCode: string | null;
  notes: string | null;
  reservedQty: string;
  issuedQty: string;
  shortReason: string | null;
  receivedQty: string;
  rejectedQty: string;
  rejectionReason: RejectionReason | null;
  returnedQty: string;
  writtenOffQty: string;
  inTransitQty: string;
  rejectedPendingQty: string;

  /*
   * The most that can be received / rejected
   * now.
   */
  awaitingReceiptQty: string;
}

export interface TransferVoucherRefDto {
  id: string;
  transfer_id: string;
  voucher_type: TransferVoucherType;
  voucher_number: string;
  branch_id: string | null;
  notes: string | null;
  created_at: string;
  created_by: string | null;
}

export interface TransferVoucherRef {
  id: string;
  type: TransferVoucherType;
  number: string;
  notes: string | null;
  createdAt: string;
}

export interface TransferEventDto {
  id: string;
  event_type: TransferEventType;
  from_status: TransferStatus | null;
  to_status: TransferStatus | null;
  voucher_id: string | null;
  notes: string | null;
  created_at: string;
  created_by: string | null;
}

export interface TransferEvent {
  id: string;
  type: TransferEventType;
  fromStatus: TransferStatus | null;
  toStatus: TransferStatus | null;
  voucherId: string | null;
  notes: string | null;
  createdAt: string;
  createdBy: string | null;
}

export interface ShipmentDto {
  carrier_name: string | null;
  vehicle_no: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  tracking_ref: string | null;
  expected_arrival_at: string | null;
  shipment_notes: string | null;
}

export interface Shipment {
  carrierName: string | null;
  vehicleNo: string | null;
  driverName: string | null;
  driverPhone: string | null;
  trackingRef: string | null;
  expectedArrivalAt: string | null;
  notes: string | null;
}

/*
 * The list (TransferView) has no lines /
 * vouchers / events.
 */
export interface TransferDto extends ShipmentDto {
  id: string;
  transfer_number: string;
  source_warehouse_id: string;
  source_warehouse_code: string;
  source_warehouse_name: string;
  destination_warehouse_id: string;
  destination_warehouse_code: string;
  destination_warehouse_name: string;
  source_branch_id: string | null;
  destination_branch_id: string | null;
  status: TransferStatus;
  notes: string | null;
  template_id: string | null;
  lines_count: number;
  created_at: string;
  created_by: string | null;
  updated_at: string | null;
  updated_by: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
  rejected_at: string | null;
  rejected_by: string | null;
  rejection_reason: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  issued_at: string | null;
  issued_by: string | null;
  received_at: string | null;
  closed_at: string | null;
  closed_by: string | null;
  reversed_at: string | null;
  reversed_by: string | null;
  reverse_reason: string | null;
  lines?: TransferLineDto[];
  vouchers?: TransferVoucherRefDto[];
  events?: TransferEventDto[];
  /*
   * APR §5: the approval path (details only).
   */
  approval?: DocumentApprovalDto | null;

  /*
   * W4 §1: value estimated when submitted
   * (null before) and the parent-branch roles
   * added to the approval path (or null).
   */
  estimated_value?: string | null;
  parent_approval_roles?: string[] | null;
}

export interface Transfer {
  id: string;
  number: string;
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  destinationWarehouseId: string;
  destinationWarehouseName: string;
  sourceBranchId: string | null;
  destinationBranchId: string | null;
  status: TransferStatus;
  notes: string | null;
  templateId: string | null;
  linesCount: number;
  createdAt: string;
  createdBy: string | null;
  submittedAt: string | null;
  submittedBy: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  issuedAt: string | null;
  receivedAt: string | null;
  closedAt: string | null;
  reversedAt: string | null;
  reverseReason: string | null;
  shipment: Shipment;
  lines: TransferLine[];
  vouchers: TransferVoucherRef[];
  events: TransferEvent[];
  approval: DocumentApproval | null;
  estimatedValue: string | null;
  parentApprovalRoles: string[];
}

export interface TransferPageDto {
  items: TransferDto[];
  total: number;
  page: number;
  limit: number;
}

export interface TransferListParams {
  page: number;
  limit: number;
  status?: TransferStatus;
  sourceWarehouseId?: string;
  destinationWarehouseId?: string;
  branchId?: string;
  search?: string;
  overdue?: boolean;
}

export interface ControlTowerDto extends TransferPageDto {
  summary: { status: TransferStatus; count: number }[];
  overdue_count: number;
}

/*
 * ---------- requests ----------
 */
export interface TransferLineRequestDto {
  item_id: string;
  qty: number;
  uom_id: string;
  batch_id?: string;
  from_location_id?: string;
  notes?: string;
}

export interface CreateTransferRequestDto {
  source_warehouse_id: string;
  destination_warehouse_id: string;
  notes?: string;
  lines?: TransferLineRequestDto[];
}

/*
 * null clears (notes); changing the source
 * clears the lines' shelves.
 */
export interface UpdateTransferRequestDto {
  source_warehouse_id?: string;
  destination_warehouse_id?: string;
  notes?: string | null;
}

export interface UpdateTransferLineRequestDto {
  qty?: number;
  uom_id?: string;
  batch_id?: string | null;
  from_location_id?: string | null;
  notes?: string | null;
}

export interface GoodsIssueRequestDto {
  lines?: { line_id: string; qty: number; short_reason?: string }[];
  shipment?: Partial<ShipmentDto>;
  notes?: string;
}

export interface GoodsReceiptRequestDto {
  lines: {
    line_id: string;
    received_qty: number;
    rejected_qty?: number;
    rejection_reason?: RejectionReason;
    to_location_id?: string;
  }[];
  notes?: string;
}

export interface ReturnRequestDto {
  lines: { line_id: string; qty: number; to_location_id?: string }[];
  reason?: string;
}

export interface VarianceRequestDto {
  lines: { line_id: string; qty: number; variance_type: VarianceType; notes?: string }[];
}

/*
 * ---------- follow-up & reports ----------
 */
export interface ReconciliationDto {
  transfer_id: string;
  transfer_number: string;
  status: TransferStatus;
  is_reconciled: boolean;
  lines: TransferLineDto[];
}

export interface Reconciliation {
  isReconciled: boolean;
  lines: TransferLine[];
}

export interface ChainLineDto {
  id: string;
  transfer_line_id: string;
  item_id: string;
  item_sku: string | null;
  item_name: string;
  batch_id: string | null;
  batch_no: string | null;
  location_id: string | null;
  location_code: string | null;
  qty: string;
  unit_cost: string | null;
  movement_group_id: string | null;
  variance_type: VarianceType | null;
  notes: string | null;
}

export interface ChainVoucherDto extends TransferVoucherRefDto {
  lines: ChainLineDto[];
  journal_entries: { id: string; entry_number: string }[];
}

export interface DocumentChainDto {
  transfer: TransferDto;
  vouchers: ChainVoucherDto[];
}

export interface ChainLine {
  id: string;
  itemName: string;
  batchId: string | null;
  batchNo: string | null;
  locationCode: string | null;
  qty: string;
  unitCost: string | null;
  varianceType: VarianceType | null;
  notes: string | null;
}

export interface ChainVoucher extends TransferVoucherRef {
  lines: ChainLine[];
  journalEntries: { id: string; entryNumber: string }[];
}

export interface InTransitRowDto {
  transfer_id: string;
  transfer_number: string;
  status: TransferStatus;
  source_warehouse_id: string;
  destination_warehouse_id: string;
  source_branch_id: string | null;
  destination_branch_id: string | null;
  issued_at: string | null;
  expected_arrival_at: string | null;
  transfer_line_id: string;
  item_id: string;
  item_sku: string | null;
  item_name: string;
  batch_id: string | null;
  batch_no: string | null;
  qty: string;
  value: string;
}

export interface InTransitRow {
  key: string;
  transferId: string;
  transferNumber: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  issuedAt: string | null;
  expectedArrivalAt: string | null;
  itemId: string;
  itemName: string;
  batchId: string | null;
  batchNo: string | null;
  qty: string;
  value: string;
}

export interface BatchTraceRowDto {
  transfer_id: string;
  transfer_number: string;
  transfer_status: TransferStatus;
  voucher_id: string;
  voucher_type: TransferVoucherType;
  voucher_number: string;
  voucher_created_at: string;
  source_warehouse_id: string;
  destination_warehouse_id: string;
  item_id: string;
  batch_id: string;
  qty: string;
  location_id: string | null;
  variance_type: VarianceType | null;
}

export interface BatchTraceRow {
  key: string;
  transferId: string;
  transferNumber: string;
  voucherType: TransferVoucherType;
  voucherNumber: string;
  createdAt: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  qty: string;
  varianceType: VarianceType | null;
}

export interface PerformanceDto {
  date_from: string;
  date_to: string;
  branch_id: string | null;
  transfers_total: number;
  by_status: { status: TransferStatus; count: number }[];
  avg_approval_hours: string | null;
  avg_transit_hours: string | null;
  avg_cycle_hours: string | null;
  requested_qty: string;
  issued_qty: string;
  received_qty: string;
  returned_qty: string;
  written_off_qty: string;
  fill_rate: string | null;
  receipt_accuracy: string | null;
}

export interface TransferTemplateDto {
  id: string;
  name: string;
  source_warehouse_id: string;
  destination_warehouse_id: string;
  lines: { item_id: string; qty: string | number; uom_id: string }[];
  notes: string | null;
  is_active: boolean;
  created_at: string;
  created_by: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
}

export interface TransferTemplate {
  id: string;
  name: string;
  sourceWarehouseId: string;
  destinationWarehouseId: string;
  lines: { itemId: string; qty: string; uomId: string }[];
  notes: string | null;
}

export interface CreateTemplateRequestDto {
  name: string;
  source_warehouse_id: string;
  destination_warehouse_id: string;
  lines: { item_id: string; qty: number; uom_id: string }[];
  notes?: string;
}

/*
 * GET /transfers/source-stock (contract
 * 2026-10-21): what the sending warehouse can
 * give, for a request from a linked warehouse.
 * No shelves or batches — the sender's issue
 * picks them.
 */
export interface SourceStockDto {
  item_id: string;
  sku: string | null;
  name: string;
  base_uom_id: string;
  base_uom_code: string | null;
  base_uom_name: string | null;

  /*
   * Base unit: usable stock minus what open
   * requests hold.
   */
  qty_available: string;
}

export interface SourceStockItem {
  id: string;
  sku: string | null;
  name: string;
  baseUomId: string;
  baseUomCode: string | null;
  baseUomName: string | null;
  qtyAvailable: string;
}
