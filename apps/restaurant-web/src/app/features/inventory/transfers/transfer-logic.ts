import {
  z,
} from "zod";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  readQtyInput,
} from "../inventory-format";

import type {
  BatchTraceRow,
  BatchTraceRowDto,
  ChainVoucher,
  ChainVoucherDto,
  CreateTemplateRequestDto,
  CreateTransferRequestDto,
  GoodsIssueRequestDto,
  GoodsReceiptRequestDto,
  InTransitRow,
  InTransitRowDto,
  RejectionReason,
  ReturnRequestDto,
  SourceStockDto,
  SourceStockItem,
  ShipmentDto,
  Transfer,
  TransferDto,
  TransferLine,
  TransferLineDto,
  TransferLineRequestDto,
  TransferStatus,
  TransferTemplate,
  TransferTemplateDto,
  UpdateTransferLineRequestDto,
  UpdateTransferRequestDto,
  VarianceRequestDto,
  VarianceType,
} from "./transfers.types";

import {
  mapApproval,
} from "../../approvals/approvals-logic";

/*
 * ==========================================
 * TRANSFER LOGIC (Inventory Completion v1.5 §4)
 * ==========================================
 */
export function mapTransferLine(dto: TransferLineDto): TransferLine {
  return {
    id: dto.id,
    lineNo: dto.line_no,
    itemId: dto.item_id,
    itemSku: dto.item_sku,
    itemName: dto.item_name,
    baseUomId: dto.base_uom_id,
    qtyEntered: dto.qty_entered,
    uomEnteredId: dto.uom_entered_id,
    requestedQty: dto.requested_qty,
    batchId: dto.batch_id,
    batchNo: dto.batch_no,
    fromLocationId: dto.from_location_id,
    fromLocationCode: dto.from_location_code,
    notes: dto.notes,
    reservedQty: dto.reserved_qty,
    issuedQty: dto.issued_qty,
    shortReason: dto.short_reason,
    receivedQty: dto.received_qty,
    rejectedQty: dto.rejected_qty,
    rejectionReason: dto.rejection_reason,
    returnedQty: dto.returned_qty,
    writtenOffQty: dto.written_off_qty,
    inTransitQty: dto.in_transit_qty,
    rejectedPendingQty: dto.rejected_pending_qty,
    awaitingReceiptQty: dto.awaiting_receipt_qty,
  };
}

