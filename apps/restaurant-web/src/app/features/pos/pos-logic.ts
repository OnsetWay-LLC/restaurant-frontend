import {
  codeFromName,
} from "../../lib/random-code";

import type {
  BranchSettings,
  ChequeAction,
  ChequeStatus,
  Invoice,
  KitchenRoute,
  PeriodReadiness,
  PeriodStatus,
  SettlementStatus,
  SnapshotLine,
  TipDistributionStatus,
  TipMethod,
  TipMode,
  VarianceStatus,
} from "./pos-types";

/*
 * ==========================================
 * POS — PURE LOGIC (management side)
 * ==========================================
 */

// ---------- defensive reading ----------
/*
 * A list from a reply: a plain array, or one
 * inside { items } / { data } / { rows } / …
 * Anything else reads as empty.
 */
export function listOf<T>(data: unknown, keys: readonly string[] = ["items", "data", "rows", "results"]): T[] {
  if (Array.isArray(data)) return data as T[];
  if (!data || typeof data !== "object") return [];

  const box = data as Record<string, unknown>;
  const inner = keys.map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export function pageOf<T>(data: unknown, page = 1, limit = 50): { items: T[]; total: number; page: number; limit: number } {
  const items = listOf<T>(data);
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

  return { items, total: num(box.total, items.length), page: num(box.page, page), limit: num(box.limit, limit) };
}

export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);

export interface CustomerOption {
  id: string;
  name: string;
  phone: string | null;
}

/*
 * GET /customers?search= (CRM): the outer shape
 * and the name field are read defensively.
 */
export function customerRows(data: unknown): CustomerOption[] {
  return listOf<Record<string, unknown>>(data, ["items", "data", "customers", "rows"]).flatMap((row) => {
    const id = text(row?.id);

    if (!id) return [];

    const name = text(row.full_name) ?? text(row.name) ?? text(row.display_name) ?? [text(row.first_name), text(row.last_name)].filter(Boolean).join(" ");

    return [{ id, name: name || text(row.phone) || "—", phone: text(row.phone) }];
  });
}

// ---------- input checks ----------
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = (value: string) => UUID.test(value.trim());

/*
 * PIN rules (POS §1.1): 4–8 digits, not all the
 * same digit, not a run up or down.
 */
export function pinProblem(pin: string): "format" | "weak" | null {
  if (!/^\d{4,8}$/.test(pin)) return "format";
  if (/^(\d)\1+$/.test(pin)) return "weak";

  const digits = [...pin].map(Number);
  const steps = digits.slice(1).map((digit, index) => digit - digits[index]!);

  if (steps.every((step) => step === 1) || steps.every((step) => step === -1)) return "weak";

  return null;
}

export function toNumber(value: string): number {
  return Number(value.trim().replace(",", "."));
}

/*
 * An amount typed by a person: a number with at
 * most `decimals` places, inside [min, max].
 */
export function amountProblem(value: string, { min = 0, max = 99_999_999, decimals = 3, required = true, positive = false }: { min?: number; max?: number; decimals?: number; required?: boolean; positive?: boolean } = {}): "required" | "amount" | null {
  const trimmed = value.trim().replace(",", ".");

  if (!trimmed) return required ? "required" : null;
  if (!new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(trimmed)) return "amount";

  const number = Number(trimmed);

  if (number < min || number > max || (positive && number <= 0)) return "amount";

  return null;
}

export function wholeProblem(value: string, min: number, max: number): "whole" | null {
  if (!/^\d+$/.test(value.trim())) return "whole";

  const number = Number(value);

  return number < min || number > max ? "whole" : null;
}

const same = (a: unknown, b: unknown) => String(a ?? "") === String(b ?? "");

const plain = (value: string | number | null | undefined) => {
  if (value === null || value === undefined || value === "") return "";

  const number = Number(value);

  return Number.isFinite(number) ? String(number) : String(value);
};

// ---------- branch settings (§5.4 + addendum §7) ----------
export interface BranchSettingsValues {
  warehouseId: string;
  chequeThreshold: string;
  chequeAlertDays: string;
  tipMode: TipMode;
  qrSamePrice: boolean;
}

export function branchSettingsValues(data: BranchSettings | undefined): BranchSettingsValues {
  return {
    warehouseId: data?.sales_warehouse_id ?? "",
    chequeThreshold: plain(data?.cheque_approval_threshold ?? 500),
    chequeAlertDays: plain(data?.cheque_alert_days ?? 3),
    tipMode: data?.tip_mode ?? "individual",
    qrSamePrice: data?.qr_same_price ?? true,
  };
}

