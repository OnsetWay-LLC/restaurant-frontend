import type {
  DocumentApprovalDto,
} from "../../approvals/approvals.types";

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

import {
  CURRENCY,
  currencyKey,
  isForeign,
  rateValue,
} from "../pur-gaps";

import {
  createIdempotencyKey,
} from "../../../lib/idempotency";

/*
 * ==========================================
 * SUPPLIER INVOICES & PAYMENTS (PUR v1.1 §8, §9)
 * ==========================================
 *
 * draft / blocked → pending_approval → posted →
 * reversed; cancelled.
 *
 * Amounts of a payment go as strings ("10.5");
 * an invoice's numbers as JSON numbers (§0.2).
 * PATCH always sends the lines (§8.6: the server
 * refuses a PATCH without them).
 */
export const INVOICE_STATUSES = ["draft", "blocked", "pending_approval", "posted", "reversed", "cancelled"] as const;

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export type MatchStatus = "not_checked" | "matched" | "within_tolerance" | "blocked" | "overridden" | "no_order";
export type PaymentStatus = "unpaid" | "partially_paid" | "paid" | "overdue";

export const MATCH_TONE: Record<MatchStatus, "neutral" | "success" | "info" | "danger" | "warning"> = {
  not_checked: "neutral",
  matched: "success",
  within_tolerance: "info",
  blocked: "danger",
  overridden: "warning",
  no_order: "neutral",
};

export const PAYMENT_TONE: Record<PaymentStatus, "neutral" | "warning" | "success" | "danger"> = {
  unpaid: "neutral",
  partially_paid: "warning",
  paid: "success",
  overdue: "danger",
};

export const PAYMENT_METHODS = ["cash", "bank_transfer", "cheque", "card", "wallet"] as const;

export interface InvoiceLine {
  id: string;
  line_no: number;
  receipt_line_id: string | null;
  item_id: string | null;
  expense_account_id: string | null;
  description: string | null;
  uom_id: string | null;
  qty: string;
  unit_price: string;
  tax_group_code: string | null;
  net_amount: string;
  tax_amount: string;
  line_total: string;
  item_name: string | null;
  uom_code: string | null;
  expense_account_name: string | null;
  receipt_number: string | null;
  /*
   * 2026-11: free qty on top of qty (the paid
   * one), receipt lines only; no tax on it. Its
   * cost lowers the stock value.
   */
  free_qty?: string | null;
  free_cost_adjustment?: string | null;
}

export interface MatchResult {
  id: string;
  line_no: number;
  item_name: string | null;
  qty_ordered: string | null;
  qty_received: string | null;
  qty_invoice: string;
  order_price: string | null;
  receipt_cost: string | null;
  invoice_price: string;
  qty_variance: string;
  price_variance_pct: string;
  status: "matched" | "within_tolerance" | "blocked";
  message: string | null;
}

/*
 * The account a payment went out of: asked
 * of the backend (2026-11-24) — until then
 * it's read from the voucher itself.
 */
export interface PaidFromAccount {
  id?: string | null;
  code: string;
  name: string;
}

export interface InvoicePayment {
  id: string;
  cash_voucher_id: string;
  voucher_number: string;
  voucher_date: string;
  amount: string;
  voided: boolean;
  payment_method?: string | null;
  reference?: string | null;
  cash_account?: PaidFromAccount | null;
}

export interface InvoiceListItem {
  id: string;
  invoice_number: string;
  supplier_id: string;
  supplier_invoice_no: string;
  branch_id: string;
  order_id: string | null;
  invoice_date: string;
  due_date: string | null;
  status: InvoiceStatus;
  match_status: MatchStatus;
  override_reason: string | null;
  subtotal: string;
  tax_total: string;
  total: string;
  declared_total: string | null;
  declared_total_diff: string | null;
  orders?: { id: string; po_number: string }[];
  paid_amount: string;
  credited_amount: string;
  notes: string | null;
  rejected_reason: string | null;
  reverse_reason: string | null;
  cancel_reason: string | null;
  supplier_name: string | null;
  balance: string;
  payment_status: PaymentStatus;
  /*
   * PUR Gaps §6 (BR-PUR-13): the invoice's own
   * currency; every amount above is in the
   * book's currency.
   */
  currency_code?: string | null;
  exchange_rate?: string | null;
  exchange_rate_date?: string | null;
  exchange_rate_stale?: boolean | null;
  original_declared_total?: string | null;
}

