import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  apiGet,
  apiSend,
  DECIMAL,
  toNumber,
  usePurMutation,
  usePurQuery,
  type Page,
} from "../pur-api";

import type {
  DocEvent,
} from "./doc-common";

/*
 * ==========================================
 * GOODS RECEIPTS & QUALITY CHECK (PUR v1.1 §7)
 * ==========================================
 *
 * draft → posted → reversed; cancelled.
 * qc_status: not_required, pending, passed,
 * partial, rejected.
 *
 * Accepted stock enters the warehouse; rejected
 * stock never does and needs a reason code.
 * Numbers go as JSON numbers (§0.2).
 */
export const RECEIPT_STATUSES = ["draft", "posted", "reversed", "cancelled"] as const;

export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number];

export type QcStatus = "not_required" | "pending" | "passed" | "partial" | "rejected";

export const QC_TONE: Record<QcStatus, "neutral" | "warning" | "success" | "primary" | "danger"> = {
  not_required: "neutral",
  pending: "warning",
  passed: "success",
  partial: "primary",
  rejected: "danger",
};

export const REJECT_CODES = ["damaged", "expired", "wrong_item", "quality", "temperature", "packaging", "other"] as const;

export interface ReceiptLine {
  id: string;
  line_no: number;
  order_line_id: string | null;
  item_id: string;
  uom_id: string;
  qty_received: string;
  qty_rejected: string;
  unit_cost: string;
  tax_group_code: string | null;
  batch_no: string | null;
  expiry_date: string | null;
  location_id: string | null;
  reject_reason: string | null;
  reject_reason_code: string | null;
  qty_returned: string;
  qty_invoiced: string;
  total_cost: string;
  item_name: string | null;
  uom_code: string | null;
}

export interface ReceiptListItem {
  id: string;
  grn_number: string;
  order_id: string | null;
  supplier_id: string;
  branch_id: string;
  warehouse_id: string;
  status: ReceiptStatus;
  receipt_date: string;
  delivery_note_no: string | null;
  notes: string | null;
  reverse_reason: string | null;
  cancel_reason: string | null;
  qc_status: QcStatus;
  qc_notes: string | null;
  over_receipt_approved_at: string | null;
  over_receipt_reason: string | null;
  supplier_name: string | null;
  warehouse_name: string | null;
  order_number: string | null;
  total_cost: string;
}

export interface GoodsReceipt extends ReceiptListItem {
  lines: ReceiptLine[];
  events?: DocEvent[];

  /*
   * 2026-11 (details only): the receipt's
   * entry and its reversals.
   */
  journal_entries?: { id: string; entry_number: string; status?: string | null }[];
}

export interface RejectReason {
  code: string;
  name_en: string;
  name_ar: string;
}

export interface ReceiptLineValues {
  key: string;
  order_line_id: string;
  item_id: string;
  item_name: string;
  uom_id: string;
  qty_received: string;
  qty_rejected: string;
  unit_cost: string;
  batch_no: string;
  expiry_date: string;
  location_id: string;
  reject_reason_code: string;
  reject_reason: string;
}

export interface ReceiptValues {
  supplier_id: string;
  warehouse_id: string;
  receipt_date: string;
  delivery_note_no: string;
  notes: string;
  lines: ReceiptLineValues[];
}

function plain(value: string | null | undefined): string {
  return value === null || value === undefined ? "" : String(Number(value));
}

export function receiptLineValues(line: ReceiptLine): ReceiptLineValues {
  return {
    key: line.id,
    order_line_id: line.order_line_id ?? "",
    item_id: line.item_id,
    item_name: line.item_name ?? "",
    uom_id: line.uom_id,
    qty_received: plain(line.qty_received),
    qty_rejected: Number(line.qty_rejected) > 0 ? plain(line.qty_rejected) : "",
    unit_cost: plain(line.unit_cost),
    batch_no: line.batch_no ?? "",
    expiry_date: line.expiry_date ?? "",
    location_id: line.location_id ?? "",
    reject_reason_code: line.reject_reason_code ?? "",
    reject_reason: line.reject_reason ?? "",
  };
}

export function receiptValues(receipt: GoodsReceipt): ReceiptValues {
  return {
    supplier_id: receipt.supplier_id,
    warehouse_id: receipt.warehouse_id,
    receipt_date: receipt.receipt_date,
    delivery_note_no: receipt.delivery_note_no ?? "",
    notes: receipt.notes ?? "",
    lines: receipt.lines.map(receiptLineValues),
  };
}

/*
 * The first thing wrong with a line, as an
 * error key; null when it can be sent. A
 * receipt without an order also needs the item,
 * unit and cost.
 */
export function receiptLineProblem(line: ReceiptLineValues, linked: boolean): string | null {
  if (!linked) {
    if (!line.item_id) return "docs.errors.item";
    if (!line.uom_id) return "docs.errors.unit";
    if (!DECIMAL.test(line.unit_cost.trim())) return "receipts.errors.cost";
  }

  const received = line.qty_received.trim();
  const rejected = line.qty_rejected.trim();

  if (!DECIMAL.test(received) || (rejected && !DECIMAL.test(rejected))) return "receipts.errors.qty";
  if (toNumber(received) + (rejected ? toNumber(rejected) : 0) <= 0) return "receipts.errors.qtyEmpty";
  if (rejected && toNumber(rejected) > 0 && !line.reject_reason_code) return "receipts.errors.reason";
  if (line.expiry_date && !isCalendarDay(line.expiry_date)) return "docs.errors.date";

  return null;
}