export function branchSettingsProblems(values: BranchSettingsValues): Partial<Record<"chequeThreshold" | "chequeAlertDays", string>> {
  const out: Partial<Record<"chequeThreshold" | "chequeAlertDays", string>> = {};

  if (amountProblem(values.chequeThreshold)) out.chequeThreshold = "errors.amount";
  if (wholeProblem(values.chequeAlertDays, 0, 60)) out.chequeAlertDays = "errors.alertDays";

  return out;
}

/*
 * Only what changed goes out. The sales warehouse
 * is sent only when it changed (the addendum: a
 * missing field keeps it; null clears it).
 */
export function branchSettingsBody(before: BranchSettingsValues, values: BranchSettingsValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (values.warehouseId !== before.warehouseId) body.sales_warehouse_id = values.warehouseId || null;
  if (!same(toNumber(values.chequeThreshold), toNumber(before.chequeThreshold))) body.cheque_approval_threshold = toNumber(values.chequeThreshold);
  if (!same(values.chequeAlertDays.trim(), before.chequeAlertDays)) body.cheque_alert_days = Number(values.chequeAlertDays);
  if (values.tipMode !== before.tipMode) body.tip_mode = values.tipMode;
  if (values.qrSamePrice !== before.qrSamePrice) body.qr_same_price = values.qrSamePrice;

  return body;
}

// ---------- cash policy (§2.2) ----------
export interface PolicyValues {
  threshold: string;
  payout: string;
  largeCashIn: string;
}

export function policyValues(data: { threshold_amount?: string; payout_approval_threshold?: string; large_cash_in_threshold?: string } | undefined): PolicyValues {
  return {
    threshold: plain(data?.threshold_amount ?? "2"),
    payout: plain(data?.payout_approval_threshold ?? "50"),
    largeCashIn: plain(data?.large_cash_in_threshold ?? "500"),
  };
}

export function policyProblems(values: PolicyValues): Partial<Record<keyof PolicyValues, string>> {
  const out: Partial<Record<keyof PolicyValues, string>> = {};

  for (const key of ["threshold", "payout", "largeCashIn"] as const) {
    if (amountProblem(values[key], { decimals: 4 })) out[key] = "errors.amount";
  }

  return out;
}

export function policyBody(branchId: string, values: PolicyValues) {
  return { branch_id: branchId, threshold_amount: toNumber(values.threshold), payout_approval_threshold: toNumber(values.payout), large_cash_in_threshold: toNumber(values.largeCashIn) };
}

// ---------- discount policy (§4.6) ----------
export interface DiscountRowValues {
  roleCode: string;
  maxPercent: string;
  compLimit: string;
}

export function discountRowProblems(values: DiscountRowValues): Partial<Record<keyof DiscountRowValues, string>> {
  const out: Partial<Record<keyof DiscountRowValues, string>> = {};

  if (!/^[A-Z0-9_]{2,60}$/.test(values.roleCode)) out.roleCode = "errors.role";
  if (amountProblem(values.maxPercent, { max: 100, decimals: 2, required: false })) out.maxPercent = "errors.percent";
  if (amountProblem(values.compLimit, { decimals: 3, required: false })) out.compLimit = "errors.amount";

  return out;
}

/*
 * Empty = no limit (null). No branch = the
 * restaurant-wide row.
 */
export function discountRowBody(branchId: string | null, values: DiscountRowValues) {
  return {
    ...(branchId ? { branch_id: branchId } : {}),
    role_code: values.roleCode,
    max_discount_percent: values.maxPercent.trim() ? toNumber(values.maxPercent) : null,
    comp_daily_limit: values.compLimit.trim() ? toNumber(values.compLimit) : null,
  };
}

// ---------- kitchen (§5.4) ----------
export type RouteTarget = "item" | "category" | "default";

export function routeTarget(route: Pick<KitchenRoute, "item_id" | "category_id" | "is_default">): RouteTarget {
  if (route.item_id) return "item";

  return route.category_id ? "category" : "default";
}

/*
 * Exactly one target (KDS_ROUTE_TARGET otherwise).
 */
export function routeBody(branchId: string, stationId: string, target: RouteTarget, targetId: string) {
  const base = { branch_id: branchId, station_id: stationId };

  if (target === "item") return { ...base, item_id: targetId };
  if (target === "category") return { ...base, category_id: targetId };

  return { ...base, is_default: true };
}

/*
 * Default routes first, then categories, then
 * single items.
 */
export function sortRoutes<T extends Pick<KitchenRoute, "item_id" | "category_id" | "is_default">>(routes: readonly T[]): T[] {
  const rank: Record<RouteTarget, number> = { default: 0, category: 1, item: 2 };

  return [...routes].sort((a, b) => rank[routeTarget(a)] - rank[routeTarget(b)]);
}

/*
 * The station's hidden code, made from its name
 * (POS §5.4 needs ^[A-Za-z0-9_-]{1,30}$).
 */
