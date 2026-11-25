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

import {
  reasonValid,
  type DocEvent,
} from "./doc-common";

/*
 * ==========================================
 * RETURNS, DEBIT NOTES, LANDED COSTS (PUR v1.1 §10–12)
 * ==========================================
 *
 * Linked return: draft → posted, qty as a STRING.
 * Unlinked (a defect found later): draft →
 * pending_approval → approved → posted, qty as a
 * number, reason of 5+ letters.
 */
export const RETURN_STATUSES = ["draft", "pending_approval", "approved", "posted", "reversed", "cancelled"] as const;

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export interface ReturnLine {
  id: string;
  line_no: number;
  receipt_line_id: string | null;
  item_id: string;
  item_name: string | null;
  uom_id: string;
  qty: string;
  unit_cost: string;
  tax_group_code: string | null;
  net_amount: string;
  tax_amount: string;
  reason: string | null;
  batch_no: string | null;
  /*
   * 2026-11: the cost that left the stock and
   * the input tax reversed (null on returns
   * posted before).
   */
  cost_amount?: string | null;
  posted_tax?: string | null;
}

export interface ReturnListItem {
  id: string;
  return_number: string;
  status: ReturnStatus;
  supplier_id: string;
  supplier_name: string | null;
  receipt_id: string | null;
  receipt_number: string | null;
  warehouse_id: string;
  return_date: string;
  reason: string;
  total: string;
  return_type: "linked" | "unlinked";
}

export interface SupplierReturn extends ReturnListItem {
  invoice_id: string | null;
  notes: string | null;
  subtotal: string;
  tax_total: string;
  approval_note: string | null;
  cancel_reason: string | null;
  lines: ReturnLine[];
  events?: DocEvent[];

  /*
   * 2026-11 — posted at cost: the stock-out
   * (issue voucher), the entries (one per
   * line), the auto debit note, and what can
   * still come back in cash. cost_amount /
   * tax_amount are null on returns posted
   * before: show total.
   */
  stock_movement_group_id?: string | null;
  journal_entry_id?: string | null;
  journal_entries?: { id: string; entry_number: string; status?: string | null }[];
  debit_note_id?: string | null;
  cost_amount?: string | null;
  tax_amount?: string | null;
  refunded_amount?: string | null;
  refundable_amount?: string | null;
}

/*
 * What the return is worth: at cost + the tax
 * reversed, or — returns posted before
 * 2026-11 (no cost_amount) — its total.
 */
export function returnValue(row: Pick<SupplierReturn, "total" | "cost_amount" | "tax_amount">): { legacy: boolean; cost: number | null; tax: number | null; total: number } {
  if (row.cost_amount === null || row.cost_amount === undefined) {
    return { legacy: true, cost: null, tax: null, total: Number(row.total) };
  }

  const cost = Number(row.cost_amount);
  const tax = Number(row.tax_amount ?? 0);

  return { legacy: false, cost, tax, total: Math.round((cost + tax) * 10_000) / 10_000 };
}

/*
 * What can still be refunded in cash (0 when
 * the server didn't say).
 */
export function refundableOf(row: Pick<SupplierReturn, "refundable_amount">): number {
  const value = Number(row.refundable_amount ?? 0);

  return Number.isFinite(value) && value > 0 ? value : 0;
}

/*
 * «Cash refund»: a posted return with
 * something left to refund, and
 * acc.cash-voucher.create.
 */
export function canRefund(row: Pick<SupplierReturn, "status" | "refundable_amount">, canCreateVoucher: boolean): boolean {
  return row.status === "posted" && canCreateVoucher && refundableOf(row) > 0;
}

export interface RefundValues {
  book_branch_id: string;
  cash_account_id: string;
  voucher_date: string;
  amount: string;
  payment_method: string;
  notes: string;
}

const REFUND_MONEY = /^\d{1,14}(\.\d{1,4})?$/;