export function mapTransfer(dto: TransferDto): Transfer {
  return {
    id: dto.id,
    number: dto.transfer_number,
    sourceWarehouseId: dto.source_warehouse_id,
    sourceWarehouseName: dto.source_warehouse_name,
    destinationWarehouseId: dto.destination_warehouse_id,
    destinationWarehouseName: dto.destination_warehouse_name,
    sourceBranchId: dto.source_branch_id,
    destinationBranchId: dto.destination_branch_id,
    status: dto.status,
    notes: dto.notes,
    templateId: dto.template_id,
    linesCount: dto.lines_count,
    createdAt: dto.created_at,
    createdBy: dto.created_by,
    submittedAt: dto.submitted_at,
    submittedBy: dto.submitted_by,
    approvedAt: dto.approved_at,
    rejectedAt: dto.rejected_at,
    rejectionReason: dto.rejection_reason,
    cancelledAt: dto.cancelled_at,
    cancelReason: dto.cancel_reason,
    issuedAt: dto.issued_at,
    receivedAt: dto.received_at,
    closedAt: dto.closed_at,
    reversedAt: dto.reversed_at,
    reverseReason: dto.reverse_reason,
    approval: mapApproval(dto.approval),
    estimatedValue: dto.estimated_value ?? null,
    parentApprovalRoles: dto.parent_approval_roles ?? [],
    shipment: {
      carrierName: dto.carrier_name,
      vehicleNo: dto.vehicle_no,
      driverName: dto.driver_name,
      driverPhone: dto.driver_phone,
      trackingRef: dto.tracking_ref,
      expectedArrivalAt: dto.expected_arrival_at,
      notes: dto.shipment_notes,
    },
    lines: (dto.lines ?? []).map(mapTransferLine).sort((a, b) => a.lineNo - b.lineNo),
    vouchers: (dto.vouchers ?? []).map((voucher) => ({
      id: voucher.id,
      type: voucher.voucher_type,
      number: voucher.voucher_number,
      notes: voucher.notes,
      createdAt: voucher.created_at,
    })),
    events: (dto.events ?? [])
      .map((event) => ({
        id: event.id,
        type: event.event_type,
        fromStatus: event.from_status,
        toStatus: event.to_status,
        voucherId: event.voucher_id,
        notes: event.notes,
        createdAt: event.created_at,
        createdBy: event.created_by,
      }))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export function mapChainVoucher(dto: ChainVoucherDto): ChainVoucher {
  return {
    id: dto.id,
    type: dto.voucher_type,
    number: dto.voucher_number,
    notes: dto.notes,
    createdAt: dto.created_at,
    lines: dto.lines.map((line) => ({
      id: line.id,
      itemName: line.item_name,
      batchId: line.batch_id,
      batchNo: line.batch_no,
      locationCode: line.location_code,
      qty: line.qty,
      unitCost: line.unit_cost,
      varianceType: line.variance_type,
      notes: line.notes,
    })),
    journalEntries: dto.journal_entries.map((entry) => ({
      id: entry.id,
      entryNumber: entry.entry_number,
    })),
  };
}

export function mapInTransitRow(dto: InTransitRowDto): InTransitRow {
  return {
    key: dto.transfer_line_id + (dto.batch_id ?? ""),
    transferId: dto.transfer_id,
    transferNumber: dto.transfer_number,
    sourceWarehouseId: dto.source_warehouse_id,
    destinationWarehouseId: dto.destination_warehouse_id,
    issuedAt: dto.issued_at,
    expectedArrivalAt: dto.expected_arrival_at,
    itemId: dto.item_id,
    itemName: dto.item_name,
    batchId: dto.batch_id,
    batchNo: dto.batch_no,
    qty: dto.qty,
    value: dto.value,
  };
}

export function mapBatchTraceRow(dto: BatchTraceRowDto): BatchTraceRow {
  return {
    key: dto.voucher_id + dto.batch_id,
    transferId: dto.transfer_id,
    transferNumber: dto.transfer_number,
    voucherType: dto.voucher_type,
    voucherNumber: dto.voucher_number,
    createdAt: dto.voucher_created_at,
    sourceWarehouseId: dto.source_warehouse_id,
    destinationWarehouseId: dto.destination_warehouse_id,
    qty: dto.qty,
    varianceType: dto.variance_type,
  };
}

export function mapTemplate(dto: TransferTemplateDto): TransferTemplate {
  return {
    id: dto.id,
    name: dto.name,
    sourceWarehouseId: dto.source_warehouse_id,
    destinationWarehouseId: dto.destination_warehouse_id,
    lines: dto.lines.map((line) => ({
      itemId: line.item_id,
      qty: String(line.qty),
      uomId: line.uom_id,
    })),
    notes: dto.notes,
  };
}

const HOUR = 3_600_000;

/*
 * Late (§4.9): in transit for more than 24
 * hours, or past the expected arrival.
 */
export function isOverdue(
  transfer: Pick<Transfer, "status" | "issuedAt" | "shipment">,
  now: number = Date.now(),
): boolean {
  if (transfer.status !== "in_transit") {
    return false;
  }

  const issued = transfer.issuedAt ? Date.parse(transfer.issuedAt) : NaN;
  const expected = transfer.shipment.expectedArrivalAt
    ? Date.parse(transfer.shipment.expectedArrivalAt)
    : NaN;

  return (Number.isFinite(issued) && now - issued > 24 * HOUR) || (Number.isFinite(expected) && now > expected);
}

const positive = (value: string | number) => Number(value) > 0.00001;

export interface TransferPermissions {
  update: boolean;
  submit: boolean;
  approve: boolean;
  reject: boolean;
  cancel: boolean;
  issue: boolean;
  shipment: boolean;
  recall: boolean;
  receive: boolean;
  returnStock: boolean;
  writeOff: boolean;
  finalize: boolean;
  reverse: boolean;
}

export type TransferActions = TransferPermissions;

/*
 * Buttons per status (§4.12 + APR §5):
 *   draft             edit · submit · cancel
 *   pending_approval  approve (never the one
 *                     who made / submitted it)
 *                     · reject · cancel; with
 *                     approval levels, approve /
 *                     reject only when it's my
 *                     turn (the inbox says)
 *   approved          issue · shipment · cancel
 *   in_transit        receive (something left
 *                     to receive) · return /
 *                     write off (something in
 *                     transit) · shipment ·
 *                     recall (nothing received)
 *   received          finalize
 *   closed            reverse (head office)
 *   cancelled / reversed   view only
 */
export function transferActions(
  transfer: Pick<Transfer, "status" | "createdBy" | "submittedBy" | "lines"> & { approval?: Transfer["approval"] },
  can: TransferPermissions,
  me: string | null,
  myTurn = false,
): TransferActions {
  const status = transfer.status;
  const levels = transfer.approval?.mode === "policy";
  const own = Boolean(me) && (transfer.createdBy === me || transfer.submittedBy === me);
  const awaiting = transfer.lines.some((line) => positive(line.awaitingReceiptQty));
  const inTransit = transfer.lines.some((line) => positive(line.inTransitQty));
  const nothingReceived = transfer.lines.every((line) => !positive(line.receivedQty));

  return {
    update: status === "draft" && can.update,
    submit: status === "draft" && can.submit,
    approve: status === "pending_approval" && (levels ? myTurn : can.approve && !own),
    reject: status === "pending_approval" && (levels ? myTurn : can.reject),
    cancel: (status === "draft" || status === "pending_approval" || status === "approved") && can.cancel,
    issue: status === "approved" && can.issue,
    shipment: (status === "approved" || status === "in_transit") && can.shipment,
    recall: status === "in_transit" && nothingReceived && can.recall,
    receive: status === "in_transit" && awaiting && can.receive,
    returnStock: status === "in_transit" && inTransit && can.returnStock,
    writeOff: status === "in_transit" && inTransit && can.writeOff,
    finalize: status === "received" && can.finalize,
    reverse: status === "closed" && can.reverse,
  };
}

/*
 * ==========================================
 * WHAT'S LEFT TO DO
 * ==========================================
 *
 * in_transit, nothing left to receive, but
 * some stock still in transit (rejected on
 * receipt, §4.7: "stays in transit until
 * returned or written off") → return it to
 * the sender or write it off; then the
 * server moves it to "received" by itself.
 * received → close it (finalize).
 */
export type TransferNextStep =
  | {
      kind: "resolve";
      lines: {
        lineId: string;
        itemName: string;
        baseUomId: string;
        qty: string;
        reason: RejectionReason | null;
      }[];
      canReturn: boolean;
      canWriteOff: boolean;
    }
  | { kind: "finalize"; canFinalize: boolean };

export function transferNextStep(
  transfer: Pick<Transfer, "status" | "lines">,
  actions: Pick<TransferActions, "returnStock" | "writeOff" | "finalize">,
): TransferNextStep | null {
  if (transfer.status === "received") {
    return { kind: "finalize", canFinalize: actions.finalize };
  }

  if (transfer.status !== "in_transit") {
    return null;
  }

  const awaiting = transfer.lines.some((line) => positive(line.awaitingReceiptQty));
  const left = transfer.lines.filter((line) => positive(line.inTransitQty));

  if (awaiting || left.length === 0) {
    return null;
  }

  return {
    kind: "resolve",
    lines: left.map((line) => ({
      lineId: line.id,
      itemName: line.itemName,
      baseUomId: line.baseUomId,
      qty: line.inTransitQty,
      reason: positive(line.rejectedPendingQty) ? line.rejectionReason : null,
    })),
    canReturn: actions.returnStock,
    canWriteOff: actions.writeOff,
  };
}

/*
 * Main path, for the progress steps on the
 * transfer page.
 */
export const TRANSFER_PATH: TransferStatus[] = [
  "draft",
  "pending_approval",
  "approved",
  "in_transit",
  "received",
  "closed",
];

export function pathIndex(status: TransferStatus): number {
  return TRANSFER_PATH.indexOf(status);
}

/*
 * ---------- request form (draft) ----------
 */
export const TRANSFER_LINES_MAX = 200;

export const TRANSFER_NOTES_MAX = 500;

export const TRANSFER_REASON_MIN = 3;

export const TRANSFER_REASON_MAX = 500;

const transferLineSchema = z.object({
  key: z.string(),

  /*
   * Saved line (editing a draft).
   */
  id: z.string().optional(),
  itemId: z.string().min(1, "movements.form.errors.itemRequired"),
  qty: z
    .string()
    .trim()
    .min(1, "movements.form.errors.qtyRequired")
    .refine((value) => (readQtyInput(value) ?? 0) > 0, "movements.form.errors.qtyInvalid"),
  uomId: z.string().min(1, "movements.form.errors.unitRequired"),
  batchId: z.string(),
  fromLocationId: z.string(),
  notes: z.string().max(TRANSFER_NOTES_MAX, "movements.form.errors.tooLong"),
});

export const transferFormSchema = z
  .object({
    sourceWarehouseId: z.string().min(1, "transfers.form.sourceRequired"),
    destinationWarehouseId: z.string().min(1, "transfers.form.destinationRequired"),
    notes: z.string().max(TRANSFER_NOTES_MAX, "movements.form.errors.tooLong"),
    lines: z.array(transferLineSchema).max(TRANSFER_LINES_MAX, "transfers.form.tooManyLines"),
  })
  .superRefine((values, ctx) => {
    if (values.sourceWarehouseId && values.sourceWarehouseId === values.destinationWarehouseId) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationWarehouseId"],
        message: "transfers.form.sameWarehouse",
      });
    }
  });