export const stationCode = (name: string, attempt = 0) => codeFromName(name, { prefix: "ST", attempt });

// ---------- cheques (§6.3) ----------
const CHEQUE_FLOW: Record<ChequeStatus, ChequeAction[]> = {
  received: ["schedule-deposit", "deposit"],
  pending_deposit: ["deposit"],
  deposited: ["clear", "bounce"],
  bounced: ["replace", "write-off"],
  cleared: [],
  replaced: [],
  written_off: [],
};

export const CHEQUE_STATUSES = Object.keys(CHEQUE_FLOW) as ChequeStatus[];

export const chequeActions = (status: ChequeStatus): ChequeAction[] => CHEQUE_FLOW[status] ?? [];

/*
 * Cheque statuses grew (Batch 10 BREAKING): a
 * status this screen doesn't know yet shows as
 * "other", never as its raw code.
 */
export const chequeStatusKey = (status: string | null | undefined): string => (status && status in CHEQUE_FLOW ? status : "other");

export function chequeNeeds(action: ChequeAction): "replacement" | "note" | null {
  if (action === "replace") return "replacement";

  return action === "write-off" ? "note" : null;
}

export function chequeActionProblem(action: ChequeAction, values: { note: string; replacement: string }): string | null {
  const needs = chequeNeeds(action);

  if (needs === "replacement" && !values.replacement.trim()) return "errors.replacement";
  if (needs === "note" && !values.note.trim()) return "errors.note";
  if (values.note.length > 300) return "errors.noteLong";

  return values.replacement.length > 40 ? "errors.replacementLong" : null;
}

export function chequeActionBody(action: ChequeAction, values: { note: string; replacement: string }) {
  return {
    ...(values.note.trim() ? { note: values.note.trim() } : {}),
    ...(action === "replace" ? { replaced_by_cheque_no: values.replacement.trim() } : {}),
  };
}

export const CHEQUE_TONE: Record<ChequeStatus, "neutral" | "info" | "warning" | "success" | "danger"> = {
  received: "info",
  pending_deposit: "info",
  deposited: "warning",
  cleared: "success",
  bounced: "danger",
  replaced: "neutral",
  written_off: "neutral",
};

export interface ReportRow {
  key: string;
  label: string;
  count: number;
  amount: string;
}

/*
 * GET /pos/cheques/reports: the contract names
 * the groups, not the row shape; each row's
 * label, count and amount are read defensively.
 */
export function reportRows(data: unknown): ReportRow[] {
  return listOf<Record<string, unknown>>(data, ["items", "rows", "groups", "data"]).map((row, index) => {
    const label = text(row.label) ?? text(row.customer_name) ?? text(row.branch_name) ?? text(row.status) ?? text(row.due_date) ?? text(row.key) ?? text(row.group) ?? "";
    const count = Number(row.count ?? row.cheques ?? row.cheques_count ?? 0);

    return { key: `${label}-${index}`, label, count: Number.isFinite(count) ? count : 0, amount: String(row.amount ?? row.total ?? row.total_amount ?? "0") };
  });
}

// ---------- drawers (§2.4) ----------
export function varianceTone(amount: string | null | undefined): "success" | "warning" | "danger" | "neutral" {
  if (amount === null || amount === undefined) return "neutral";

  const number = Number(amount);

  if (number === 0) return "success";

  return number > 0 ? "warning" : "danger";
}

export const VARIANCE_TONE: Record<VarianceStatus, "success" | "danger" | "info"> = { within_tolerance: "success", flagged: "danger", approved: "info" };

export function reasonProblem(value: string, min = 3, max = 500): string | null {
  const length = value.trim().length;

  if (length < min) return "errors.reasonShort";

  return length > max ? "errors.reasonLong" : null;
}

// ---------- handover (§2.7) ----------
export interface HandoverValues {
  receivedBy: string;
  amount: string;
  reason: string;
}

export function handoverProblems(values: HandoverValues, counted: string | null): Partial<Record<keyof HandoverValues, string>> {
  const out: Partial<Record<keyof HandoverValues, string>> = {};

  if (!values.receivedBy) out.receivedBy = "errors.receiver";
  if (amountProblem(values.amount, { max: 999_999_999, decimals: 4, required: false })) out.amount = "errors.amount";

  const differs = values.amount.trim() !== "" && counted !== null && Number(counted) !== toNumber(values.amount);

  if (differs && reasonProblem(values.reason)) out.reason = "errors.differenceReason";

  return out;
}