/*
 * A receipt voucher from the supplier, linked
 * to the return (POST /accounting/cash-vouchers,
 * source_return_id). Amount > 0 and not more
 * than what's left. null = can't be sent.
 */
export function refundBody(values: RefundValues, row: Pick<SupplierReturn, "id" | "supplier_id" | "refundable_amount">): Record<string, unknown> | null {
  const amount = values.amount.trim().replace(",", ".");

  if (!values.book_branch_id || !values.cash_account_id || !values.payment_method || !isCalendarDay(values.voucher_date)) return null;
  if (!REFUND_MONEY.test(amount) || Number(amount) <= 0 || Number(amount) > refundableOf(row)) return null;

  return {
    kind: "receipt",
    book_branch_id: values.book_branch_id,
    voucher_date: values.voucher_date,
    cash_account_id: values.cash_account_id,
    party_type: "supplier",
    party_id: row.supplier_id,
    amount,
    payment_method: values.payment_method,
    ...(values.notes.trim() ? { description: values.notes.trim() } : {}),
    source_return_id: row.id,
  };
}

export type ReturnAction = "edit" | "submit" | "approve" | "reject" | "post" | "cancel" | "reverse";

export function returnActions(row: Pick<ReturnListItem, "status" | "return_type"> & { refunded_amount?: string | number | null }, can: Record<"create" | "post" | "approve", boolean>): ReturnAction[] {
  const out: ReturnAction[] = [];
  const linked = row.return_type === "linked";

  if (row.status === "draft" && can.create) out.push("edit");
  if (row.status === "draft" && !linked && can.create) out.push("submit");
  if (row.status === "pending_approval" && can.approve) out.push("approve", "reject");
  if (((row.status === "draft" && linked) || (row.status === "approved" && !linked)) && can.post) out.push("post");
  if (row.status === "draft" && can.create) out.push("cancel");
  // P2: only a posted return can be reversed (pur.return.post).
  // Contract 2026-11 §D.4: a cash refund blocks it (void the receipt voucher first).
  if (row.status === "posted" && can.post && !hasRefund(row)) out.push("reverse");

  return out;
}

export function hasRefund(row: { refunded_amount?: string | number | null }): boolean {
  const value = Number(row.refunded_amount ?? 0);

  return Number.isFinite(value) && value > 0;
}

export interface LinkedLineValues {
  receipt_line_id: string;
  label: string;
  qty: string;
}

/*
 * Linked lines: quantity as a string; an empty one
 * isn't returned. null = can't be sent.
 */
export function linkedReturnBody(values: { return_date: string; reason: string; notes: string; lines: LinkedLineValues[] }): Record<string, unknown> | null {
  if (!isCalendarDay(values.return_date) || !reasonValid(values.reason)) return null;

  const lines = [];

  for (const line of values.lines) {
    const text = line.qty.trim().replace(",", ".");

    if (!text) continue;
    if (!/^\d{1,14}(\.\d{1,4})?$/.test(text) || Number(text) <= 0) return null;

    lines.push({ receipt_line_id: line.receipt_line_id, qty: text });
  }

  if (!lines.length) return null;

  return { return_date: values.return_date, reason: values.reason.trim(), ...(values.notes.trim() ? { notes: values.notes.trim() } : {}), lines };
}

export interface UnlinkedLineValues {
  key: string;
  item_id: string;
  item_name: string;
  uom_id: string;
  qty: string;
  unit_cost: string;
  tax_group_code: string;
  batch_no: string;
}

export interface UnlinkedValues {
  supplier_id: string;
  warehouse_id: string;
  return_date: string;
  reason: string;
  notes: string;
  lines: UnlinkedLineValues[];
}