export interface PurchaseInvoice extends InvoiceListItem {
  lines: InvoiceLine[];
  match_results: MatchResult[];
  payments: InvoicePayment[];
  approval?: DocumentApprovalDto | null;
  events?: DocEvent[];
}

export interface SupplierPayment {
  voucher_id: string;
  voucher_number: string;
  voucher_date: string;
  book_branch_id: string;
  supplier_id: string;
  supplier_name: string | null;
  amount: string;
  allocated_amount: string;
  unallocated_amount: string;
  payment_method: string | null;
  reference: string | null;
  cash_account?: PaidFromAccount | null;
  status: "posted" | "voided";
  /*
   * Z2 §2: what came back with a bounced cheque
   * (not in unallocated — it can't be reused).
   */
  bounced_amount?: string | null;
  allocations: PaymentAllocation[];
}

export interface PaymentAllocation {
  id: string;
  invoice_id: string;
  invoice_number: string;
  supplier_invoice_no: string | null;
  amount: string;
  voided: boolean;
  bounced?: boolean | null;
  /*
   * PUR Gaps §6: foreign invoices only.
   */
  settlement_rate?: string | null;
  cash_paid?: string | null;
  fx_diff?: string | null;
}

// ---------- the invoice form ----------
export interface InvoiceLineValues {
  key: string;
  receipt_line_id: string;
  label: string;
  max: number | null;
  expense_account_id: string;
  description: string;
  qty: string;
  unit_price: string;
  tax_group_code: string;
  /*
   * P2: a goods line's receipt cost, to show the
   * price difference while typing (the server
   * now takes an edited unit_price and checks it
   * against the tolerance).
   */
  receipt_cost?: string | null;
  /*
   * 2026-11: free qty on top of qty — goods
   * lines only (empty = none).
   */
  free_qty?: string;
}

export interface InvoiceValues {
  supplier_id: string;
  supplier_invoice_no: string;
  invoice_date: string;
  due_date: string;
  declared_total: string;
  notes: string;
  lines: InvoiceLineValues[];
  /*
   * Empty = the book's currency. Without a rate
   * the server takes the day's FX rate.
   */
  currency_code?: string;
  exchange_rate?: string;
}

/*
 * The first thing wrong as an error key. A line
 * is either goods (a receipt line) or a service
 * (an expense account and description).
 */
export function invoiceProblem(values: InvoiceValues): string | null {
  if (!values.supplier_id) return "docs.errors.supplier";
  if (!values.supplier_invoice_no.trim()) return "invoices.errors.number";
  if (!values.invoice_date || !isCalendarDay(values.invoice_date)) return "docs.errors.date";
  if (values.due_date && !isCalendarDay(values.due_date)) return "docs.errors.date";
  if (values.declared_total.trim() && !DECIMAL.test(values.declared_total.trim())) return "invoices.errors.amount";
  if (values.currency_code?.trim() && !CURRENCY.test(values.currency_code.trim())) return "gaps.fx.badCurrency";
  if (values.exchange_rate?.trim() && (!values.currency_code?.trim() || !rateValue(values.exchange_rate))) return "gaps.fx.badRate";
  if (!values.lines.length) return "docs.errors.noLines";

  for (const line of values.lines) {
    if (!line.receipt_line_id && !line.expense_account_id) return "invoices.errors.account";
    if (!line.receipt_line_id && !line.description.trim()) return "invoices.errors.description";
    if (!DECIMAL.test(line.qty.trim()) || toNumber(line.qty) <= 0) return "docs.errors.qty";

    const free = line.free_qty?.trim() ?? "";

    if (free && !DECIMAL.test(free)) return "invoices.errors.freeQty";
    if (free && toNumber(free) > 0 && !line.receipt_line_id) return "invoices.errors.freeNeedsReceipt";
    if (line.max !== null && lineTotalQty(line) > line.max) return "invoices.errors.tooMuch";
    if (line.unit_price.trim() && !DECIMAL.test(line.unit_price.trim())) return "docs.errors.price";
  }

  return null;
}