export function handoverBody(source: { cashSessionId?: string; businessDayId?: string }, values: HandoverValues, counted: string | null) {
  const differs = values.amount.trim() !== "" && (counted === null || Number(counted) !== toNumber(values.amount));

  return {
    ...(source.cashSessionId ? { cash_session_id: source.cashSessionId } : { business_day_id: source.businessDayId }),
    received_by: values.receivedBy,
    ...(values.amount.trim() ? { amount: toNumber(values.amount) } : {}),
    ...(differs && values.reason.trim() ? { difference_reason: values.reason.trim() } : {}),
  };
}

// ---------- remote approval (§1.3) ----------
export const REMOTE_PERMISSIONS = ["pos.discount.approve", "pos.comp.approve", "pos.void.approve", "pos.refund.approve", "pos.payment.reverse", "pos.credit.override", "pos.cheque.approve"] as const;

/*
 * "pos.payment.reverse" → "payment_reverse"
 * (a translation key, never shown as is).
 */
export const permissionKey = (code: string) => code.replace(/^pos\./, "").replace(/[.-]/g, "_");

// ---------- risk (addendum §6) ----------
export interface RiskView {
  score: number | null;
  band: "low" | "medium" | "high" | null;
  factors: { key: string; value: number }[];
}

export function riskBand(score: number | null): RiskView["band"] {
  if (score === null || !Number.isFinite(score)) return null;
  if (score >= 70) return "high";

  return score >= 40 ? "medium" : "low";
}

/*
 * The score (0–100) and the numbers it was made
 * of. The formula's shape isn't fixed by the
 * contract, so only numeric entries are kept.
 */
export function riskOf(data: unknown): RiskView {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const raw = Number(box.score ?? box.risk_score);
  const score = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : null;
  const source = (box.components ?? box.factors ?? box.signals ?? box.metrics) as unknown;
  const factors = source && typeof source === "object" && !Array.isArray(source)
    ? Object.entries(source as Record<string, unknown>).flatMap(([key, value]) => {
        const number = Number(typeof value === "object" && value ? ((value as Record<string, unknown>).value ?? (value as Record<string, unknown>).count) : value);

        return Number.isFinite(number) ? [{ key, value: number }] : [];
      })
    : [];

  return { score, band: riskBand(score), factors };
}

/*
 * "void_rate" → "Void rate"
 */
export const prettify = (key: string) => key.replace(/[_.-]+/g, " ").replace(/^\w/, (first) => first.toUpperCase());

// ---------- tips pool (addendum §7) ----------
export interface PoolRow {
  userId: string;
  name: string;
  minutes: number | null;
  share: string;
}

export function poolOf(data: unknown): { total: string; rows: PoolRow[] } {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const rows = listOf<Record<string, unknown>>(data, ["items", "shares", "rows", "staff"]).map((row) => {
    const minutes = Number(row.net_minutes ?? row.minutes ?? (row.hours !== undefined ? Number(row.hours) * 60 : NaN));

    return {
      userId: String(row.user_id ?? row.id ?? ""),
      name: text(row.full_name) ?? text(row.name) ?? "—",
      minutes: Number.isFinite(minutes) ? minutes : null,
      share: String(row.share ?? row.amount ?? row.total ?? "0"),
    };
  });

  return { total: String(box.pool_total ?? box.grand_total ?? box.total ?? "0"), rows };
}

// ---------- invoices (§6.2) ----------
export function lineName(line: Pick<SnapshotLine, "name" | "names">, language: string): string {
  return line.names?.[language] || line.name || Object.values(line.names ?? {}).find(Boolean) || "";
}

export interface ReceiptLine {
  id: string;
  name: string;
  extras: string[];
  quantity: string;
  total: string;
}

/*
 * The invoice's lines as printed: active lines of
 * the snapshot, each with its modifiers and the
 * server's line total.
 */