export type TransferFormValues = z.infer<typeof transferFormSchema>;

export type TransferLineValues = TransferFormValues["lines"][number];

let lineSeq = 0;

export function newTransferLine(over: Partial<TransferLineValues> = {}): TransferLineValues {
  lineSeq += 1;

  return {
    key: `new-${lineSeq}`,
    itemId: "",
    qty: "",
    uomId: "",
    batchId: "",
    fromLocationId: "",
    notes: "",
    ...over,
  };
}

export function newTransferForm(over: Partial<TransferFormValues> = {}): TransferFormValues {
  return {
    sourceWarehouseId: "",
    destinationWarehouseId: "",
    notes: "",
    lines: [newTransferLine()],
    ...over,
  };
}

export function transferToForm(transfer: Transfer): TransferFormValues {
  return {
    sourceWarehouseId: transfer.sourceWarehouseId,
    destinationWarehouseId: transfer.destinationWarehouseId,
    notes: transfer.notes ?? "",
    lines: transfer.lines.map((line) => ({
      key: line.id,
      id: line.id,
      itemId: line.itemId,
      qty: String(Number(line.qtyEntered)),
      uomId: line.uomEnteredId,
      batchId: line.batchId ?? "",
      fromLocationId: line.fromLocationId ?? "",
      notes: line.notes ?? "",
    })),
  };
}