export function receiptProblem(values: ReceiptValues, linked: boolean): string | null {
  if (!linked && !values.supplier_id) return "docs.errors.supplier";
  if (!values.warehouse_id) return "docs.errors.warehouse";
  if (!values.receipt_date || !isCalendarDay(values.receipt_date)) return "docs.errors.date";
  if (!values.lines.length) return "docs.errors.noLines";

  for (const line of values.lines) {
    const problem = receiptLineProblem(line, linked);

    if (problem) return problem;
  }

  return null;
}

function lineBody(line: ReceiptLineValues, linked: boolean) {
  const rejected = line.qty_rejected.trim() ? toNumber(line.qty_rejected) : 0;

  return {
    ...(linked ? { order_line_id: line.order_line_id } : { item_id: line.item_id, uom_id: line.uom_id, unit_cost: toNumber(line.unit_cost) }),
    qty_received: toNumber(line.qty_received),
    ...(rejected > 0 ? { qty_rejected: rejected, reject_reason_code: line.reject_reason_code, ...(line.reject_reason.trim() ? { reject_reason: line.reject_reason.trim() } : {}) } : {}),
    ...(line.batch_no.trim() ? { batch_no: line.batch_no.trim() } : {}),
    ...(line.expiry_date ? { expiry_date: line.expiry_date } : {}),
    ...(line.location_id ? { location_id: line.location_id } : {}),
  };
}

/*
 * PATCH: the order and supplier don't change.
 */
export function receiptBody(values: ReceiptValues, editing: boolean, linked: boolean) {
  return {
    ...(editing ? {} : { supplier_id: values.supplier_id }),
    warehouse_id: values.warehouse_id,
    receipt_date: values.receipt_date,
    ...(values.delivery_note_no.trim() ? { delivery_note_no: values.delivery_note_no.trim() } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    lines: values.lines.map((line) => lineBody(line, linked)),
  };
}

export interface InspectValues {
  line_id: string;
  total: number;
  qty_received: string;
  reject_reason_code: string;
  reject_reason: string;
}

export function inspectValues(receipt: Pick<GoodsReceipt, "lines">): InspectValues[] {
  return receipt.lines.map((line) => ({
    line_id: line.id,
    total: Number(line.qty_received) + Number(line.qty_rejected),
    qty_received: plain(line.qty_received),
    reject_reason_code: line.reject_reason_code ?? "",
    reject_reason: line.reject_reason ?? "",
  }));
}

/*
 * The inspector moves quantity between accepted
 * and rejected: only the accepted is typed, so
 * each line's total can't change
 * (QC_TOTAL_CHANGED). null = not sendable.
 */
export function inspectBody(lines: readonly InspectValues[], notes: string): Record<string, unknown> | null {
  const out = [];

  for (const line of lines) {
    if (!DECIMAL.test(line.qty_received.trim())) return null;

    const accepted = toNumber(line.qty_received);

    if (accepted > line.total) return null;

    const rejected = Math.round((line.total - accepted) * 10000) / 10000;

    if (rejected > 0 && !line.reject_reason_code) return null;

    out.push({
      line_id: line.line_id,
      qty_received: accepted,
      qty_rejected: rejected,
      ...(rejected > 0 ? { reject_reason_code: line.reject_reason_code, ...(line.reject_reason.trim() ? { reject_reason: line.reject_reason.trim() } : {}) } : {}),
    });
  }

  return { lines: out, ...(notes.trim() ? { notes: notes.trim() } : {}) };
}

export type ReceiptAction = "edit" | "inspect" | "post" | "cancel" | "reverse";

export function receiptActions(status: ReceiptStatus, can: Record<"create" | "post" | "reverse" | "qc", boolean>): ReceiptAction[] {
  const out: ReceiptAction[] = [];

  if (status === "draft") {
    if (can.create) out.push("edit");
    if (can.qc) out.push("inspect");
    if (can.post) out.push("post");
    if (can.create) out.push("cancel");
  }

  if (status === "posted" && can.reverse) out.push("reverse");

  return out;
}

// ---------- hooks ----------
const BASE = "/purchasing/goods-receipts";

export function useReceipts(filters: { status?: string; search?: string; order_id?: string; supplier_id?: string; page: number; limit: number }, enabled = true) {
  return usePurQuery(["receipts", filters], () => apiGet<Page<ReceiptListItem>>(BASE, { ...filters }), enabled);
}

export function useReceipt(id: string) {
  return usePurQuery(["receipts", "one", id], () => apiGet<GoodsReceipt>(`${BASE}/${id}`), Boolean(id));
}

export function useRejectReasons(enabled = true) {
  return usePurQuery(["receipts", "reject-reasons"], () => apiGet<RejectReason[]>(`${BASE}/reject-reasons`), enabled);
}

export function useSaveReceipt() {
  return usePurMutation(({ id, body }: { id?: string; body: ReturnType<typeof receiptBody> }) =>
    id ? apiSend<GoodsReceipt>("patch", `${BASE}/${id}`, body) : apiSend<GoodsReceipt>("post", BASE, body),
  );
}

export function useReceiveOrder() {
  return usePurMutation((orderId: string) => apiSend<GoodsReceipt>("post", `${BASE}/from-order/${orderId}`, {}));
}

export function useReceiptAction() {
  return usePurMutation(({ id, action, body }: { id: string; action: "post" | "cancel" | "reverse" | "inspect" | "approve-over-receipt"; body?: Record<string, unknown> }) =>
    apiSend<GoodsReceipt>("post", `${BASE}/${id}/actions/${action}`, body),
  );
}