export function unlinkedReturnBody(values: UnlinkedValues, editing = false): Record<string, unknown> | null {
  if (!values.supplier_id || !values.warehouse_id || !isCalendarDay(values.return_date) || !reasonValid(values.reason, 5) || !values.lines.length) return null;

  for (const line of values.lines) {
    if (!line.item_id || !line.uom_id || !line.tax_group_code) return null;
    if (!DECIMAL.test(line.qty.trim()) || toNumber(line.qty) <= 0 || !DECIMAL.test(line.unit_cost.trim())) return null;
  }

  return {
    ...(editing ? {} : { supplier_id: values.supplier_id, warehouse_id: values.warehouse_id }),
    return_date: values.return_date,
    reason: values.reason.trim(),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    lines: values.lines.map((line) => ({
      item_id: line.item_id,
      uom_id: line.uom_id,
      qty: toNumber(line.qty),
      unit_cost: toNumber(line.unit_cost),
      tax_group_code: line.tax_group_code,
      ...(line.batch_no.trim() ? { batch_no: line.batch_no.trim() } : {}),
    })),
  };
}

const RETURNS = "/purchasing/returns";

export function useReturns(filters: { status?: string; search?: string; page: number; limit: number }) {
  return usePurQuery(["returns", filters], () => apiGet<Page<ReturnListItem>>(RETURNS, { ...filters }));
}

export function useReturn(id: string) {
  return usePurQuery(["returns", "one", id], () => apiGet<SupplierReturn>(`${RETURNS}/${id}`), Boolean(id));
}

export function useSaveReturn() {
  return usePurMutation(({ path, method, body }: { path: string; method: "post" | "patch"; body: Record<string, unknown> }) => apiSend<SupplierReturn>(method, `${RETURNS}${path}`, body));
}

/*
 * The voucher made for a refund (only what
 * the screen reads).
 */
export interface RefundVoucher {
  id: string;
  voucher_number: string;
  source_return_id?: string | null;
  debit_note_id?: string | null;
}

export function useReturnRefund() {
  return usePurMutation((body: Record<string, unknown>) => apiSend<RefundVoucher>("post", "/accounting/cash-vouchers", body));
}

export function useReturnAction() {
  return usePurMutation(({ id, action, body }: { id: string; action: ReturnAction; body?: Record<string, unknown> }) => apiSend<SupplierReturn>("post", `${RETURNS}/${id}/actions/${action}`, body));
}

// ---------- debit notes (§11) ----------
export const DEBIT_NOTE_STATUSES = ["draft", "posted", "cancelled"] as const;

export interface DebitNote {
  id: string;
  debit_note_number: string;
  kind: "return" | "manual";
  status: (typeof DEBIT_NOTE_STATUSES)[number];
  supplier_id: string;
  supplier_name?: string | null;
  branch_id: string;
  return_id: string | null;
  return_number?: string | null;
  invoice_id: string | null;
  note_date: string;
  reason: string;
  subtotal: string;
  tax_total: string;
  total: string;
  tax_group_code?: string | null;
  counter_account_id?: string | null;
  cancel_reason?: string | null;
  events?: DocEvent[];
}

export interface DebitNoteValues {
  supplier_id: string;
  branch_id: string;
  invoice_id: string;
  note_date: string;
  reason: string;
  subtotal: string;
  tax_group_code: string;
  counter_account_id: string;
}

export function debitNoteBody(values: DebitNoteValues): Record<string, unknown> | null {
  if (!values.supplier_id || !values.branch_id || !values.tax_group_code || !values.counter_account_id) return null;
  if (!isCalendarDay(values.note_date) || !reasonValid(values.reason)) return null;
  if (!DECIMAL.test(values.subtotal.trim()) || toNumber(values.subtotal) <= 0) return null;

  return {
    supplier_id: values.supplier_id,
    branch_id: values.branch_id,
    ...(values.invoice_id ? { invoice_id: values.invoice_id } : {}),
    note_date: values.note_date,
    reason: values.reason.trim(),
    subtotal: toNumber(values.subtotal),
    tax_group_code: values.tax_group_code,
    counter_account_id: values.counter_account_id,
  };
}