export function toTransferLineRequest(line: TransferLineValues): TransferLineRequestDto {
  const body: TransferLineRequestDto = {
    item_id: line.itemId,
    qty: readQtyInput(line.qty) ?? 0,
    uom_id: line.uomId,
  };

  if (line.batchId) {
    body.batch_id = line.batchId;
  }

  if (line.fromLocationId) {
    body.from_location_id = line.fromLocationId;
  }

  if (line.notes.trim()) {
    body.notes = line.notes.trim();
  }

  return body;
}

export function toCreateTransferRequest(values: TransferFormValues): CreateTransferRequestDto {
  const body: CreateTransferRequestDto = {
    source_warehouse_id: values.sourceWarehouseId,
    destination_warehouse_id: values.destinationWarehouseId,
  };

  if (values.notes.trim()) {
    body.notes = values.notes.trim();
  }

  if (values.lines.length > 0) {
    body.lines = values.lines.map(toTransferLineRequest);
  }

  return body;
}

/*
 * Editing a draft is several calls (§4.5):
 * PATCH the header, POST new lines, PATCH
 * changed ones, DELETE removed ones.
 */
export function planTransferUpdate(
  original: Transfer,
  values: TransferFormValues,
): {
  header: UpdateTransferRequestDto | null;
  add: TransferLineRequestDto[];
  update: { lineId: string; body: UpdateTransferLineRequestDto }[];
  remove: string[];
} {
  const header: UpdateTransferRequestDto = {};

  if (values.sourceWarehouseId !== original.sourceWarehouseId) {
    header.source_warehouse_id = values.sourceWarehouseId;
  }

  if (values.destinationWarehouseId !== original.destinationWarehouseId) {
    header.destination_warehouse_id = values.destinationWarehouseId;
  }

  const notes = values.notes.trim();

  if (notes !== (original.notes ?? "")) {
    header.notes = notes || null;
  }

  const sourceChanged = Boolean(header.source_warehouse_id);
  const kept = new Set(values.lines.map((line) => line.id).filter(Boolean));
  const add: TransferLineRequestDto[] = [];
  const update: { lineId: string; body: UpdateTransferLineRequestDto }[] = [];

  for (const line of values.lines) {
    const saved = line.id ? original.lines.find((entry) => entry.id === line.id) : undefined;

    /*
     * A new item on an old row = a new line.
     */
    if (!saved || saved.itemId !== line.itemId) {
      add.push(toTransferLineRequest(line));

      if (saved) {
        kept.delete(saved.id);
      }

      continue;
    }

    const body: UpdateTransferLineRequestDto = {};
    const qty = readQtyInput(line.qty) ?? 0;

    if (qty !== Number(saved.qtyEntered) || line.uomId !== saved.uomEnteredId) {
      body.qty = qty;
      body.uom_id = line.uomId;
    }

    if (line.batchId !== (saved.batchId ?? "")) {
      body.batch_id = line.batchId || null;
    }

    /*
     * The server clears shelves when the source
     * changes; send the new one when picked.
     */
    if (line.fromLocationId !== (sourceChanged ? "" : (saved.fromLocationId ?? ""))) {
      body.from_location_id = line.fromLocationId || null;
    }

    if (line.notes.trim() !== (saved.notes ?? "")) {
      body.notes = line.notes.trim() || null;
    }

    if (Object.keys(body).length > 0) {
      update.push({ lineId: saved.id, body });
    }
  }

  return {
    header: Object.keys(header).length > 0 ? header : null,
    add,
    update,
    remove: original.lines.filter((line) => !kept.has(line.id)).map((line) => line.id),
  };
}

export interface Shortage {
  lineId: string | null;

  /*
   * P3 §3: every line of the item (line_id is
   * only the first one).
   */
  lineIds: string[];
  itemId: string;
  requestedQty: string;
  availableQty: string;
}

/*
 * 409 INSUFFICIENT_STOCK on submit: per line
 * (batch / shelf asked) or per item.
 */