/*
 * Free qty as a number: only on a goods line
 * (a receipt line), 0 when empty or not a
 * number.
 */
export function freeQtyOf(line: Pick<InvoiceLineValues, "receipt_line_id" | "free_qty">): number {
  const free = line.free_qty?.trim() ?? "";

  return line.receipt_line_id && DECIMAL.test(free) ? toNumber(free) : 0;
}

/*
 * 3-way match (2026-11): the total qty is the
 * paid one plus the free one.
 */
export function lineTotalQty(line: Pick<InvoiceLineValues, "receipt_line_id" | "qty" | "free_qty">): number {
  const paid = DECIMAL.test(line.qty.trim()) ? toNumber(line.qty) : 0;

  return Math.round((paid + freeQtyOf(line)) * 10_000) / 10_000;
}

/*
 * A goods line priced away from its receipt:
 * the difference and its percentage (null =
 * nothing to show).
 */
export function priceVariance(line: Pick<InvoiceLineValues, "receipt_line_id" | "unit_price" | "receipt_cost">): { diff: number; pct: number | null } | null {
  const typed = line.unit_price.trim();

  if (!line.receipt_line_id || !typed || !DECIMAL.test(typed) || line.receipt_cost === null || line.receipt_cost === undefined || line.receipt_cost === "") return null;

  const cost = Number(line.receipt_cost);
  const diff = Math.round((toNumber(typed) - cost) * 10_000) / 10_000;

  if (diff === 0) return null;

  return { diff, pct: cost > 0 ? Math.round((diff / cost) * 10_000) / 100 : null };
}

const lineKey = (line: InvoiceLineValues) => [line.receipt_line_id, line.expense_account_id, line.description.trim(), toNumber(line.qty || "0"), line.unit_price.trim() ? toNumber(line.unit_price) : "", line.tax_group_code, freeQtyOf(line)].join("|");

/*
 * P2: PATCH takes the header alone. The lines
 * go only when they changed — or when the
 * currency / rate changed (those still need
 * them).
 */
export function invoiceLinesNeeded(values: InvoiceValues, original: InvoiceValues): boolean {
  if ((values.currency_code ?? "").trim().toUpperCase() !== (original.currency_code ?? "").trim().toUpperCase()) return true;
  if ((values.exchange_rate ?? "").trim() !== (original.exchange_rate ?? "").trim()) return true;
  if (values.lines.length !== original.lines.length) return true;

  return values.lines.some((line, index) => lineKey(line) !== lineKey(original.lines[index]!));
}

export function invoiceBody(values: InvoiceValues, editing = false, original?: InvoiceValues) {
  const headerOnly = editing && original !== undefined && !invoiceLinesNeeded(values, original);

  return { ...invoiceHeader(values, editing), ...(headerOnly ? {} : { lines: invoiceLines(values) }) };
}

function invoiceLines(values: InvoiceValues) {
  return values.lines.map((line) => ({
    ...(line.receipt_line_id ? { receipt_line_id: line.receipt_line_id } : { expense_account_id: line.expense_account_id }),
    ...(line.description.trim() ? { description: line.description.trim() } : {}),
    qty: toNumber(line.qty),
    ...(line.unit_price.trim() ? { unit_price: toNumber(line.unit_price) } : {}),
    ...(line.tax_group_code ? { tax_group_code: line.tax_group_code } : {}),
    ...(freeQtyOf(line) > 0 ? { free_qty: freeQtyOf(line) } : {}),
  }));
}