export function receiptLines(invoice: Pick<Invoice, "snapshot">, language: string): ReceiptLine[] {
  return (invoice.snapshot?.lines ?? [])
    .filter((line) => !line.status || line.status === "active")
    .map((line) => ({
      id: line.id,
      name: lineName(line, language),
      extras: (line.modifiers ?? []).map((modifier) => lineName({ name: modifier.name, names: modifier.names }, language)).filter(Boolean),
      quantity: String(Number(line.quantity)),
      total: line.tax?.line_total ?? String(Number(line.quantity) * Number(line.unit_price ?? 0)),
    }));
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export interface ReceiptText {
  dir: "rtl" | "ltr";
  lang: string;
  title: string;
  restaurant: string;
  number: string;
  date: string;
  stamp?: string | null;
  rows: [string, string][];
  lines: ReceiptLine[];
  payments: [string, string][];
  money: (value: string) => string;
  /*
   * EIN §7: the e-invoice QR (inline SVG built
   * from the QR text) and, while it's a
   * placeholder, the "not a valid tax QR" line.
   */
  qr?: { svg: string; note?: string | null } | null;
}

/*
 * A full, self-contained page for an 80 mm
 * receipt printer (or "save as PDF"). Every text
 * is escaped.
 */
export function receiptHtml(receipt: ReceiptText): string {
  const e = escapeHtml;
  const lines = receipt.lines
    .map((line) => `<tr><td>${e(line.quantity)} × ${e(line.name)}${line.extras.map((extra) => `<div class="x">+ ${e(extra)}</div>`).join("")}</td><td class="n">${e(receipt.money(line.total))}</td></tr>`)
    .join("");
  const rows = receipt.rows.map(([label, value]) => `<tr><td>${e(label)}</td><td class="n">${e(value)}</td></tr>`).join("");
  const payments = receipt.payments.map(([label, value]) => `<tr><td>${e(label)}</td><td class="n">${e(value)}</td></tr>`).join("");

  return `<!doctype html><html lang="${e(receipt.lang)}" dir="${receipt.dir}"><head><meta charset="utf-8"><title>${e(receipt.number)}</title><style>
@page{size:80mm auto;margin:4mm}body{font-family:system-ui,sans-serif;font-size:12px;color:#000;margin:0}h1{font-size:15px;text-align:center;margin:0 0 4px}
.c{text-align:center}.s{border:2px solid #000;font-weight:700;text-align:center;padding:2px;margin:6px 0}table{width:100%;border-collapse:collapse}td{padding:2px 0;vertical-align:top}
.n{text-align:end;white-space:nowrap;font-variant-numeric:tabular-nums}.x{font-size:10px;color:#333}hr{border:0;border-top:1px dashed #000;margin:6px 0}.q{text-align:center;margin-top:6px}.q svg{display:block;margin:0 auto}</style></head><body>
<h1>${e(receipt.restaurant)}</h1><div class="c">${e(receipt.title)}</div><div class="c">${e(receipt.number)}</div><div class="c">${e(receipt.date)}</div>
${receipt.stamp ? `<div class="s">${e(receipt.stamp)}</div>` : ""}<hr><table>${lines}</table><hr><table>${rows}</table>${payments ? `<hr><table>${payments}</table>` : ""}${receipt.qr ? `<hr><div class="q">${receipt.qr.svg}${receipt.qr.note ? `<div class="s">${e(receipt.qr.note)}</div>` : ""}</div>` : ""}</body></html>`;
}

// ---------- my PIN (POS §1.2 PUT /pos/auth/pin) ----------
export interface MyPinValues {
  pin: string;
  again: string;
  password: string;
}

/*
 * The same PIN rules as a manager's (4–8 digits,
 * not repeated, not a run), typed twice, plus the
 * current password. Being unique in the branch
 * is the server's to check.
 */
export function myPinProblems(values: MyPinValues): Partial<Record<keyof MyPinValues, string>> {
  const out: Partial<Record<keyof MyPinValues, string>> = {};
  const problem = pinProblem(values.pin);

  if (problem) out.pin = `errors.pin_${problem}`;
  else if (values.pin !== values.again) out.again = "errors.pinMismatch";

  if (!values.password) out.password = "errors.password";
  else if (values.password.length > 200) out.password = "errors.passwordLong";

  return out;
}

// ---------- PLU codes (W2 §9) ----------
/*
 * 1–12 letters or digits. The server ignores
 * case, so codes are kept in capitals.
 */
export const pluCode = (value: string) => value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 12);

export function pluProblem(code: string): string | null {
  return /^[A-Za-z0-9]{1,12}$/.test(code.trim()) ? null : "errors.plu";
}

// ---------- kitchen acknowledgement (W2 §5) ----------
export const ACK_DEFAULT_SECONDS = 120;

export const ackSecondsProblem = (value: string): string | null => (wholeProblem(value, 10, 3600) ? "errors.ackSeconds" : null);

// ---------- quick notes (W2 §7) ----------
export const QUICK_NOTE_MAX = 200;

export interface QuickNoteValues {
  text: string;
  sortOrder: string;
  isActive: boolean;
}

export function quickNoteProblems(values: QuickNoteValues): Partial<Record<"text" | "sortOrder", string>> {
  const out: Partial<Record<"text" | "sortOrder", string>> = {};
  const length = values.text.trim().length;

  if (!length) out.text = "errors.noteText";
  else if (length > QUICK_NOTE_MAX) out.text = "errors.noteTextLong";

  if (values.sortOrder.trim() && wholeProblem(values.sortOrder, 0, 9999)) out.sortOrder = "errors.sortOrder";

  return out;
}

/*
 * A new note is for one branch, or for every
 * branch (no branch_id). An edit sends only what
 * changed.
 */