export function shortagesFromError(error: unknown): Shortage[] {
  const raw = toApiError(error).data?.shortages;

  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
    .map((entry) => {
      const lineId = typeof entry.line_id === "string" ? entry.line_id : null;
      const lineIds = Array.isArray(entry.line_ids) ? entry.line_ids.filter((id): id is string => typeof id === "string" && id !== "") : [];

      return {
        lineId,
        lineIds: lineIds.length ? lineIds : lineId ? [lineId] : [],
        itemId: String(entry.item_id ?? ""),
        requestedQty: String(entry.requested_qty ?? "0"),
        availableQty: String(entry.available_qty ?? "0"),
      };
    });
}

/*
 * The lines a shortage marks: the ones the
 * server named, else every line of the item.
 * `perItem` = the amounts are the item's total
 * over several lines.
 */
export function shortageLines<TLine extends { id: string; itemId: string }>(shortage: Shortage, lines: readonly TLine[]): { lines: TLine[]; perItem: boolean } {
  const named = shortage.lineIds.length ? lines.filter((line) => shortage.lineIds.includes(line.id)) : [];
  const picked = named.length ? named : lines.filter((line) => line.itemId === shortage.itemId);

  return { lines: picked, perItem: !named.length || named.length > 1 };
}

/*
 * ---------- shipment ----------
 */
export const shipmentFormSchema = z.object({
  carrierName: z.string().max(100, "movements.form.errors.tooLong"),
  vehicleNo: z.string().max(50, "movements.form.errors.tooLong"),
  driverName: z.string().max(100, "movements.form.errors.tooLong"),
  driverPhone: z.string().max(30, "movements.form.errors.tooLong"),
  /* After-test §B: checked in ShipmentFields (international format). */
  trackingRef: z.string().max(100, "movements.form.errors.tooLong"),

  /*
   * datetime-local text (local time).
   */
  expectedArrival: z.string(),
  notes: z.string().max(TRANSFER_NOTES_MAX, "movements.form.errors.tooLong"),
});

export type ShipmentFormValues = z.infer<typeof shipmentFormSchema>;