function invoiceHeader(values: InvoiceValues, editing: boolean) {
  return {
    ...(editing ? {} : { supplier_id: values.supplier_id }),
    supplier_invoice_no: values.supplier_invoice_no.trim(),
    invoice_date: values.invoice_date,
    ...(values.due_date ? { due_date: values.due_date } : {}),
    ...(values.declared_total.trim() ? { declared_total: toNumber(values.declared_total) } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    ...(values.currency_code?.trim() ? { currency_code: values.currency_code.trim().toUpperCase() } : {}),
    ...(values.currency_code?.trim() && values.exchange_rate?.trim() ? { exchange_rate: rateValue(values.exchange_rate) } : {}),
  };
}

export function invoiceValues(invoice: PurchaseInvoice): InvoiceValues {
  const plain = (value: string | null) => (value === null ? "" : String(Number(value)));

  return {
    supplier_id: invoice.supplier_id,
    supplier_invoice_no: invoice.supplier_invoice_no,
    invoice_date: invoice.invoice_date,
    due_date: invoice.due_date ?? "",
    declared_total: plain(isForeign(invoice) ? (invoice.original_declared_total ?? invoice.declared_total) : invoice.declared_total),
    notes: invoice.notes ?? "",
    currency_code: isForeign(invoice) ? (invoice.currency_code ?? "") : "",
    exchange_rate: isForeign(invoice) && invoice.exchange_rate ? String(Number(invoice.exchange_rate)) : "",
    lines: invoice.lines.map((line) => ({
      key: line.id,
      receipt_line_id: line.receipt_line_id ?? "",
      label: line.item_name ?? line.expense_account_name ?? "",
      max: null,
      expense_account_id: line.expense_account_id ?? "",
      description: line.description ?? "",
      qty: plain(line.qty),
      unit_price: plain(line.unit_price),
      tax_group_code: line.tax_group_code ?? "",
      free_qty: line.free_qty && Number(line.free_qty) > 0 ? plain(line.free_qty) : "",
    })),
  };
}

export type InvoiceAction = "edit" | "match" | "override" | "submit" | "post" | "cancel" | "pay" | "allocate" | "reverse";

/*
 * With an approval policy it's sent for approval
 * (posting directly is refused, APPROVAL_REQUIRED);
 * without one it's posted directly.
 */
export function invoiceActions(
  invoice: Pick<InvoiceListItem, "status" | "balance"> & { match_status?: MatchStatus },
  requiresApproval: boolean,
  can: Record<"create" | "post" | "reverse" | "override" | "pay", boolean>,
): InvoiceAction[] {
  const out: InvoiceAction[] = [];
  const open = invoice.status === "draft" || invoice.status === "blocked";

  if (open && can.create) out.push("edit", "match");
  if (open && can.override) out.push("override");
  /*
   * The contract doesn't say a blocked invoice
   * returns to draft once overridden, so either
   * way it can move on.
   */
  const ready = invoice.status === "draft" || (invoice.status === "blocked" && invoice.match_status === "overridden");

  if (ready && requiresApproval && can.create) out.push("submit");
  if (ready && !requiresApproval && can.post) out.push("post");
  if (open && can.create) out.push("cancel");

  if (invoice.status === "posted") {
    if (can.pay && Number(invoice.balance) > 0) out.push("pay", "allocate");
    if (can.reverse) out.push("reverse");
  }

  return out;
}

// ---------- payments ----------
const MONEY = /^\d{1,14}(\.\d{1,4})?$/;

/*
 * A positive amount as the string the server
 * wants, or null.
 */
export function moneyString(value: string): string | null {
  const text = value.trim().replace(",", ".");

  return MONEY.test(text) && Number(text) > 0 ? text : null;
}

export function paymentBody(
  values: { supplier_id: string; cash_account_id: string; voucher_date: string; payment_method: string; reference: string; amounts: Record<string, string>; settlement_rate?: string },
  open: readonly { id: string; balance: string; currency_code?: string | null; exchange_rate?: string | null }[],
): Record<string, unknown> | null {
  if (!values.supplier_id || !values.cash_account_id || !isCalendarDay(values.voucher_date)) return null;

  const allocations: { invoice_id: string; amount: string }[] = [];

  for (const invoice of open) {
    const raw = (values.amounts[invoice.id] ?? "").trim();

    if (!raw) continue;

    const amount = moneyString(raw);

    if (!amount || Number(amount) > Number(invoice.balance)) return null;

    allocations.push({ invoice_id: invoice.id, amount });
  }

  if (!allocations.length) return null;

  /*
   * One currency per payment (MIXED_CURRENCIES);
   * a settlement rate only for a foreign one.
   */
  const picked = open.filter((invoice) => allocations.some((allocation) => allocation.invoice_id === invoice.id));
  const currencies = new Set(picked.map(currencyKey));

  if (currencies.size > 1) return null;

  const foreign = [...currencies][0] !== "";
  const rate = values.settlement_rate?.trim() ? rateValue(values.settlement_rate) : null;

  if (values.settlement_rate?.trim() && (!foreign || !rate)) return null;

  return {
    ...(rate ? { settlement_rate: rate } : {}),
    supplier_id: values.supplier_id,
    cash_account_id: values.cash_account_id,
    voucher_date: values.voucher_date,
    ...(values.payment_method ? { payment_method: values.payment_method } : {}),
    ...(values.reference.trim() ? { reference: values.reference.trim() } : {}),
    allocations,
  };
}

/*
 * Same key on a retry = no second payment (§9).
 */
export function newIdempotencyKey(): string {
  return createIdempotencyKey();
}

// ---------- hooks ----------
const BASE = "/purchasing/invoices";

export function useInvoices(filters: { status?: string; match_status?: string; payment_status?: string; supplier_id?: string; search?: string; page: number; limit: number }, enabled = true) {
  return usePurQuery(["invoices", filters], () => apiGet<Page<InvoiceListItem>>(BASE, { ...filters }), enabled);
}

export function useInvoice(id: string) {
  return usePurQuery(["invoices", "one", id], () => apiGet<PurchaseInvoice>(`${BASE}/${id}`), Boolean(id));
}

export function useSaveInvoice() {
  return usePurMutation(({ id, body }: { id?: string; body: ReturnType<typeof invoiceBody> }) =>
    id ? apiSend<PurchaseInvoice>("patch", `${BASE}/${id}`, body) : apiSend<PurchaseInvoice>("post", BASE, body),
  );
}

export function useInvoiceAction() {
  return usePurMutation(({ id, action, reason }: { id: string; action: "match" | "override-match" | "submit" | "post" | "cancel" | "reverse"; reason?: string }) =>
    apiSend<PurchaseInvoice>("post", `${BASE}/${id}/actions/${action}`, reason ? { reason } : undefined),
  );
}

export function usePayments(filters: { supplier_id?: string; from?: string; to?: string; page: number; limit: number }, enabled = true) {
  return usePurQuery(["payments", filters], () => apiGet<Page<SupplierPayment>>("/purchasing/payments", { ...filters }), enabled);
}

export function usePay() {
  return usePurMutation(({ invoiceId, body, key }: { invoiceId?: string; body: Record<string, unknown>; key: string }) =>
    apiSend<SupplierPayment>("post", invoiceId ? `${BASE}/${invoiceId}/payments` : "/purchasing/payments", body, { "Idempotency-Key": key }),
  );
}

/*
 * Z2 §5: allocate and void take an optional
 * Idempotency-Key too.
 */
export function useAllocate() {
  return usePurMutation(({ invoiceId, body, key }: { invoiceId: string; body: { cash_voucher_id: string; amount: string }; key?: string }) =>
    apiSend<SupplierPayment>("post", `${BASE}/${invoiceId}/allocate`, body, key ? { "Idempotency-Key": key } : undefined),
  );
}

export function useVoidPayment() {
  return usePurMutation(({ voucherId, reason, key }: { voucherId: string; reason: string; key?: string }) =>
    apiSend<SupplierPayment>("post", `/purchasing/payments/${voucherId}/void`, { reason }, key ? { "Idempotency-Key": key } : undefined),
  );
}

/*
 * «Add from receipt»: every line of the chosen
 * receipt with what's still open to invoice,
 * so the user sees why a line can't be added
 * (already invoiced in full, or already on
 * this invoice) instead of nothing happening.
 */
export interface ReceiptPickRow {
  id: string;
  name: string;
  unit: string | null;
  received: number;
  invoiced: number;
  open: number;
  onInvoice: boolean;
  selectable: boolean;
}

export function receiptPickRows(
  lines: readonly { id: string; item_name: string | null; uom_code: string | null; qty_received: string; qty_invoiced: string }[],
  onInvoice: ReadonlySet<string>,
): ReceiptPickRow[] {
  return lines.map((line) => {
    const received = Number(line.qty_received) || 0;
    const invoiced = Number(line.qty_invoiced) || 0;
    const open = Math.max(0, Math.round((received - invoiced) * 10000) / 10000);
    const already = onInvoice.has(line.id);

    return { id: line.id, name: line.item_name ?? "", unit: line.uom_code, received, invoiced, open, onInvoice: already, selectable: open > 0 && !already };
  });
}