export function quickNoteBody(values: QuickNoteValues, before: { text: string; sort_order: number; is_active: boolean } | null, branchId: string | null): Record<string, unknown> {
  const note = values.text.trim();
  const order = values.sortOrder.trim() ? Number(values.sortOrder) : undefined;

  if (!before) return { ...(branchId ? { branch_id: branchId } : {}), text: note, ...(order !== undefined ? { sort_order: order } : {}) };

  const body: Record<string, unknown> = {};

  if (note !== before.text) body.text = note;
  if (order !== undefined && order !== before.sort_order) body.sort_order = order;
  if (values.isActive !== before.is_active) body.is_active = values.isActive;

  return body;
}

// ---------- waste log (W2 §4) ----------
export interface WasteRow {
  key: string;
  name: string;
  quantity: string;
  cost: string;
  reason: string;
  when: string | null;
  orderNo: string | null;
  by: string | null;
}

export interface WasteReason {
  reason: string;
  count: number;
  cost: string;
}

const num = (value: unknown): number => {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
};

const firstName = (names: unknown): string | null => {
  if (!names || typeof names !== "object") return null;

  const found = Object.values(names as Record<string, unknown>).find((value) => typeof value === "string" && value.trim());

  return typeof found === "string" ? found : null;
};

/*
 * GET pos/waste-log → { items, total_cost,
 * by_reason[] }. The row shape isn't spelled out
 * by the contract, so it's read defensively.
 */
export function wasteOf(data: unknown): { items: WasteRow[]; totalCost: string; byReason: WasteReason[] } {
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const items = listOf<Record<string, unknown>>(data).map((row, index) => {
    const orderNo = row.daily_no ?? row.order_no ?? null;

    return {
      key: String(row.id ?? row.line_id ?? index),
      name: text(row.line_name) ?? text(row.item_name) ?? text(row.name) ?? firstName(row.line_names ?? row.item_names ?? row.names) ?? "—",
      quantity: String(row.quantity ?? row.qty ?? "1"),
      cost: String(row.cost ?? row.total_cost ?? row.cost_amount ?? row.waste_cost ?? "0"),
      reason: text(row.reason_code) ?? text(row.void_reason_code) ?? text(row.reason) ?? "other",
      when: text(row.voided_at) ?? text(row.created_at) ?? text(row.at),
      orderNo: orderNo === null || orderNo === undefined ? null : String(orderNo),
      by: text(row.voided_by_name) ?? text(row.user_name) ?? text(row.full_name),
    };
  });
  const byReason = listOf<Record<string, unknown>>(box.by_reason).map((row) => ({
    reason: text(row.reason_code) ?? text(row.reason) ?? "other",
    count: num(row.count ?? row.lines ?? row.lines_count),
    cost: String(row.total_cost ?? row.cost ?? row.amount ?? "0"),
  }));

  return { items, totalCost: String(box.total_cost ?? "0"), byReason };
}

export const VOID_REASONS = ["not_prepared", "customer_changed_mind", "wrong_item", "quality_issue", "other"] as const;

// ---------- tip distribution (W3 §5) ----------
export interface TipSettingsValues {
  method: TipMethod;
  includeServiceCharge: boolean;
  weights: { positionId: string; percent: string }[];
}

/*
 * Summed in hundredths, so 33.33 + 33.33 +
 * 33.34 is exactly 100.
 */
export function weightsTotal(weights: readonly { percent: string }[]): number {
  const hundredths = weights.reduce((sum, row) => {
    const value = toNumber(row.percent || "0");

    return sum + (Number.isFinite(value) ? Math.round(value * 100) : 0);
  }, 0);

  return hundredths / 100;
}

export function tipSettingsProblems(values: TipSettingsValues): { weights?: string; rows: Record<number, string> } {
  const rows: Record<number, string> = {};

  if (values.method !== "by_role_weight") return { rows };

  values.weights.forEach((row, index) => {
    if (!row.positionId) rows[index] = "errors.position";
    else if (amountProblem(row.percent, { max: 100, decimals: 2, positive: true })) rows[index] = "errors.weight";
  });

  const ids = values.weights.map((row) => row.positionId).filter(Boolean);

  if (!values.weights.length) return { weights: "errors.weightsEmpty", rows };
  if (new Set(ids).size !== ids.length) return { weights: "errors.weightsDuplicate", rows };

  return { weights: weightsTotal(values.weights) === 100 ? undefined : "errors.weights100", rows };
}