const NOTES = "/purchasing/debit-notes";

export function useDebitNotes(filters: { status?: string; kind?: string; page: number; limit: number }) {
  return usePurQuery(["debit-notes", filters], () => apiGet<Page<DebitNote>>(NOTES, { ...filters }));
}

export function useDebitNote(id: string) {
  return usePurQuery(["debit-notes", "one", id], () => apiGet<DebitNote>(`${NOTES}/${id}`), Boolean(id));
}

export function useCreateDebitNote() {
  return usePurMutation((body: Record<string, unknown>) => apiSend<DebitNote>("post", NOTES, body));
}

export function useDebitNoteAction() {
  return usePurMutation(({ id, action, reason }: { id: string; action: "post" | "cancel"; reason?: string }) => apiSend<DebitNote>("post", `${NOTES}/${id}/actions/${action}`, reason ? { reason } : undefined));
}

// ---------- landed costs (§12) ----------
export const LANDED_STATUSES = ["draft", "posted", "reversed"] as const;
export const COST_TYPES = ["freight", "customs", "insurance", "handling", "other"] as const;
export const ALLOCATION_METHODS = ["value", "qty", "weight"] as const;

export interface LandedCost {
  id: string;
  landed_cost_number: string;
  status: (typeof LANDED_STATUSES)[number];
  cost_type: (typeof COST_TYPES)[number];
  description: string;
  cost_date: string;
  allocation_method: (typeof ALLOCATION_METHODS)[number];
  amount: string;
  branch_id: string;
  reference?: string | null;
  receipts?: { id: string; grn_number: string; receipt_date: string }[];
  allocations?: { id: string; grn_number: string; line_no: number; item_name: string | null; allocated_amount: string; to_inventory: string; to_expense: string }[];
}

export interface LandedValues {
  branch_id: string;
  receipt_ids: string[];
  cost_type: string;
  description: string;
  cost_date: string;
  reference: string;
  counter_account_id: string;
  allocation_method: string;
  amount: string;
}

export function landedBody(values: LandedValues): Record<string, unknown> | null {
  const description = values.description.trim();

  if (!values.branch_id || !values.receipt_ids.length || !values.cost_type || !values.counter_account_id || !values.allocation_method) return null;
  if (description.length < 3 || description.length > 300 || !isCalendarDay(values.cost_date)) return null;
  if (!DECIMAL.test(values.amount.trim()) || toNumber(values.amount) <= 0) return null;

  return {
    branch_id: values.branch_id,
    receipt_ids: values.receipt_ids,
    cost_type: values.cost_type,
    description,
    cost_date: values.cost_date,
    ...(values.reference.trim() ? { reference: values.reference.trim() } : {}),
    counter_account_id: values.counter_account_id,
    allocation_method: values.allocation_method,
    amount: toNumber(values.amount),
  };
}

const LANDED = "/purchasing/landed-costs";

export function useLandedCosts(filters: { status?: string; page: number; limit: number }) {
  return usePurQuery(["landed", filters], () => apiGet<Page<LandedCost>>(LANDED, { ...filters }));
}

export function useLandedCost(id: string) {
  return usePurQuery(["landed", "one", id], () => apiGet<LandedCost>(`${LANDED}/${id}`), Boolean(id));
}

export function useCreateLanded() {
  return usePurMutation((body: Record<string, unknown>) => apiSend<LandedCost>("post", LANDED, body));
}

export function useLandedAction() {
  return usePurMutation(({ id, action, reason }: { id: string; action: "post" | "reverse"; reason?: string }) => apiSend<LandedCost>("post", `${LANDED}/${id}/actions/${action}`, reason ? { reason } : undefined));
}

export function useDeleteLanded() {
  return usePurMutation((id: string) => apiSend<{ deleted: boolean }>("delete", `${LANDED}/${id}`));
}