function toLocalInput(isoText: string | null): string {
  if (!isoText) {
    return "";
  }

  const date = new Date(isoText);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function shipmentToForm(transfer: Pick<Transfer, "shipment">): ShipmentFormValues {
  const shipment = transfer.shipment;

  return {
    carrierName: shipment.carrierName ?? "",
    vehicleNo: shipment.vehicleNo ?? "",
    driverName: shipment.driverName ?? "",
    driverPhone: shipment.driverPhone ?? "",
    trackingRef: shipment.trackingRef ?? "",
    expectedArrival: toLocalInput(shipment.expectedArrivalAt),
    notes: shipment.notes ?? "",
  };
}

/*
 * `clear`: PATCH …/shipment — an emptied field
 * is sent as null. Issue: empty fields are
 * left out.
 */
export function toShipmentRequest(values: ShipmentFormValues, clear: boolean): Partial<ShipmentDto> {
  const pairs: [keyof ShipmentDto, string][] = [
    ["carrier_name", values.carrierName],
    ["vehicle_no", values.vehicleNo],
    ["driver_name", values.driverName],
    ["driver_phone", values.driverPhone],
    ["tracking_ref", values.trackingRef],
    ["expected_arrival_at", values.expectedArrival ? new Date(values.expectedArrival).toISOString() : ""],
    ["shipment_notes", values.notes],
  ];

  const body: Partial<ShipmentDto> = {};

  for (const [key, raw] of pairs) {
    const value = raw.trim();

    if (value) {
      body[key] = value;
    } else if (clear) {
      body[key] = null;
    }
  }

  return body;
}

/*
 * ---------- goods issue ----------
 *
 * Every line goes out in full unless changed;
 * less than approved needs a reason; 0 = the
 * line didn't go.
 */
export interface IssueLineValues {
  lineId: string;
  qty: string;
  shortReason: string;
}

export function issueDefaults(lines: readonly TransferLine[]): IssueLineValues[] {
  return lines.map((line) => ({
    lineId: line.id,
    qty: String(Number(line.requestedQty)),
    shortReason: "",
  }));
}

export type LineErrors = Record<string, string>;

export function validateIssue(lines: readonly TransferLine[], values: readonly IssueLineValues[]): LineErrors {
  const errors: LineErrors = {};
  let total = 0;

  for (const value of values) {
    const line = lines.find((entry) => entry.id === value.lineId);
    const qty = readQtyInput(value.qty);

    if (!line) {
      continue;
    }

    if (qty === null) {
      errors[value.lineId] = "transfers.issue.qtyInvalid";
      continue;
    }

    if (qty > Number(line.requestedQty) + 0.00001) {
      errors[value.lineId] = "transfers.issue.moreThanApproved";
      continue;
    }

    if (qty < Number(line.requestedQty) - 0.00001 && !value.shortReason.trim()) {
      errors[value.lineId] = "transfers.issue.reasonRequired";
    }

    total += qty;
  }

  if (Object.keys(errors).length === 0 && total <= 0) {
    errors._form = "transfers.issue.nothing";
  }

  return errors;
}

export function toGoodsIssueRequest(
  lines: readonly TransferLine[],
  values: readonly IssueLineValues[],
  shipment: ShipmentFormValues,
  notes: string,
): GoodsIssueRequestDto {
  const body: GoodsIssueRequestDto = {};
  const changed = values
    .map((value) => {
      const line = lines.find((entry) => entry.id === value.lineId);
      const qty = readQtyInput(value.qty) ?? 0;

      if (!line || Math.abs(qty - Number(line.requestedQty)) < 0.00001) {
        return null;
      }

      return {
        line_id: value.lineId,
        qty,
        short_reason: value.shortReason.trim() || undefined,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  if (changed.length > 0) {
    body.lines = changed;
  }

  const ship = toShipmentRequest(shipment, false);

  if (Object.keys(ship).length > 0) {
    body.shipment = ship;
  }

  if (notes.trim()) {
    body.notes = notes.trim();
  }

  return body;
}

/*
 * ---------- goods receipt ----------
 *
 * received + rejected ≤ awaiting; a rejection
 * needs its reason. Lines left at 0 / 0 are
 * not sent; at least one line must move.
 */
export interface ReceiptLineValues {
  lineId: string;
  received: string;
  rejected: string;
  reason: RejectionReason | "";
  toLocationId: string;
}

export function receiptDefaults(lines: readonly TransferLine[]): ReceiptLineValues[] {
  return lines
    .filter((line) => positive(line.awaitingReceiptQty))
    .map((line) => ({
      lineId: line.id,
      received: String(Number(line.awaitingReceiptQty)),
      rejected: "",
      reason: "",
      toLocationId: "",
    }));
}

const readOrZero = (raw: string) => (raw.trim() === "" ? 0 : readQtyInput(raw));

export function validateReceipt(lines: readonly TransferLine[], values: readonly ReceiptLineValues[]): LineErrors {
  const errors: LineErrors = {};
  let total = 0;

  for (const value of values) {
    const line = lines.find((entry) => entry.id === value.lineId);
    const received = readOrZero(value.received);
    const rejected = readOrZero(value.rejected);

    if (!line) {
      continue;
    }

    if (received === null || rejected === null) {
      errors[value.lineId] = "transfers.receive.qtyInvalid";
      continue;
    }

    if (received + rejected > Number(line.awaitingReceiptQty) + 0.00001) {
      errors[value.lineId] = "transfers.receive.moreThanAwaiting";
      continue;
    }

    if (rejected > 0 && !value.reason) {
      errors[value.lineId] = "transfers.receive.reasonRequired";
      continue;
    }

    total += received + rejected;
  }

  if (Object.keys(errors).length === 0 && total <= 0) {
    errors._form = "transfers.receive.nothing";
  }

  return errors;
}

export function toGoodsReceiptRequest(values: readonly ReceiptLineValues[], notes: string): GoodsReceiptRequestDto {
  const body: GoodsReceiptRequestDto = {
    lines: values
      .map((value) => {
        const received = readOrZero(value.received) ?? 0;
        const rejected = readOrZero(value.rejected) ?? 0;

        if (received <= 0 && rejected <= 0) {
          return null;
        }

        return {
          line_id: value.lineId,
          received_qty: received,
          ...(rejected > 0 ? { rejected_qty: rejected, rejection_reason: value.reason || undefined } : {}),
          ...(value.toLocationId ? { to_location_id: value.toLocationId } : {}),
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null),
  };

  if (notes.trim()) {
    body.notes = notes.trim();
  }

  return body;
}

/*
 * ---------- return to source / write off ----------
 *
 * Both take stock that is still in transit
 * (qty ≤ in_transit_qty).
 *
 * A return never names a shelf: the one who
 * sends it back doesn't choose a shelf in
 * someone else's warehouse — the server puts
 * it back where the line came from (§4.7, no
 * to_location_id), and the sending warehouse
 * moves it if it wants.
 */
export interface InTransitLineValues {
  lineId: string;
  qty: string;
  varianceType: VarianceType | "";
  notes: string;
}

export function inTransitDefaults(lines: readonly TransferLine[], mode: "return" | "writeOff"): InTransitLineValues[] {
  return lines
    .filter((line) => positive(line.inTransitQty))
    .map((line) => ({
      lineId: line.id,

      /*
       * Rejected stock is what usually comes
       * back; start there.
       */
      qty: mode === "return" && positive(line.rejectedPendingQty) ? String(Number(line.rejectedPendingQty)) : "",
      varianceType: "",
      notes: "",
    }));
}

export function validateInTransit(
  lines: readonly TransferLine[],
  values: readonly InTransitLineValues[],
  mode: "return" | "writeOff",
): LineErrors {
  const errors: LineErrors = {};
  let total = 0;

  for (const value of values) {
    const line = lines.find((entry) => entry.id === value.lineId);
    const qty = readOrZero(value.qty);

    if (!line) {
      continue;
    }

    if (qty === null) {
      errors[value.lineId] = "transfers.inTransit.qtyInvalid";
      continue;
    }

    if (qty > Number(line.inTransitQty) + 0.00001) {
      errors[value.lineId] = "transfers.inTransit.moreThanInTransit";
      continue;
    }

    if (mode === "writeOff" && qty > 0 && !value.varianceType) {
      errors[value.lineId] = "transfers.writeOff.typeRequired";
      continue;
    }

    total += qty;
  }

  if (Object.keys(errors).length === 0 && total <= 0) {
    errors._form = "transfers.inTransit.nothing";
  }

  return errors;
}

export function toReturnRequest(values: readonly InTransitLineValues[], reason: string): ReturnRequestDto {
  const body: ReturnRequestDto = {
    lines: values
      .filter((value) => (readOrZero(value.qty) ?? 0) > 0)
      .map((value) => ({
        line_id: value.lineId,
        qty: readOrZero(value.qty) ?? 0,
      })),
  };

  if (reason.trim()) {
    body.reason = reason.trim();
  }

  return body;
}

export function toVarianceRequest(values: readonly InTransitLineValues[]): VarianceRequestDto {
  return {
    lines: values
      .filter((value) => (readOrZero(value.qty) ?? 0) > 0 && value.varianceType)
      .map((value) => ({
        line_id: value.lineId,
        qty: readOrZero(value.qty) ?? 0,
        variance_type: value.varianceType as VarianceType,
        ...(value.notes.trim() ? { notes: value.notes.trim() } : {}),
      })),
  };
}

/*
 * ---------- templates ----------
 */
export const TEMPLATE_NAME_MAX = 100;

export function toTemplateRequest(name: string, values: TransferFormValues): CreateTemplateRequestDto {
  const body: CreateTemplateRequestDto = {
    name: name.trim(),
    source_warehouse_id: values.sourceWarehouseId,
    destination_warehouse_id: values.destinationWarehouseId,
    lines: values.lines.map((line) => ({
      item_id: line.itemId,
      qty: readQtyInput(line.qty) ?? 0,
      uom_id: line.uomId,
    })),
  };

  if (values.notes.trim()) {
    body.notes = values.notes.trim();
  }

  return body;
}

/*
 * ==========================================
 * WHAT PEOPLE WANT TO DO (after-test §D)
 * ==========================================
 *
 * - "request": goods FOR my warehouse —
 *   pick "To" (mine) first; "From" lists the
 *   warehouses linked to send there
 *   (GET …/sources). The sender approves and
 *   ships; I receive.
 * - "send": goods FROM my warehouse
 *   (distribute, or return to a main one) —
 *   pick "From" first; "To" follows its links
 *   (GET …/targets).
 *
 * Default: a branch user (all their
 * warehouses belong to a branch) usually
 * requests; a whole-restaurant user sends.
 * A saved draft opens as "send"; ?to=… as
 * "request".
 */
export type TransferIntent = "request" | "send";

export function transferIntentDefault({
  editing,
  sourceIsMine = true,
  presetTo,
  warehouses,
}: {
  editing: boolean;

  /*
   * Editing: the sending warehouse is one of
   * mine → I'm sending; otherwise I asked for
   * it.
   */
  sourceIsMine?: boolean;
  presetTo: string;
  warehouses: readonly { branchId: string | null }[];
}): TransferIntent {
  if (editing) {
    return sourceIsMine ? "send" : "request";
  }

  if (presetTo) {
    return "request";
  }

  return warehouses.length > 0 && warehouses.every((warehouse) => Boolean(warehouse.branchId))
    ? "request"
    : "send";
}

/*
 * Branch warehouse → main warehouse.
 */
export function isReturnRoute(
  sourceType: "parent" | "child" | "store" | null | undefined,
  destinationType: "parent" | "child" | "store" | null | undefined,
): boolean {
  return sourceType === "child" && destinationType === "parent";
}

/*
 * ==========================================
 * WHERE A LINE'S GOODS COME FROM
 * ==========================================
 *
 * "Request" (for my warehouse): items from
 * GET /transfers/source-stock, never a shelf
 * or batch — the sender's issue takes them
 * (nearest expiry first).
 *
 * "Send" (from my warehouse): items, shelves
 * and batches from GET
 * /inventory/location-balances of my
 * warehouse — the shelf is required, and the
 * batch too when there are batches on it.
 */
export function mapSourceStock(dto: SourceStockDto): SourceStockItem {
  return {
    id: dto.item_id,
    sku: dto.sku,
    name: dto.name,
    baseUomId: dto.base_uom_id,
    baseUomCode: dto.base_uom_code,
    baseUomName: dto.base_uom_name,
    qtyAvailable: dto.qty_available,
  };
}

/*
 * One row of GET /inventory/location-balances
 * (item + shelf + batch).
 */
export interface ShelfStockRow {
  locationId: string | null;
  locationCode: string | null;
  locationName: string | null;
  itemId: string;
  itemSku: string | null;
  itemName: string;
  batchId: string | null;
  batchNo: string | null;
  expiryDate: string | null;
  qtyOnHand: string;
}

export interface StockedItem {
  id: string;
  name: string;
  sku: string | null;
  qty: number;
}

export interface LineShelf {
  id: string;
  code: string;
  name: string;
  qty: number;
}

export interface LineBatch {
  id: string;
  batchNo: string;
  expiryDate: string | null;
  qty: number;
}

const positiveQty = (value: string) => {
  const qty = Number(value);

  return Number.isFinite(qty) && qty > 0 ? qty : 0;
};

/*
 * Items with stock in the warehouse, by name.
 */
export function stockedItems(rows: readonly ShelfStockRow[], locale = "en"): StockedItem[] {
  const byItem = new Map<string, StockedItem>();

  for (const row of rows) {
    const qty = positiveQty(row.qtyOnHand);

    if (qty === 0) {
      continue;
    }

    const current = byItem.get(row.itemId);

    if (current) {
      current.qty += qty;
    } else {
      byItem.set(row.itemId, { id: row.itemId, name: row.itemName, sku: row.itemSku, qty });
    }
  }

  return [...byItem.values()].sort((a, b) => a.name.localeCompare(b.name, locale));
}

/*
 * The shelves holding the item (and how much
 * isn't on any shelf).
 */
export function shelvesForItem(
  rows: readonly ShelfStockRow[],
  itemId: string,
  locale = "en",
): { shelves: LineShelf[]; unassignedQty: number } {
  const byShelf = new Map<string, LineShelf>();
  let unassignedQty = 0;

  for (const row of rows) {
    const qty = positiveQty(row.qtyOnHand);

    if (row.itemId !== itemId || qty === 0) {
      continue;
    }

    if (!row.locationId) {
      unassignedQty += qty;
      continue;
    }

    const current = byShelf.get(row.locationId);

    if (current) {
      current.qty += qty;
    } else {
      byShelf.set(row.locationId, {
        id: row.locationId,
        code: row.locationCode ?? "",
        name: row.locationName ?? "",
        qty,
      });
    }
  }

  return {
    shelves: [...byShelf.values()].sort((a, b) => a.code.localeCompare(b.code, locale)),
    unassignedQty,
  };
}

/*
 * The item's batches on one shelf (null = not
 * on a shelf), nearest expiry first.
 */
export function batchesOnShelf(
  rows: readonly ShelfStockRow[],
  itemId: string,
  locationId: string | null,
): LineBatch[] {
  const byBatch = new Map<string, LineBatch>();

  for (const row of rows) {
    const qty = positiveQty(row.qtyOnHand);

    if (row.itemId !== itemId || !row.batchId || qty === 0 || (row.locationId ?? null) !== locationId) {
      continue;
    }

    const current = byBatch.get(row.batchId);

    if (current) {
      current.qty += qty;
    } else {
      byBatch.set(row.batchId, {
        id: row.batchId,
        batchNo: row.batchNo ?? "",
        expiryDate: row.expiryDate,
        qty,
      });
    }
  }

  return [...byBatch.values()].sort((a, b) =>
    (a.expiryDate ?? "9999-12-31").localeCompare(b.expiryDate ?? "9999-12-31"),
  );
}

/*
 * "Send": what's missing on a line. The shelf
 * is needed when the item is on any shelf;
 * the batch when the chosen shelf holds
 * batches.
 */
export function lineSourceProblems(
  rows: readonly ShelfStockRow[],
  line: { itemId: string; fromLocationId: string; batchId: string },
): { shelf: boolean; batch: boolean } {
  if (!line.itemId) {
    return { shelf: false, batch: false };
  }

  const { shelves } = shelvesForItem(rows, line.itemId);
  const shelfNeeded = shelves.length > 0;

  if (shelfNeeded && !shelves.some((shelf) => shelf.id === line.fromLocationId)) {
    return { shelf: true, batch: false };
  }

  const batches = batchesOnShelf(rows, line.itemId, shelfNeeded ? line.fromLocationId : null);

  return {
    shelf: false,
    batch: batches.length > 0 && !batches.some((batch) => batch.id === line.batchId),
  };
}

/*
 * "Request": a line never names a shelf or
 * batch.
 */
export function withoutLineSources(values: TransferFormValues): TransferFormValues {
  return {
    ...values,
    lines: values.lines.map((line) => ({ ...line, fromLocationId: "", batchId: "" })),
  };
}

/*
 * The quantity in the base unit is more than
 * is available.
 */
export function exceedsAvailable(qtyInput: string, factorToBase: number, available: string): boolean {
  const qty = readQtyInput(qtyInput);
  const limit = Number(available);

  if (qty === null || !Number.isFinite(limit)) {
    return false;
  }

  return qty * factorToBase > limit + 1e-9;
}