export function tipSettingsBody(branchId: string, values: TipSettingsValues) {
  return {
    branch_id: branchId,
    method: values.method,
    include_service_charge: values.includeServiceCharge,
    role_weights: values.method === "by_role_weight" ? values.weights.map((row) => ({ position_id: row.positionId, weight_percent: toNumber(row.percent) })) : [],
  };
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/*
 * Both days given, "to" not before "from".
 */
export function rangeProblem(start: string, end: string): string | null {
  if (!DAY.test(start) || !DAY.test(end)) return "errors.range";

  return end < start ? "errors.rangeOrder" : null;
}

export interface DistributionValues {
  start: string;
  end: string;
  payrollMonth: string;
  notes: string;
}

export function distributionProblems(values: DistributionValues): Partial<Record<"range" | "payrollMonth" | "notes", string>> {
  const out: Partial<Record<"range" | "payrollMonth" | "notes", string>> = {};
  const range = rangeProblem(values.start, values.end);

  if (range) out.range = range;
  if (values.payrollMonth && !MONTH.test(values.payrollMonth)) out.payrollMonth = "errors.month";
  if (values.notes.length > 500) out.notes = "errors.noteLong500";

  return out;
}

export function distributionBody(branchId: string, values: DistributionValues) {
  return {
    branch_id: branchId,
    period_start: values.start,
    period_end: values.end,
    ...(values.payrollMonth ? { payroll_month: values.payrollMonth } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
  };
}

export interface ShareRow {
  key: string;
  name: string;
  position: string | null;
  hours: number | null;
  weight: string | null;
  amount: string;
  applied: string | null;
}

/*
 * One line per employee of a preview or a saved
 * distribution, read defensively.
 */
export function sharesOf(data: unknown): ShareRow[] {
  return listOf<Record<string, unknown>>(data, ["shares", "items", "rows"]).map((row, index) => {
    const hours = row.hours_worked ?? row.hours;

    return {
      key: String(row.id ?? row.employee_id ?? row.user_id ?? index),
      name: text(row.employee_name) ?? text(row.full_name) ?? text(row.name) ?? "—",
      position: text(row.position_title) ?? text(row.position_name),
      hours: hours === null || hours === undefined || hours === "" ? null : num(hours),
      weight: row.weight_percent === null || row.weight_percent === undefined ? null : String(row.weight_percent),
      amount: String(row.share_amount ?? row.amount ?? row.share ?? "0"),
      applied: text(row.applied_at),
    };
  });
}

/*
 * warnings[]: plain codes, or { code,
 * employee_name }.
 */
export function warningsOf(data: unknown): { code: string; name: string | null }[] {
  return (Array.isArray(data) ? data : []).flatMap((entry: unknown) => {
    if (typeof entry === "string") return [{ code: entry, name: null }];
    if (!entry || typeof entry !== "object") return [];

    const row = entry as Record<string, unknown>;
    const code = text(row.code);

    return code ? [{ code, name: text(row.employee_name) ?? text(row.full_name) }] : [];
  });
}

export const TIP_STATUS_TONE: Record<TipDistributionStatus, "warning" | "success" | "neutral"> = { draft: "warning", approved: "success", cancelled: "neutral" };

// ---------- operating periods (W3 §7) ----------
export interface PeriodValues {
  allBranches: boolean;
  type: "daily" | "weekly" | "monthly";
  name: string;
  start: string;
  end: string;
}

export function periodProblems(values: PeriodValues): Partial<Record<"range" | "name", string>> {
  const out: Partial<Record<"range" | "name", string>> = {};
  const range = rangeProblem(values.start, values.end);

  if (range) out.range = range;
  if (values.name.length > 120) out.name = "errors.nameLong";

  return out;
}

export function periodBody(branchId: string, values: PeriodValues) {
  return {
    ...(values.allBranches || !branchId ? {} : { branch_id: branchId }),
    period_type: values.type,
    ...(values.name.trim() ? { name: values.name.trim() } : {}),
    start_date: values.start,
    end_date: values.end,
  };
}

/*
 * A suggested end for a start and a type: the
 * same day, six days on, or the month's last day.
 */
export function periodEnd(start: string, type: PeriodValues["type"]): string {
  if (!DAY.test(start)) return "";

  const [y, m, d] = start.split("-").map(Number) as [number, number, number];
  const date = type === "monthly" ? new Date(Date.UTC(y, m, 0)) : new Date(Date.UTC(y, m - 1, d + (type === "weekly" ? 6 : 0)));

  return date.toISOString().slice(0, 10);
}

export const PERIOD_TONE: Record<PeriodStatus, "success" | "neutral" | "warning"> = { open: "success", closed: "neutral", reopened: "warning" };

export const REOPEN_MIN = 20;

/*
 * The closing checklist from /readiness: the
 * period is over, every day is closed and no
 * drawer difference is left.
 */
export function readinessSteps(readiness: PeriodReadiness | undefined): { key: "ended" | "days" | "variances"; done: boolean; count: number }[] {
  const days = Array.isArray(readiness?.unclosed_days) ? readiness.unclosed_days : [];
  const variances = num(readiness?.unresolved_variances);

  return [
    { key: "ended", done: Boolean(readiness?.period_ended), count: 0 },
    { key: "days", done: days.length === 0, count: days.length },
    { key: "variances", done: variances === 0, count: variances },
  ];
}

// ---------- settlements (W3 §8) ----------
export const SETTLEMENT_METHODS = ["card", "wallet", "bank_transfer"] as const;

export interface SettlementValues {
  method: (typeof SETTLEMENT_METHODS)[number];
  start: string;
  end: string;
  settled: string;
  fee: string;
  tolerance: string;
  reference: string;
  notes: string;
}

type SettlementField = "range" | "settled" | "fee" | "tolerance" | "reference" | "notes";

export function settlementProblems(values: SettlementValues): Partial<Record<SettlementField, string>> {
  const out: Partial<Record<SettlementField, string>> = {};
  const range = rangeProblem(values.start, values.end);

  if (range) out.range = range;

  for (const key of ["settled", "fee", "tolerance"] as const) {
    if (amountProblem(values[key], { decimals: 4, required: false, max: 999_999_999 })) out[key] = "errors.amount";
  }

  if (values.reference.length > 100) out.reference = "errors.referenceLong";
  if (values.notes.length > 500) out.notes = "errors.noteLong500";

  return out;
}

/*
 * Empty optional fields stay out of the body.
 */
export function settlementBody(branchId: string, values: SettlementValues): Record<string, unknown> {
  const amount = (value: string) => (value.trim() ? toNumber(value) : undefined);
  const body: Record<string, unknown> = {
    branch_id: branchId,
    payment_method: values.method,
    period_start: values.start,
    period_end: values.end,
    settled_amount: amount(values.settled),
    fee_amount: amount(values.fee),
    tolerance_amount: amount(values.tolerance),
    bank_reference: values.reference.trim() || undefined,
    notes: values.notes.trim() || undefined,
  };

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export interface SettledValues {
  settled: string;
  fee: string;
  reference: string;
  notes: string;
}

export function settledProblems(values: SettledValues): Partial<Record<keyof SettledValues, string>> {
  const out: Partial<Record<keyof SettledValues, string>> = {};

  if (amountProblem(values.settled, { decimals: 4, max: 999_999_999 })) out.settled = "errors.amount";
  if (amountProblem(values.fee, { decimals: 4, required: false, max: 999_999_999 })) out.fee = "errors.amount";
  if (values.reference.length > 100) out.reference = "errors.referenceLong";
  if (values.notes.length > 500) out.notes = "errors.noteLong500";

  return out;
}

export function settledBody(values: SettledValues) {
  return {
    settled_amount: toNumber(values.settled),
    ...(values.fee.trim() ? { fee_amount: toNumber(values.fee) } : {}),
    ...(values.reference.trim() ? { bank_reference: values.reference.trim() } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
  };
}

export const SETTLEMENT_TONE: Record<SettlementStatus, "neutral" | "success" | "warning" | "danger"> = { draft: "neutral", matched: "success", partially_matched: "warning", disputed: "danger" };

// ---------- bank deposits for a handover (W1 §3) ----------
export interface DepositOption {
  id: string;
  receipt: string;
  date: string | null;
  amount: string;
  status: string;
  bank: string | null;
}

/*
 * GET /banking/cash-deposits: voided deposits,
 * or ones waiting to be voided, can't take a
 * handover, so they're left out. Newest first.
 */
export function depositOptions(data: unknown): DepositOption[] {
  return listOf<Record<string, unknown>>(data)
    .flatMap((row) => {
      const id = text(row.id);
      const status = text(row.status) ?? "draft";

      if (!id || status === "voided" || text(row.void_requested_by)) return [];

      const account = (row.bank_account && typeof row.bank_account === "object" ? row.bank_account : {}) as Record<string, unknown>;

      return [{
        id,
        receipt: text(row.receipt_no) ?? "—",
        date: text(row.deposit_date),
        amount: String(row.amount ?? row.total_amount ?? "0"),
        status,
        bank: text(row.bank_account_name) ?? text(row.bank_name) ?? text(account.bank_name),
      }];
    })
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

/*
 * The pool's totals: tips, service charge and
 * the sum shared out (names read defensively).
 */
export function tipTotals(data: unknown): { tips: string; service: string; total: string } {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const tips = String(box.tips_total ?? box.tip_total ?? box.total_tips ?? "0");
  const service = String(box.service_charge_total ?? box.total_service_charge ?? "0");
  const total = box.total_amount ?? box.pool_total ?? box.grand_total ?? box.total;

  return { tips, service, total: total === undefined || total === null ? String(num(tips) + num(service)) : String(total) };
}
