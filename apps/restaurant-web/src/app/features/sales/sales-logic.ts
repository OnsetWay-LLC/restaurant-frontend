import {
  fromUnits,
  toUnits,
} from "../../lib/money";

import {
  amountInRange,
} from "../../lib/amount-range";

/*
 * ==========================================
 * CORPORATE CREDIT SALES (SAL v1.0) — LOGIC
 * ==========================================
 *
 * Pure rules, no React: lists of values, form
 * checks, request bodies, allocation math,
 * rounding, aging buckets. Amounts go to the
 * server as numbers (max 4 decimals, §0) and
 * come back as strings with 4 decimals; sums
 * are done in whole ten-thousandths (BigInt).
 */

// ---------- value lists ----------
export const CUSTOMER_TYPES = ["company", "individual"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const CUSTOMER_STATUSES = ["active", "inactive", "on_hold", "blacklisted"] as const;
export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number];

export const INVOICE_STATUSES = ["draft", "pending_approval", "approved", "posted", "cancelled", "reversed"] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

export const COLLECTION_STATUSES = ["not_due", "due_soon", "overdue", "in_collection", "written_off", "paid"] as const;

export const PAYMENT_METHODS = ["cash", "card", "wallet", "bank_transfer", "cheque"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const RECEIPT_STATUSES = ["draft", "posted", "cancelled", "reversed"] as const;
export const PAYMENT_VOUCHER_STATUSES = ["draft", "pending_approval", "approved", "posted", "cancelled", "reversed"] as const;
export const CREDIT_NOTE_STATUSES = ["draft", "posted", "cancelled"] as const;

export const CHEQUE_STATUSES = ["received", "pending_deposit", "deposited", "cleared", "bounced", "replaced", "written_off"] as const;
export const CHEQUE_ACTIONS = ["schedule-deposit", "deposit", "clear", "bounce", "replace", "write-off"] as const;
export type ChequeAction = (typeof CHEQUE_ACTIONS)[number];

export const DOC_TYPES = ["quote", "order", "delivery_note"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_STATUSES = ["draft", "sent", "accepted", "rejected", "expired", "confirmed", "partially_delivered", "delivered", "partially_invoiced", "invoiced", "converted", "cancelled"] as const;

export const PRICE_AGREEMENT_STATUSES = ["active", "pending_approval", "expired", "cancelled"] as const;

export const CONTRACT_STATUSES = ["active", "completed", "cancelled"] as const;
export const BILLING_SCHEDULES = ["one_time", "milestone", "monthly_recurring"] as const;
export type BillingSchedule = (typeof BILLING_SCHEDULES)[number];

export const TAX_CHANNELS = ["dine_in", "takeaway", "delivery", "drive_thru", "kiosk", "qr_order"] as const;
export const REVENUE_KEYS = ["sales_food_dine_in", "sales_food_takeaway", "sales_food_delivery", "sales_beverage_dine_in", "sales_beverage_takeaway_delivery"] as const;

export const ACTIVITY_TYPES = ["call", "visit", "promise_to_pay"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const ALERT_TYPES = ["overdue", "promise_reminder", "credit_warning", "contract_billing_blocked"] as const;

export const VOUCHER_DIRECTIONS = ["receipt", "payment"] as const;
export type VoucherDirection = (typeof VOUCHER_DIRECTIONS)[number];
export const RESET_FREQUENCIES = ["never", "monthly", "yearly"] as const;
export const COUNTER_KEYS = ["accounts_receivable", "customer_deposits", "discount_promotions"] as const;

export const STATEMENT_FORMATS = ["csv", "xlsx"] as const;
export type StatementFormat = (typeof STATEMENT_FORMATS)[number];

export const AGING_BUCKETS = ["current", "d1_30", "d31_60", "d61_90", "d90_plus"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export const STATUS_TONE: Record<string, Tone> = {
  active: "success",
  inactive: "neutral",
  on_hold: "warning",
  blacklisted: "danger",
  draft: "neutral",
  pending_approval: "warning",
  approved: "info",
  posted: "success",
  cancelled: "neutral",
  reversed: "danger",
  sent: "info",
  accepted: "success",
  rejected: "danger",
  expired: "neutral",
  confirmed: "info",
  partially_delivered: "warning",
  delivered: "success",
  partially_invoiced: "warning",
  invoiced: "success",
  converted: "success",
  completed: "success",
  not_due: "neutral",
  due_soon: "warning",
  overdue: "danger",
  in_collection: "warning",
  written_off: "neutral",
  paid: "success",
  received: "neutral",
  pending_deposit: "warning",
  deposited: "info",
  cleared: "success",
  bounced: "danger",
  replaced: "neutral",
};

// ---------- small helpers ----------
const AMOUNT = /^\d+([.,]\d{1,4})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CURRENCY = /^[A-Z]{3}$/;

export type Problems<K extends string> = Partial<Record<K, string>>;

export const isDay = (value: string) => DAY.test(value);
export const isMonth = (value: string) => MONTH.test(value);
export const isEmail = (value: string) => EMAIL.test(value.trim());

/*
 * "12.5" → 12.5 (the server wants numbers with
 * at most 4 decimals). Not a plain positive
 * amount → null.
 */
export function amountOf(text: string): number | null {
  const clean = text.trim();

  if (!AMOUNT.test(clean)) return null;

  const units = toUnits(clean);

  return units === null ? null : Number(fromUnits(units));
}

export function unitsOf(value: string | number | null | undefined): bigint {
  return toUnits(value) ?? 0n;
}

function intIn(text: string, min: number, max: number): number | null {
  const clean = text.trim();

  if (!/^\d+$/.test(clean)) return null;

  const value = Number(clean);

  return value >= min && value <= max ? value : null;
}

const lengthIn = (text: string, min: number, max: number) => text.trim().length >= min && text.trim().length <= max;

/*
 * X5: special tax shows only when there is
 * some (a zero or missing amount → null).
 */
export function nonZeroAmount(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined || value === "") return null;

  const number = Number(value);

  return Number.isFinite(number) && number !== 0 ? String(value) : null;
}

/*
 * O1 §4: the seller's line on the invoice —
 * legal name and tax number; null when the
 * server has none to give.
 */
export function sellerLine(seller: { legal_name?: string | null; tax_number?: string | null; source?: string | null } | null | undefined): { name: string; taxNumber: string | null } | null {
  const name = seller?.legal_name?.trim();

  if (!seller || seller.source === "missing" || !name) return null;

  return { name, taxNumber: seller.tax_number?.trim() || null };
}

/*
 * Document numbers are fine to show
 * (INV-2026-000001); ids never are.
 */
export function numberOf(row: Record<string, unknown> | null | undefined): string {
  if (!row) return "—";

  for (const key of ["doc_no", "number", "invoice_no", "invoice_number", "voucher_no", "voucher_number", "credit_note_no", "contract_no", "customer_no", "document_no"]) {
    const value = row[key];

    if (typeof value === "string" && value.trim()) return value;
  }

  return "—";
}

export function customerNameOf(row: { legal_name_ar?: string | null; legal_name_en?: string | null; customer_name?: string | null } | null | undefined, language: string): string {
  if (!row) return "—";
  if (row.customer_name) return row.customer_name;
  if (!language.startsWith("ar") && row.legal_name_en) return row.legal_name_en;

  return row.legal_name_ar || row.legal_name_en || "—";
}

// ---------- customers (§1) ----------
export interface AddressValues {
  line1: string;
  city: string;
  country: string;
}

export const EMPTY_ADDRESS: AddressValues = { line1: "", city: "", country: "" };

export interface CustomerValues {
  customer_type: CustomerType;
  legal_name_ar: string;
  legal_name_en: string;
  tax_registration_no: string;
  billing: AddressValues;
  shipping: AddressValues;
  payment_terms_days: string;
  default_currency_code: string;
  credit_limit: string;
  credit_warning_threshold_pct: string;
  sales_rep_user_id: string;
  collector_user_id: string;
  house_account_enabled: boolean;
}

export const EMPTY_CUSTOMER: CustomerValues = {
  customer_type: "company",
  legal_name_ar: "",
  legal_name_en: "",
  tax_registration_no: "",
  billing: EMPTY_ADDRESS,
  shipping: EMPTY_ADDRESS,
  payment_terms_days: "",
  default_currency_code: "",
  credit_limit: "",
  credit_warning_threshold_pct: "",
  sales_rep_user_id: "",
  collector_user_id: "",
  house_account_enabled: false,
};

export function customerProblems(values: CustomerValues, { withLimit = false }: { withLimit?: boolean } = {}): Problems<keyof CustomerValues> {
  const out: Problems<keyof CustomerValues> = {};

  if (!lengthIn(values.legal_name_ar, 1, 200)) out.legal_name_ar = "validation.nameAr";
  if (values.legal_name_en.trim().length > 200) out.legal_name_en = "validation.max200";
  if (values.customer_type === "company" && !values.tax_registration_no.trim()) out.tax_registration_no = "validation.taxNoRequired";
  if (values.tax_registration_no.trim().length > 40) out.tax_registration_no = "validation.max40";
  if (values.payment_terms_days.trim() && intIn(values.payment_terms_days, 0, 365) === null) out.payment_terms_days = "validation.terms";
  if (values.default_currency_code.trim() && !CURRENCY.test(values.default_currency_code.trim().toUpperCase())) out.default_currency_code = "validation.currency";
  if (withLimit && values.credit_limit.trim() && amountOf(values.credit_limit) === null) out.credit_limit = "validation.amount";
  if (values.credit_warning_threshold_pct.trim() && intIn(values.credit_warning_threshold_pct, 1, 100) === null) out.credit_warning_threshold_pct = "validation.pct";

  return out;
}

function addressBody(address: AddressValues): Record<string, string> | undefined {
  const out = Object.fromEntries(Object.entries(address).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));

  return Object.keys(out).length ? out : undefined;
}

export function customerBody(values: CustomerValues, { create, withLimit }: { create: boolean; withLimit?: boolean }): Record<string, unknown> {
  const body: Record<string, unknown> = {
    legal_name_ar: values.legal_name_ar.trim(),
    legal_name_en: values.legal_name_en.trim() || undefined,
    tax_registration_no: values.tax_registration_no.trim() || undefined,
    billing_address: addressBody(values.billing),
    shipping_address: addressBody(values.shipping),
    payment_terms_days: values.payment_terms_days.trim() ? Number(values.payment_terms_days) : undefined,
    default_currency_code: values.default_currency_code.trim() ? values.default_currency_code.trim().toUpperCase() : undefined,
    credit_warning_threshold_pct: values.credit_warning_threshold_pct.trim() ? Number(values.credit_warning_threshold_pct) : undefined,
    sales_rep_user_id: values.sales_rep_user_id || (create ? undefined : null),
    collector_user_id: values.collector_user_id || (create ? undefined : null),
    house_account_enabled: values.house_account_enabled,
  };

  if (create) {
    body.customer_type = values.customer_type;

    if (withLimit && values.credit_limit.trim()) body.credit_limit = amountOf(values.credit_limit);
  }

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export interface ContactValues {
  full_name: string;
  role: string;
  phone: string;
  email: string;
  is_primary: boolean;
}

export const EMPTY_CONTACT: ContactValues = { full_name: "", role: "", phone: "", email: "", is_primary: false };

export function contactProblems(values: ContactValues): Problems<keyof ContactValues> {
  const out: Problems<keyof ContactValues> = {};

  if (!lengthIn(values.full_name, 1, 150)) out.full_name = "validation.contactName";
  if (values.phone.trim().length > 30) out.phone = "validation.max30";
  if (values.email.trim() && !isEmail(values.email)) out.email = "validation.email";

  return out;
}

export function contactBody(values: ContactValues): Record<string, unknown> {
  return {
    full_name: values.full_name.trim(),
    role: values.role.trim() || undefined,
    phone: values.phone.trim() || undefined,
    email: values.email.trim() || undefined,
    is_primary: values.is_primary,
  };
}

/*
 * Status change: blacklisting needs a reason
 * (≤500).
 */
export function statusProblem(status: CustomerStatus, reason: string): string | null {
  if (status === "blacklisted" && !lengthIn(reason, 1, 500)) return "validation.blacklistReason";

  return null;
}

// ---------- credit (§1) ----------
export function availableCredit(limit: string | number | null | undefined, exposure: string | number | null | undefined): bigint {
  const left = unitsOf(limit) - unitsOf(exposure);

  return left > 0n ? left : 0n;
}

/*
 * Exposure as a whole percent of the limit
 * (no limit → null).
 */
export function creditUsePct(exposure: string | number | null | undefined, limit: string | number | null | undefined): number | null {
  const cap = unitsOf(limit);

  if (cap <= 0n) return null;

  return Number((unitsOf(exposure) * 100n) / cap);
}

export function creditTone(pct: number | null, warnAt: number | null | undefined): Tone {
  if (pct === null) return "neutral";
  if (pct >= 100) return "danger";
  if (pct >= (warnAt ?? 80)) return "warning";

  return "success";
}

export function limitProblems(limit: string, pct: string): Problems<"limit" | "pct"> {
  const out: Problems<"limit" | "pct"> = {};

  if (amountOf(limit) === null) out.limit = "validation.amount";
  if (pct.trim() && intIn(pct, 1, 100) === null) out.pct = "validation.pct";

  return out;
}

export const overrideReasonOk = (reason: string) => lengthIn(reason, 10, 500);

// ---------- document lines (§2, §7) ----------
export interface LineValues {
  key: string;
  item_id: string;
  item_name: string;
  description: string;
  qty: string;
  unit_price: string;
  discount_amount: string;
  // SAL free qty (Nov 2026): on top of qty, menu-item lines of invoices only.
  free_qty: string;
}

let lineSeq = 0;

export function emptyLine(): LineValues {
  lineSeq += 1;

  return { key: `line-${lineSeq}`, item_id: "", item_name: "", description: "", qty: "1", unit_price: "", discount_amount: "", free_qty: "" };
}

export function lineProblems(line: LineValues): Problems<"item" | "qty" | "unit_price" | "discount_amount" | "free_qty"> {
  const out: Problems<"item" | "qty" | "unit_price" | "discount_amount" | "free_qty"> = {};
  const qty = amountOf(line.qty);

  if (!line.item_id && !line.description.trim()) out.item = "validation.lineItem";
  if (line.description.trim().length > 300) out.item = "validation.max300";
  if (qty === null || qty <= 0) out.qty = "validation.qty";
  if (line.unit_price.trim() && amountOf(line.unit_price) === null) out.unit_price = "validation.amount";
  if (line.discount_amount.trim() && amountOf(line.discount_amount) === null) out.discount_amount = "validation.amount";

  const free = (line.free_qty ?? "").trim();

  if (free) {
    const value = amountOf(free);

    if (value === null) out.free_qty = "validation.freeQty";
    else if (value > 0 && !line.item_id) out.free_qty = "validation.freeQtyNeedsItem";
  }

  return out;
}

export function linesProblem(lines: readonly LineValues[]): string | null {
  if (lines.length < 1) return "validation.linesMin";
  if (lines.length > 500) return "validation.linesMax";

  return lines.some((line) => Object.keys(lineProblems(line)).length) ? "validation.lines" : null;
}

export function linesBody(lines: readonly LineValues[]): Record<string, unknown>[] {
  return lines.map((line) => {
    const out: Record<string, unknown> = { qty: amountOf(line.qty) };

    if (line.item_id) out.item_id = line.item_id;
    if (line.description.trim()) out.description = line.description.trim();
    if (line.unit_price.trim()) out.unit_price = amountOf(line.unit_price);
    if (line.discount_amount.trim()) out.discount_amount = amountOf(line.discount_amount);

    // Free qty rides only on a menu-item line; 0 is the server's default.
    const free = line.item_id ? amountOf((line.free_qty ?? "").trim()) : null;

    if (free) out.free_qty = free;

    return out;
  });
}

/*
 * Rough line total shown while typing (the
 * server prices empty lines and adds tax).
 * Paid qty only — free qty is outside revenue
 * and the tax base.
 */
export function linesEstimate(lines: readonly LineValues[]): bigint {
  return lines.reduce((sum, line) => {
    const qty = toUnits(line.qty.trim() || "0") ?? 0n;
    const price = toUnits(line.unit_price.trim() || "0") ?? 0n;
    const discount = toUnits(line.discount_amount.trim() || "0") ?? 0n;
    const gross = (qty * price) / 10_000n;

    return sum + (gross > discount ? gross - discount : 0n);
  }, 0n);
}

// ---------- invoices (§2) ----------
export interface InvoiceValues {
  customer_id: string;
  branch_id: string;
  invoice_date: string;
  due_date_override_days: string;
  tax_channel: string;
  revenue_key: string;
  po_reference: string;
  notes: string;
  credit_override_reason: string;
  lines: LineValues[];
}

export function emptyInvoice(branchId = "", today = ""): InvoiceValues {
  return { customer_id: "", branch_id: branchId, invoice_date: today, due_date_override_days: "", tax_channel: "", revenue_key: "", po_reference: "", notes: "", credit_override_reason: "", lines: [emptyLine()] };
}

export function invoiceProblems(values: InvoiceValues): Problems<"customer_id" | "branch_id" | "invoice_date" | "due_date_override_days" | "po_reference" | "notes" | "credit_override_reason" | "lines"> {
  const out: ReturnType<typeof invoiceProblems> = {};

  if (!values.customer_id) out.customer_id = "validation.customer";
  if (!values.branch_id) out.branch_id = "validation.branch";
  if (values.invoice_date && !isDay(values.invoice_date)) out.invoice_date = "validation.date";
  if (values.due_date_override_days.trim() && intIn(values.due_date_override_days, 0, 365) === null) out.due_date_override_days = "validation.terms";
  if (values.po_reference.trim().length > 100) out.po_reference = "validation.max100";
  if (values.notes.trim().length > 1000) out.notes = "validation.max1000";
  if (values.credit_override_reason.trim() && !overrideReasonOk(values.credit_override_reason)) out.credit_override_reason = "validation.reason10";

  const lines = linesProblem(values.lines);

  if (lines) out.lines = lines;

  return out;
}

export function invoiceBody(values: InvoiceValues, { create, clientId }: { create: boolean; clientId?: string }): Record<string, unknown> {
  const body: Record<string, unknown> = {
    invoice_date: values.invoice_date || undefined,
    due_date_override_days: values.due_date_override_days.trim() ? Number(values.due_date_override_days) : undefined,
    tax_channel: values.tax_channel || undefined,
    revenue_key: values.revenue_key || undefined,
    po_reference: values.po_reference.trim() || undefined,
    notes: values.notes.trim() || undefined,
    credit_override_reason: values.credit_override_reason.trim() || undefined,
    lines: linesBody(values.lines),
  };

  if (create) {
    body.customer_id = values.customer_id;
    body.branch_id = values.branch_id;
    body.client_generated_id = clientId;
  }

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export type InvoiceAction = "edit" | "submit" | "approve" | "post" | "cancel" | "void" | "write_off" | "receipt" | "credit_note" | "collect";

/*
 * What can be done next (the server checks
 * again). Paid / written off invoices take no
 * money; a posted invoice is never edited.
 */
export function invoiceActions(invoice: { status: string; collection_status?: string | null }, approvalRequired: boolean | null): InvoiceAction[] {
  const out: InvoiceAction[] = [];
  const collection = invoice.collection_status ?? "";

  switch (invoice.status) {
    case "draft":
      out.push("edit");
      if (approvalRequired !== false) out.push("submit");
      if (approvalRequired !== true) out.push("post");
      out.push("cancel");
      break;
    case "pending_approval":
      out.push("approve", "cancel");
      break;
    case "approved":
      out.push("post", "cancel");
      break;
    case "posted":
      if (collection !== "paid" && collection !== "written_off") out.push("receipt", "collect", "write_off");
      if (collection !== "written_off") out.push("credit_note");
      out.push("void");
      break;
    default:
      break;
  }

  return out;
}

export function invoiceBalance(invoice: { total?: string | null; paid_amount?: string | null; credited_amount?: string | null; balance?: string | null; outstanding_amount?: string | null }): bigint {
  if (invoice.balance != null) return unitsOf(invoice.balance);
  if (invoice.outstanding_amount != null) return unitsOf(invoice.outstanding_amount);

  const left = unitsOf(invoice.total) - unitsOf(invoice.paid_amount) - unitsOf(invoice.credited_amount);

  return left > 0n ? left : 0n;
}

export const voidReasonOk = (reason: string) => lengthIn(reason, 5, 500);
export const writeOffReasonOk = (reason: string) => lengthIn(reason, 20, 500);
export const reasonOk = (reason: string, min = 3, max = 500) => lengthIn(reason, min, max);

export function activityProblem(type: ActivityType, promised: string, note: string, today: string): string | null {
  if (note.trim().length > 1000) return "validation.max1000";

  if (type === "promise_to_pay") {
    if (!isDay(promised)) return "validation.promiseDate";
    if (promised < today) return "validation.promisePast";
  }

  return null;
}

// ---------- receipts and payment vouchers (§3, §4) ----------
export interface ReceiptValues {
  customer_id: string;
  branch_id: string;
  amount: string;
  payment_method: PaymentMethod;
  voucher_type_code: string;
  voucher_date: string;
  reference: string;
  notes: string;
  cheque_no: string;
  cheque_bank: string;
  cheque_drawer: string;
  cheque_due_date: string;
}

export function emptyReceipt(branchId = "", customerId = "", today = ""): ReceiptValues {
  return { customer_id: customerId, branch_id: branchId, amount: "", payment_method: "cash", voucher_type_code: "", voucher_date: today, reference: "", notes: "", cheque_no: "", cheque_bank: "", cheque_drawer: "", cheque_due_date: "" };
}

export function receiptProblems(values: ReceiptValues): Problems<keyof ReceiptValues> {
  const out: Problems<keyof ReceiptValues> = {};
  const amount = amountOf(values.amount);

  if (!values.customer_id) out.customer_id = "validation.customer";
  if (!values.branch_id) out.branch_id = "validation.branch";
  if (amount === null || amount <= 0) out.amount = "validation.amountPositive";
  else if (!amountInRange(values.amount)) out.amount = "validation.amountTooBig";
  if (values.voucher_date && !isDay(values.voucher_date)) out.voucher_date = "validation.date";
  if (values.reference.trim().length > 100) out.reference = "validation.max100";
  if (values.notes.trim().length > 500) out.notes = "validation.max500";

  if (values.payment_method === "cheque") {
    if (!lengthIn(values.cheque_no, 1, 40)) out.cheque_no = "validation.chequeNo";
    if (!lengthIn(values.cheque_bank, 1, 100)) out.cheque_bank = "validation.chequeBank";
    if (!lengthIn(values.cheque_drawer, 1, 150)) out.cheque_drawer = "validation.chequeDrawer";
    if (!isDay(values.cheque_due_date)) out.cheque_due_date = "validation.date";
  }

  return out;
}

export function receiptBody(values: ReceiptValues, { create, clientId }: { create: boolean; clientId?: string }): Record<string, unknown> {
  const cheque = values.payment_method === "cheque";
  const body: Record<string, unknown> = {
    amount: amountOf(values.amount),
    payment_method: values.payment_method,
    voucher_type_code: values.voucher_type_code || undefined,
    voucher_date: values.voucher_date || undefined,
    reference: values.reference.trim() || undefined,
    notes: values.notes.trim() || undefined,
    cheque_no: cheque ? values.cheque_no.trim() : undefined,
    cheque_bank: cheque ? values.cheque_bank.trim() : undefined,
    cheque_drawer: cheque ? values.cheque_drawer.trim() : undefined,
    cheque_due_date: cheque ? values.cheque_due_date : undefined,
  };

  if (create) {
    body.customer_id = values.customer_id;
    body.branch_id = values.branch_id;
    body.client_generated_id = clientId;
  }

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export interface PaymentVoucherValues {
  customer_id: string;
  branch_id: string;
  amount: string;
  payment_method: PaymentMethod;
  reason: string;
  voucher_type_code: string;
  voucher_date: string;
  reference: string;
  credit_note_id: string;
}

export function emptyPaymentVoucher(branchId = "", customerId = "", today = ""): PaymentVoucherValues {
  return { customer_id: customerId, branch_id: branchId, amount: "", payment_method: "cash", reason: "", voucher_type_code: "", voucher_date: today, reference: "", credit_note_id: "" };
}

export function paymentVoucherProblems(values: PaymentVoucherValues): Problems<keyof PaymentVoucherValues> {
  const out: Problems<keyof PaymentVoucherValues> = {};
  const amount = amountOf(values.amount);

  if (!values.customer_id) out.customer_id = "validation.customer";
  if (!values.branch_id) out.branch_id = "validation.branch";
  if (amount === null || amount <= 0) out.amount = "validation.amountPositive";
  else if (!amountInRange(values.amount)) out.amount = "validation.amountTooBig";
  if (!reasonOk(values.reason)) out.reason = "validation.reason3";
  if (values.voucher_date && !isDay(values.voucher_date)) out.voucher_date = "validation.date";
  if (values.reference.trim().length > 100) out.reference = "validation.max100";

  return out;
}

export function paymentVoucherBody(values: PaymentVoucherValues, clientId?: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    customer_id: values.customer_id,
    branch_id: values.branch_id,
    amount: amountOf(values.amount),
    payment_method: values.payment_method,
    reason: values.reason.trim(),
    voucher_type_code: values.voucher_type_code || undefined,
    voucher_date: values.voucher_date || undefined,
    reference: values.reference.trim() || undefined,
    credit_note_id: values.credit_note_id || undefined,
    client_generated_id: clientId,
  };

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export type VoucherAction = "edit" | "post" | "cancel" | "approve" | "void" | "allocate";

export function receiptActions(row: { status: string; unallocated_amount?: string | null }): VoucherAction[] {
  if (row.status === "draft") return ["edit", "post", "cancel"];

  if (row.status === "posted") {
    const free = row.unallocated_amount == null || unitsOf(row.unallocated_amount) > 0n;

    return free ? ["allocate", "void"] : ["void"];
  }

  return [];
}

export function paymentVoucherActions(row: { status: string }): VoucherAction[] {
  switch (row.status) {
    case "draft":
      return ["post", "cancel"];
    case "pending_approval":
      return ["approve", "cancel"];
    case "approved":
      return ["post", "cancel"];
    case "posted":
      return ["void"];
    default:
      return [];
  }
}

/*
 * Cheque life (§3): received → pending_deposit
 * → deposited → cleared | bounced → replaced |
 * written_off.
 */
export function chequeActions(status: string | null | undefined): ChequeAction[] {
  switch (status) {
    case "received":
      return ["schedule-deposit", "deposit"];
    case "pending_deposit":
      return ["deposit"];
    case "deposited":
      return ["clear", "bounce"];
    case "bounced":
      return ["replace", "write-off"];
    default:
      return [];
  }
}

export function chequeActionProblem(action: ChequeAction, note: string, replacement: string): string | null {
  if (note.trim().length > 500) return "validation.max500";
  if ((action === "bounce" || action === "write-off") && !note.trim()) return "validation.chequeNote";
  if (action === "replace" && !lengthIn(replacement, 1, 40)) return "validation.chequeReplacement";

  return null;
}

// ---------- allocations (§5) ----------
export interface OpenInvoice {
  id: string;
  due_date: string | null;
  invoice_date?: string | null;
  balance: bigint;
}

/*
 * The server's auto-match, previewed: oldest
 * due date first (then oldest invoice date),
 * until the money runs out.
 */
export function autoAllocate(amount: bigint, invoices: readonly OpenInvoice[]): { invoice_id: string; amount: bigint }[] {
  const order = [...invoices]
    .filter((row) => row.balance > 0n)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || (a.invoice_date ?? "").localeCompare(b.invoice_date ?? ""));
  const out: { invoice_id: string; amount: bigint }[] = [];
  let left = amount;

  for (const row of order) {
    if (left <= 0n) break;

    const take = row.balance < left ? row.balance : left;

    out.push({ invoice_id: row.id, amount: take });
    left -= take;
  }

  return out;
}

export function allocationProblem(text: string, voucherFree: bigint, invoiceBalance: bigint): string | null {
  const units = toUnits(text.trim());

  if (units === null || units <= 0n || !AMOUNT.test(text.trim())) return "validation.amountPositive";
  if (units > voucherFree) return "validation.overVoucher";
  if (units > invoiceBalance) return "validation.overInvoice";

  return null;
}

/*
 * Manual split when posting a receipt: each
 * row within its invoice's balance, all rows
 * within the receipt.
 */
export function splitProblem(rows: readonly { amount: string; balance: bigint }[], voucher: bigint): string | null {
  let total = 0n;

  for (const row of rows) {
    if (!row.amount.trim()) continue;

    const units = toUnits(row.amount.trim());

    if (units === null || units < 0n || !AMOUNT.test(row.amount.trim())) return "validation.amount";
    if (units > row.balance) return "validation.overInvoice";

    total += units;
  }

  if (total > voucher) return "validation.overVoucher";

  return null;
}

export function splitBody(rows: readonly { invoice_id: string; amount: string }[]): { invoice_id: string; amount: number }[] {
  return rows.flatMap((row) => {
    const amount = amountOf(row.amount);

    return amount && amount > 0 ? [{ invoice_id: row.invoice_id, amount }] : [];
  });
}

// ---------- rounding (W6 §5.2) ----------
/*
 * Round ten-thousandths to the currency's
 * decimals, half away from zero.
 */
export function roundUnits(units: bigint, decimals: number): bigint {
  const step = 10n ** BigInt(4 - Math.max(0, Math.min(decimals, 4)));
  const abs = units < 0n ? -units : units;
  const rounded = ((abs + step / 2n) / step) * step;

  return units < 0n ? -rounded : rounded;
}

/*
 * part / whole of an amount, rounded to the
 * currency (credit note share of a line).
 */
export function proportional(total: bigint, part: bigint, whole: bigint, decimals: number): bigint {
  if (whole <= 0n) return 0n;

  return roundUnits((total * part) / whole, decimals);
}

/*
 * Free qty of a saved line as a number; a
 * missing, zero or bad value → null.
 */
export function freeQtyOf(line: { free_qty?: string | number | null }): number | null {
  const value = Number(line.free_qty ?? 0);

  return Number.isFinite(value) && value > 0 ? value : null;
}

export const hasFreeQty = (lines: readonly { free_qty?: string | number | null }[] | null | undefined) => (lines ?? []).some((line) => freeQtyOf(line) !== null);

export interface CreditLine {
  id: string;
  qty: string;
  credited_qty?: string | null;
  line_total?: string | null;
  credited_amount?: string | null;
}

export function creditableQty(line: CreditLine): bigint {
  const left = unitsOf(line.qty) - unitsOf(line.credited_qty);

  return left > 0n ? left : 0n;
}

/*
 * Estimate of a credit note: each line's share
 * rounded to the currency; a line credited in
 * full takes what's left of it, so the notes
 * that close an invoice add up to it exactly.
 */
export function creditEstimate(lines: readonly CreditLine[], picks: Record<string, string>, decimals: number): bigint {
  return lines.reduce((sum, line) => {
    const pick = toUnits((picks[line.id] ?? "").trim() || "0") ?? 0n;
    const left = creditableQty(line);

    if (pick <= 0n || left <= 0n) return sum;

    const total = unitsOf(line.line_total);

    if (pick >= left) return sum + (total - (line.credited_amount != null ? unitsOf(line.credited_amount) : proportional(total, unitsOf(line.credited_qty), unitsOf(line.qty), decimals)));

    return sum + proportional(total, pick, unitsOf(line.qty), decimals);
  }, 0n);
}

export function creditPicksProblem(lines: readonly CreditLine[], picks: Record<string, string>): string | null {
  let any = false;

  for (const line of lines) {
    const text = (picks[line.id] ?? "").trim();

    if (!text) continue;

    const units = toUnits(text);

    if (units === null || units < 0n) return "validation.qty";
    if (units > creditableQty(line)) return "validation.overQty";
    if (units > 0n) any = true;
  }

  return any ? null : "validation.pickLine";
}

export function creditLinesBody(picks: Record<string, string>): { invoice_line_id: string; qty: number }[] {
  return Object.entries(picks).flatMap(([id, text]) => {
    const qty = amountOf(text);

    return qty && qty > 0 ? [{ invoice_line_id: id, qty }] : [];
  });
}

/*
 * Sales return (Nov 2026): did the goods come
 * back, and in what state. Good goods go back
 * to stock on post; damaged ones don't.
 */
export const GOODS_CONDITIONS = ["good", "damaged"] as const;
export type GoodsCondition = (typeof GOODS_CONDITIONS)[number];

export function creditGoodsBody(returned: boolean, condition: GoodsCondition): { goods_returned: boolean; goods_condition?: GoodsCondition } {
  return returned ? { goods_returned: true, goods_condition: condition } : { goods_returned: false };
}

/*
 * The note's goods line on its page: null when
 * the server sent nothing (older notes).
 */
export function goodsReturnKey(note: { goods_returned?: boolean | null; goods_condition?: string | null }): string | null {
  if (note.goods_returned == null) return null;
  if (!note.goods_returned) return "creditNotes.goodsNotReturned";

  return note.goods_condition === "damaged" ? "creditNotes.goodsReturnedDamaged" : "creditNotes.goodsReturnedGood";
}

/*
 * 409 INSUFFICIENT_STOCK on post: the item and,
 * when the invoice line is known, its number.
 */
export function stockShortage(data: unknown, lines: readonly { id: string; item_name?: string | null; description?: string | null }[] = []): { item: string | null; line: number | null } {
  const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
  const lineId = typeof record.invoice_line_id === "string" ? record.invoice_line_id : null;
  const index = lineId ? lines.findIndex((line) => line.id === lineId) : -1;
  const named = typeof record.item_name === "string" && record.item_name.trim() ? record.item_name.trim() : null;
  const fallback = index >= 0 ? lines[index]?.item_name || lines[index]?.description || null : null;

  return { item: named ?? fallback, line: index >= 0 ? index + 1 : null };
}

export type CreditNoteAction = "post" | "cancel" | "apply" | "refund";

export function creditNoteActions(row: { status: string; available_credit?: string | null }): CreditNoteAction[] {
  if (row.status === "draft") return ["post", "cancel"];
  if (row.status === "posted" && unitsOf(row.available_credit) > 0n) return ["apply", "refund"];

  return [];
}

// ---------- documents (§7) ----------
export type DocAction = "edit" | "send" | "accept" | "reject" | "confirm" | "cancel" | "convert" | "deliver" | "invoice";

export function documentActions(doc: { doc_type: string; status: string }): DocAction[] {
  const { doc_type: type, status } = doc;

  if (type === "quote") {
    if (status === "draft") return ["edit", "send", "cancel"];
    if (status === "sent") return ["accept", "reject", "cancel"];
    if (status === "accepted") return ["convert", "invoice", "cancel"];

    return [];
  }

  if (type === "order") {
    if (status === "draft") return ["edit", "confirm", "cancel"];
    if (status === "confirmed" || status === "partially_delivered" || status === "partially_invoiced") return ["deliver", "invoice", "cancel"];
    if (status === "delivered") return ["invoice"];

    return [];
  }

  if (type === "delivery_note" && status !== "invoiced" && status !== "cancelled") return ["invoice"];

  return [];
}

export interface DocumentValues {
  doc_type: "quote" | "order";
  customer_id: string;
  branch_id: string;
  doc_date: string;
  valid_until: string;
  delivery_date: string;
  delivery_line1: string;
  delivery_city: string;
  po_reference: string;
  notes: string;
  tax_channel: string;
  lines: LineValues[];
}

export function emptyDocument(type: "quote" | "order", branchId = "", today = ""): DocumentValues {
  return { doc_type: type, customer_id: "", branch_id: branchId, doc_date: today, valid_until: "", delivery_date: "", delivery_line1: "", delivery_city: "", po_reference: "", notes: "", tax_channel: "", lines: [emptyLine()] };
}

export function documentProblems(values: DocumentValues): Problems<"customer_id" | "branch_id" | "doc_date" | "valid_until" | "delivery_date" | "po_reference" | "notes" | "lines"> {
  const out: ReturnType<typeof documentProblems> = {};

  if (!values.customer_id) out.customer_id = "validation.customer";
  if (!values.branch_id) out.branch_id = "validation.branch";
  if (values.doc_date && !isDay(values.doc_date)) out.doc_date = "validation.date";

  if (values.doc_type === "quote") {
    if (!isDay(values.valid_until)) out.valid_until = "validation.validUntil";
    else if (values.doc_date && values.valid_until < values.doc_date) out.valid_until = "validation.validUntilBefore";
  }

  if (values.delivery_date && !isDay(values.delivery_date)) out.delivery_date = "validation.date";
  if (values.po_reference.trim().length > 100) out.po_reference = "validation.max100";
  if (values.notes.trim().length > 1000) out.notes = "validation.max1000";

  const lines = linesProblem(values.lines);

  if (lines) out.lines = lines;

  return out;
}

export function documentBody(values: DocumentValues, create: boolean): Record<string, unknown> {
  const address = addressBody({ line1: values.delivery_line1, city: values.delivery_city, country: "" });
  const body: Record<string, unknown> = {
    doc_date: values.doc_date || undefined,
    valid_until: values.doc_type === "quote" ? values.valid_until || undefined : undefined,
    delivery_date: values.delivery_date || undefined,
    delivery_address: address,
    po_reference: values.po_reference.trim() || undefined,
    notes: values.notes.trim() || undefined,
    tax_channel: values.tax_channel || undefined,
    lines: linesBody(values.lines),
  };

  if (create) {
    body.doc_type = values.doc_type;
    body.customer_id = values.customer_id;
    body.branch_id = values.branch_id;
  }

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export interface SourceLine {
  id: string;
  qty: string;
  delivered_qty?: string | null;
  invoiced_qty?: string | null;
}

/*
 * What's left to deliver / invoice on a line.
 */
export function remainingQty(line: SourceLine, mode: "deliver" | "invoice"): bigint {
  const done = unitsOf(mode === "deliver" ? line.delivered_qty : line.invoiced_qty);
  const left = unitsOf(line.qty) - done;

  return left > 0n ? left : 0n;
}

/*
 * FromDocumentDto: no lines = everything left.
 */
export function fromDocumentBody(lines: readonly SourceLine[], picks: Record<string, string>, mode: "deliver" | "invoice", extra: { doc_date?: string; notes?: string } = {}): Record<string, unknown> {
  const chosen = lines.flatMap((line) => {
    const qty = amountOf((picks[line.id] ?? "").trim());

    return qty && qty > 0 ? [{ source_line_id: line.id, qty }] : [];
  });
  const all = chosen.length === lines.length && chosen.every((row) => {
    const line = lines.find((item) => item.id === row.source_line_id);

    return line ? (toUnits(String(row.qty)) ?? 0n) >= remainingQty(line, mode) : false;
  });
  const body: Record<string, unknown> = {};

  if (!all && chosen.length) body.lines = chosen;
  if (extra.doc_date) body.doc_date = extra.doc_date;
  if (extra.notes?.trim()) body.notes = extra.notes.trim();

  return body;
}

export function fromDocumentProblem(lines: readonly SourceLine[], picks: Record<string, string>, mode: "deliver" | "invoice"): string | null {
  let any = false;

  for (const line of lines) {
    const text = (picks[line.id] ?? "").trim();

    if (!text) continue;

    const units = toUnits(text);

    if (units === null || units < 0n) return "validation.qty";
    if (units > remainingQty(line, mode)) return "validation.overQty";
    if (units > 0n) any = true;
  }

  return any ? null : "validation.pickLine";
}

// ---------- price agreements (§8) ----------
export function priceAgreementProblems(values: { customer_id: string; item_id: string; agreed_price: string; valid_from: string; valid_to: string }): Problems<"customer_id" | "item_id" | "agreed_price" | "valid_from" | "valid_to"> {
  const out: ReturnType<typeof priceAgreementProblems> = {};

  if (!values.customer_id) out.customer_id = "validation.customer";
  if (!values.item_id) out.item_id = "validation.item";
  if (amountOf(values.agreed_price) === null) out.agreed_price = "validation.amount";
  if (!isDay(values.valid_from)) out.valid_from = "validation.date";
  if (values.valid_to && !isDay(values.valid_to)) out.valid_to = "validation.date";
  else if (values.valid_to && values.valid_from && values.valid_to < values.valid_from) out.valid_to = "validation.periodOrder";

  return out;
}

// ---------- contracts (§9) ----------
export interface MilestoneValues {
  key: string;
  milestone_ref: string;
  description: string;
  amount: string;
  due_date: string;
}

export interface ContractValues {
  customer_id: string;
  branch_id: string;
  external_operational_contract_id: string;
  ctr_verified: boolean;
  billing_schedule: BillingSchedule;
  start_date: string;
  end_date: string;
  billing_description: string;
  billing_amount: string;
  billing_day: string;
  payment_terms_days: string;
  milestones: MilestoneValues[];
}

export function emptyContract(branchId = "", today = ""): ContractValues {
  return { customer_id: "", branch_id: branchId, external_operational_contract_id: "", ctr_verified: false, billing_schedule: "monthly_recurring", start_date: today, end_date: "", billing_description: "", billing_amount: "", billing_day: "", payment_terms_days: "", milestones: [] };
}

export function contractProblems(values: ContractValues): Problems<keyof ContractValues> {
  const out: Problems<keyof ContractValues> = {};

  if (!values.customer_id) out.customer_id = "validation.customer";
  if (!values.branch_id) out.branch_id = "validation.branch";
  if (!values.external_operational_contract_id.trim()) out.external_operational_contract_id = "validation.contractRef";
  if (!isDay(values.start_date)) out.start_date = "validation.date";
  if (values.end_date && !isDay(values.end_date)) out.end_date = "validation.date";
  else if (values.end_date && values.end_date < values.start_date) out.end_date = "validation.periodOrder";
  if (values.billing_description.trim().length > 300) out.billing_description = "validation.max300";
  if (values.billing_day.trim() && intIn(values.billing_day, 1, 28) === null) out.billing_day = "validation.billingDay";
  if (values.payment_terms_days.trim() && intIn(values.payment_terms_days, 0, 365) === null) out.payment_terms_days = "validation.terms";

  if (values.billing_schedule === "milestone") {
    if (!values.milestones.length) out.milestones = "validation.milestonesMin";
    else if (values.milestones.length > 200) out.milestones = "validation.milestonesMax";
    else if (values.milestones.some((row) => !lengthIn(row.milestone_ref, 1, 100) || !row.description.trim() || amountOf(row.amount) === null || (row.due_date && !isDay(row.due_date)))) out.milestones = "validation.milestones";
    else if (new Set(values.milestones.map((row) => row.milestone_ref.trim())).size !== values.milestones.length) out.milestones = "validation.milestoneDuplicate";
  } else if (amountOf(values.billing_amount) === null) {
    out.billing_amount = "validation.amount";
  }

  return out;
}

export function contractBody(values: ContractValues): Record<string, unknown> {
  const milestone = values.billing_schedule === "milestone";
  const body: Record<string, unknown> = {
    customer_id: values.customer_id,
    branch_id: values.branch_id,
    external_operational_contract_id: values.external_operational_contract_id.trim(),
    billing_schedule: values.billing_schedule,
    start_date: values.start_date,
    ctr_verified: values.ctr_verified || undefined,
    end_date: values.end_date || undefined,
    billing_description: values.billing_description.trim() || undefined,
    billing_amount: !milestone ? (amountOf(values.billing_amount) ?? undefined) : undefined,
    billing_day: values.billing_schedule === "monthly_recurring" && values.billing_day.trim() ? Number(values.billing_day) : undefined,
    payment_terms_days: values.payment_terms_days.trim() ? Number(values.payment_terms_days) : undefined,
    milestones: milestone
      ? values.milestones.map((row) => ({ milestone_ref: row.milestone_ref.trim(), description: row.description.trim(), amount: amountOf(row.amount), ...(row.due_date ? { due_date: row.due_date } : {}) }))
      : undefined,
  };

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

// ---------- statement and reports (§10) ----------
export function monthsBetween(from: string, to: string): number {
  const [fy = 0, fm = 0, fd = 0] = from.split("-").map(Number);
  const [ty = 0, tm = 0, td = 0] = to.split("-").map(Number);

  return (ty - fy) * 12 + (tm - fm) + (td > fd ? 1 : 0);
}

/*
 * Statement range: both days, in order, and
 * no more than 24 months (RPT_RANGE_TOO_LARGE).
 */
export function rangeProblem(from: string, to: string, maxMonths = 24): string | null {
  if (!isDay(from) || !isDay(to)) return "validation.range";
  if (to < from) return "validation.rangeOrder";
  if (monthsBetween(from, to) > maxMonths) return "validation.rangeTooLarge";

  return null;
}

export function compareProblem(from: string, to: string, compareFrom: string, compareTo: string): string | null {
  const base = rangeProblem(from, to, 1200);

  if (base) return base;
  if (!compareFrom && !compareTo) return null;
  if (!compareFrom || !compareTo) return "validation.compareIncomplete";
  if (rangeProblem(compareFrom, compareTo, 1200)) return "validation.range";
  if (compareFrom <= to && compareTo >= from) return "validation.compareOverlap";

  return null;
}

/*
 * Bucket of an open amount by days past due
 * on `asOf`.
 */
export function agingBucket(dueDate: string | null | undefined, asOf: string): AgingBucket {
  if (!dueDate || !isDay(dueDate.slice(0, 10))) return "current";

  const days = Math.round((Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${dueDate.slice(0, 10)}T00:00:00Z`)) / 86_400_000);

  if (days <= 0) return "current";
  if (days <= 30) return "d1_30";
  if (days <= 60) return "d31_60";
  if (days <= 90) return "d61_90";

  return "d90_plus";
}

const BUCKET_ALIASES: Record<AgingBucket, readonly string[]> = {
  current: ["current", "not_due", "bucket_current"],
  d1_30: ["d1_30", "days_1_30", "bucket_1_30", "b1_30", "1_30"],
  d31_60: ["d31_60", "days_31_60", "bucket_31_60", "b31_60", "31_60"],
  d61_90: ["d61_90", "days_61_90", "bucket_61_90", "b61_90", "61_90"],
  d90_plus: ["d90_plus", "days_over_90", "over_90", "days_90_plus", "bucket_90_plus", "b90_plus", "90_plus"],
};

/*
 * The aging row's buckets — the field names
 * aren't spelled out (§10), so a few spellings
 * are read; the total is the sum when missing.
 */
export function agingOf(row: Record<string, unknown>): Record<AgingBucket | "total", bigint> {
  const box = (row.buckets && typeof row.buckets === "object" ? row.buckets : row) as Record<string, unknown>;
  const pick = (names: readonly string[]) => {
    const name = names.find((key) => box[key] != null);

    return name ? unitsOf(box[name] as string) : 0n;
  };
  const out = Object.fromEntries(AGING_BUCKETS.map((bucket) => [bucket, pick(BUCKET_ALIASES[bucket])])) as Record<AgingBucket, bigint>;
  const sum = AGING_BUCKETS.reduce((total, bucket) => total + out[bucket], 0n);
  const total = row.total != null ? unitsOf(row.total as string) : row.total_outstanding != null ? unitsOf(row.total_outstanding as string) : sum;

  return { ...out, total };
}

export function agingTotals(rows: readonly Record<string, unknown>[]): Record<AgingBucket | "total", bigint> {
  const zero = { current: 0n, d1_30: 0n, d31_60: 0n, d61_90: 0n, d90_plus: 0n, total: 0n };

  return rows.reduce<Record<AgingBucket | "total", bigint>>((sum, row) => {
    const one = agingOf(row);

    return { current: sum.current + one.current, d1_30: sum.d1_30 + one.d1_30, d31_60: sum.d31_60 + one.d31_60, d61_90: sum.d61_90 + one.d61_90, d90_plus: sum.d90_plus + one.d90_plus, total: sum.total + one.total };
  }, zero);
}

/*
 * Running balance for statement rows that
 * don't carry one: opening + debit − credit.
 */
export function runningBalances(opening: string | number | null | undefined, rows: readonly { debit?: string | null; credit?: string | null; balance?: string | null }[]): bigint[] {
  let balance = unitsOf(opening);

  return rows.map((row) => {
    balance = row.balance != null ? unitsOf(row.balance) : balance + unitsOf(row.debit) - unitsOf(row.credit);

    return balance;
  });
}

export function sendStatementProblem(email: string): string | null {
  return email.trim() && !isEmail(email) ? "validation.email" : null;
}

/*
 * Z2 §6 (BREAKING): a failed send is now 503
 * (mail not set up) or 502 (delivery failed)
 * with SAL_STATEMENT_EMAIL_FAILED, not a 200.
 * Returns the message key, or null when the
 * error is something else.
 */
export function statementSendFailureKey(error: { status?: number | null; code?: string | null; data?: Record<string, unknown> }): string | null {
  const reason = typeof error.data?.reason_code === "string" ? error.data.reason_code : "";

  if (error.code !== "SAL_STATEMENT_EMAIL_FAILED" && error.status !== 502 && error.status !== 503) return null;

  if (reason === "EMAIL_SERVICE_NOT_CONFIGURED" || (!reason && error.status === 503)) return "statement.sendNotConfigured";

  return "statement.sendFailed";
}

// ---------- voucher types (§4) ----------
export interface VoucherTypeValues {
  code: string;
  name: string;
  direction: VoucherDirection;
  numbering_prefix: string;
  reset_frequency: (typeof RESET_FREQUENCIES)[number];
  auto_approve_max_amount: string;
  counter_mapping_key: (typeof COUNTER_KEYS)[number];
  is_active: boolean;
}

export function voucherTypeProblems(values: VoucherTypeValues): Problems<keyof VoucherTypeValues> {
  const out: Problems<keyof VoucherTypeValues> = {};

  if (!/^[A-Z0-9_]{2,30}$/.test(values.code)) out.code = "validation.code";
  if (!lengthIn(values.name, 1, 100)) out.name = "validation.name100";
  if (!/^[A-Z0-9]{1,10}$/.test(values.numbering_prefix.trim().toUpperCase())) out.numbering_prefix = "validation.prefix";
  if (amountOf(values.auto_approve_max_amount) === null) out.auto_approve_max_amount = "validation.amount";

  return out;
}

export function voucherTypeBody(values: VoucherTypeValues): Record<string, unknown> {
  return {
    code: values.code,
    name: values.name.trim(),
    direction: values.direction,
    numbering_prefix: values.numbering_prefix.trim().toUpperCase(),
    reset_frequency: values.reset_frequency,
    auto_approve_max_amount: amountOf(values.auto_approve_max_amount),
    counter_mapping_key: values.counter_mapping_key,
    is_active: values.is_active,
  };
}

// ---------- settings (§11) ----------
export interface SettingsValues {
  default_payment_terms_days: string;
  credit_warning_threshold_pct: string;
  due_soon_days: string;
  invoice_approval_required: boolean;
  default_revenue_key: string;
  tax_channel: string;
  price_discount_approval_pct: string;
  override_valid_hours: string;
  free_goods_cost_account: string;
}

// Where the cost of free goods posts (new invoices only).
export const FREE_GOODS_COST_ACCOUNTS = ["cogs", "promotion_expense"] as const;

export function settingsProblems(values: SettingsValues): Problems<keyof SettingsValues> {
  const out: Problems<keyof SettingsValues> = {};

  if (intIn(values.default_payment_terms_days, 0, 365) === null) out.default_payment_terms_days = "validation.terms";
  if (intIn(values.credit_warning_threshold_pct, 1, 100) === null) out.credit_warning_threshold_pct = "validation.pct";
  if (intIn(values.due_soon_days, 0, 60) === null) out.due_soon_days = "validation.dueSoon";
  if (intIn(values.price_discount_approval_pct, 0, 100) === null) out.price_discount_approval_pct = "validation.pct0";
  if (intIn(values.override_valid_hours, 1, 720) === null) out.override_valid_hours = "validation.hours";

  return out;
}

/*
 * PATCH is partial: only what changed.
 */
export function settingsBody(values: SettingsValues, before: SettingsValues): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const numbers: (keyof SettingsValues)[] = ["default_payment_terms_days", "credit_warning_threshold_pct", "due_soon_days", "price_discount_approval_pct", "override_valid_hours"];

  for (const key of Object.keys(values) as (keyof SettingsValues)[]) {
    if (values[key] === before[key]) continue;

    out[key] = numbers.includes(key) ? Number(values[key]) : values[key] === "" ? null : values[key];
  }

  return out;
}

// ---------- printing ----------
export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/*
 * Statement file name fallback.
 */
export function statementFileName(customerNo: string, from: string, to: string, format: StatementFormat): string {
  const safe = customerNo.replace(/[^A-Za-z0-9-]+/g, "") || "customer";

  return `statement-${safe}-${from}-${to}.${format}`;
}
