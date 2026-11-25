import {
  toApiError,
} from "@onsetway/api-client";

import {
  apiGet,
  apiSend,
  usePurMutation,
  usePurQuery,
  type Page,
} from "./pur-api";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

/*
 * ==========================================
 * PURCHASING GAPS (PUR Gaps Addendum 1.0 + Z2 §2, §5)
 * ==========================================
 *
 *   GET  /purchasing/supplier-items/expiring?days          pur.supplieritem.alerts
 *   GET  /purchasing/return-suggestions(/:id)              pur.returnsuggestion.view
 *   POST /purchasing/return-suggestions/:id/actions/confirm|dismiss {note?}
 *   GET  /purchasing/item-weights?item_id                  pur.landedcost.view
 *   PUT/DELETE /purchasing/item-weights/:itemId            pur.itemweight.manage
 *   GET  /purchasing/supplier-scores?supplier_id&period_to&limit   pur.score.view
 *   POST /purchasing/supplier-scores/recalculate {from?, to?}      pur.score.recalculate
 *   POST/DELETE /purchasing/supplier-scores/:id/override           pur.score.override
 */
export const PUR_GAPS = {
  scoreView: "pur.score.view",
  scoreRecalculate: "pur.score.recalculate",
  scoreOverride: "pur.score.override",
  suggestionView: "pur.returnsuggestion.view",
  suggestionManage: "pur.returnsuggestion.manage",
  agreementAlerts: "pur.supplieritem.alerts",
  weightManage: "pur.itemweight.manage",
  landedCostView: "pur.landedcost.view",
} as const;

// ---------- types ----------
export interface ExpiringAgreement {
  id: string;
  supplier_id: string;
  supplier_name: string | null;
  item_id: string;
  item_name: string | null;
  uom_id: string;
  agreed_price: string | null;
  valid_to: string;
  days_left: number;
}

export const SUGGESTION_STATUSES = ["draft", "confirmed", "dismissed"] as const;

export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

export const SUGGESTION_TONE: Record<SuggestionStatus, "warning" | "success" | "neutral"> = {
  draft: "warning",
  confirmed: "success",
  dismissed: "neutral",
};

export interface ReturnSuggestionLine {
  receipt_line_id: string;
  item_id: string;
  item_name: string | null;
  uom_id: string;
  uom_code?: string | null;
  qty: string;
  unit_cost: string | null;
  reject_reason_code: string | null;
  reject_reason: string | null;
}

export interface ReturnSuggestion {
  id: string;
  receipt_id: string;
  grn_number: string;
  supplier_id: string;
  supplier_name: string | null;
  branch_id: string;
  status: SuggestionStatus;
  decision_note: string | null;
  decided_at: string | null;
  decided_by: string | null;
  created_at: string;
  total_qty: string;
  lines?: ReturnSuggestionLine[];
}

/*
 * The reply's row shape isn't spelled out:
 * the item, its weight and maybe the name.
 */
export interface ItemWeight {
  item_id: string;
  item_name?: string | null;
  weight_per_base_unit: string;
  uom_code?: string | null;
  updated_at?: string | null;
}

export interface StoredScore {
  id: string;
  supplier_id: string;
  supplier_name: string | null;
  period_from: string;
  period_to: string;
  receipts: number;
  on_time_pct: string | null;
  reject_pct: string | null;
  price_adherence_pct: string | null;
  return_pct: string | null;
  computed_score: string | null;
  grade: "A" | "B" | "C" | "D" | null;
  override_score: string | null;
  override_reason: string | null;
  override_by: string | null;
  override_at: string | null;
  final_score: string | null;
  alerted_at: string | null;
}

// ---------- pure helpers ----------
/*
 * Lists come bare or as {items} — read both.
 */
export function rowsOf<T>(data: T[] | { items?: T[] } | null | undefined): T[] {
  if (Array.isArray(data)) return data;

  return data?.items ?? [];
}

function dataOf(error: unknown, code: string): Record<string, unknown> | null {
  const apiError = toApiError(error);

  return apiError.code === code ? (apiError.data ?? {}) : null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

/*
 * 409 SUPPLIER_ITEM_OVERLAP: the agreement it
 * clashes with (empty date = open).
 */
export function overlapConflict(error: unknown): { from: string | null; to: string | null } | null {
  const data = dataOf(error, "SUPPLIER_ITEM_OVERLAP");

  return data ? { from: text(data.valid_from), to: text(data.valid_to) } : null;
}

/*
 * 422 AGREED_PRICE_EXPIRED on an order line
 * with no price: ask, then resend with
 * confirm_expired_price.
 */
export function expiredPrice(error: unknown): { lineNo: number | null; price: string | null; validTo: string | null } | null {
  const data = dataOf(error, "AGREED_PRICE_EXPIRED");

  if (!data) return null;

  return { lineNo: typeof data.line_no === "number" ? data.line_no : null, price: text(data.agreed_price) ?? (typeof data.agreed_price === "number" ? String(data.agreed_price) : null), validTo: text(data.valid_to) };
}

/*
 * The lines that take the agreed price (no
 * price typed) say the expired one is fine.
 */
export function confirmExpiredPrices<T extends { lines: Record<string, unknown>[] }>(body: T): T {
  return { ...body, lines: body.lines.map((line) => (line.unit_price === undefined ? { ...line, confirm_expired_price: true } : line)) } as T;
}

export const isBelowMinimum = (error: unknown) => toApiError(error).code === "BELOW_MIN_ORDER_QTY";

/*
 * 422 ITEM_WEIGHT_MISSING carries item ids,
 * never shown — only how many.
 */
export function missingWeights(error: unknown): number | null {
  const data = dataOf(error, "ITEM_WEIGHT_MISSING");

  if (!data) return null;

  return Array.isArray(data.item_ids) ? data.item_ids.length : 0;
}

export function rateMissing(error: unknown): { from: string; to: string; date: string } | null {
  const data = dataOf(error, "FX_RATE_MISSING");

  return data ? { from: text(data.from_currency) ?? "—", to: text(data.to_currency) ?? "—", date: text(data.date) ?? "" } : null;
}

/*
 * P2: 422 RECEIPT_DATE_IN_FUTURE — the receipt
 * date and the server's today (a future date
 * needs allow_future_receipt_date).
 */
export function futureReceiptDate(error: unknown): { receiptDate: string; today: string } | null {
  const data = dataOf(error, "RECEIPT_DATE_IN_FUTURE");

  return data ? { receiptDate: text(data.receipt_date) ?? "", today: text(data.today) ?? "" } : null;
}

/*
 * P2: 409 INVOICE_BLOCKED now carries the gap
 * between the paper total and the lines, even
 * when no line failed matching. null = no gap.
 */
export function blockedDeclaredDiff(error: unknown): number | null {
  const data = dataOf(error, "INVOICE_BLOCKED");
  const diff = data ? Number(data.declared_total_diff) : NaN;

  return Number.isFinite(diff) && diff !== 0 ? diff : null;
}

/*
 * Z2 §5: the same payment key with another
 * body is 409 IDEMPOTENCY_KEY_REUSED (was 422);
 * one still running is 409
 * IDEMPOTENCY_IN_PROGRESS (try again in ~2 s
 * with the same key).
 */
export function idempotencyState(error: unknown): "in_progress" | "reused" | null {
  const code = toApiError(error).code;

  if (code === "IDEMPOTENCY_IN_PROGRESS") return "in_progress";
  if (code === "IDEMPOTENCY_KEY_REUSED") return "reused";

  return null;
}

export const IN_PROGRESS_RETRY_MS = 2_000;

const WEIGHT = /^\d{1,10}(\.\d{1,6})?$/;
const RATE = /^\d{1,10}(\.\d{1,8})?$/;

/*
 * kg per base unit: above 0, up to 6 decimals.
 */
export function weightValue(value: string): string | null {
  const clean = value.trim().replace(",", ".");

  return WEIGHT.test(clean) && Number(clean) > 0 ? clean : null;
}

/*
 * An exchange / settlement rate: above 0, up
 * to 8 decimals, sent as a string.
 */
export function rateValue(value: string): string | null {
  const clean = value.trim().replace(",", ".");

  return RATE.test(clean) && Number(clean) > 0 ? clean : null;
}

export const CURRENCY = /^[A-Za-z]{3}$/;

/*
 * A supplier invoice in another currency (BR-PUR-13).
 */
export function isForeign(invoice: { currency_code?: string | null; exchange_rate?: string | null } | null | undefined): boolean {
  return Boolean(invoice?.currency_code && invoice.exchange_rate !== null && invoice.exchange_rate !== undefined && Number(invoice.exchange_rate) !== 1);
}

/*
 * One payment = one currency (MIXED_CURRENCIES):
 * "" for book-currency invoices.
 */
export function currencyKey(invoice: { currency_code?: string | null; exchange_rate?: string | null }): string {
  return isForeign(invoice) ? (invoice.currency_code ?? "").toUpperCase() : "";
}

export function overrideProblem(score: string, reason: string): "score" | "reason" | null {
  const value = score.trim();

  if (!/^\d{1,3}(\.\d{1,2})?$/.test(value) || Number(value) > 100) return "score";

  const length = reason.trim().length;

  if (length < 5 || length > 500) return "reason";

  return null;
}

/*
 * Below 60 sends the "score low" alert.
 */
export const LOW_SCORE = 60;

export function finalTone(score: string | null): "success" | "info" | "warning" | "danger" | "neutral" {
  if (score === null) return "neutral";

  const value = Number(score);

  return value >= 90 ? "success" : value >= 75 ? "info" : value >= LOW_SCORE ? "warning" : "danger";
}

/*
 * Both or neither (else the server takes last
 * month).
 */
export function recalcBody(from: string, to: string): { from?: string; to?: string } | null {
  if (!from && !to) return {};
  if (!from || !to || from > to) return null;

  return { from, to };
}

export function clampDays(value: string | null | undefined, fallback = 30): number {
  const days = Number(value);

  return Number.isInteger(days) && days >= 1 && days <= 365 ? days : fallback;
}

/*
 * §4: posting a receipt with rejected
 * quantities opens one return suggestion.
 * Only a posted (or later reversed) receipt
 * can have one.
 */
export function receiptHasSuggestion(status: string, lines: readonly { qty_rejected?: string | number | null }[]): boolean {
  if (status !== "posted" && status !== "reversed") return false;

  return lines.some((line) => Number(line.qty_rejected ?? 0) > 0);
}

export function daysLeftTone(days: number): "danger" | "warning" | "info" {
  return days <= 7 ? "danger" : days <= 14 ? "warning" : "info";
}

// ---------- hooks ----------
export function useExpiringAgreements(days: number, enabled = true) {
  return usePurQuery(["supplier-items", "expiring", days], async () => rowsOf(await apiGet<ExpiringAgreement[] | { items: ExpiringAgreement[] }>("/purchasing/supplier-items/expiring", { days })), enabled);
}

export function useReturnSuggestions(filters: { status?: string; supplier_id?: string; receipt_id?: string; page: number; limit: number }, enabled = true) {
  return usePurQuery(["return-suggestions", filters], async () => {
    const data = await apiGet<Page<ReturnSuggestion> | ReturnSuggestion[]>("/purchasing/return-suggestions", { ...filters });

    return Array.isArray(data) ? { items: data, total: data.length } : data;
  }, enabled);
}

export function useReturnSuggestion(id: string) {
  return usePurQuery(["return-suggestions", "one", id], () => apiGet<ReturnSuggestion>(`/purchasing/return-suggestions/${id}`), Boolean(id));
}

export function useDecideSuggestion() {
  return usePurMutation(({ id, decision, note }: { id: string; decision: "confirm" | "dismiss"; note: string }) =>
    apiSend<ReturnSuggestion>("post", `/purchasing/return-suggestions/${id}/actions/${decision}`, note.trim() ? { note: note.trim() } : {}),
  );
}

export function useItemWeights(enabled = true) {
  return usePurQuery(["item-weights"], async () => rowsOf(await apiGet<ItemWeight[] | { items: ItemWeight[] }>("/purchasing/item-weights")), enabled);
}

export function useSaveItemWeight() {
  return usePurMutation(({ itemId, weight }: { itemId: string; weight: string }) => apiSend<ItemWeight>("put", `/purchasing/item-weights/${itemId}`, { weight_per_base_unit: weight }));
}

export function useDeleteItemWeight() {
  return usePurMutation((itemId: string) => apiSend<void>("delete", `/purchasing/item-weights/${itemId}`));
}

export function useStoredScores(filters: { supplier_id?: string; period_to?: string; limit?: number }, enabled = true) {
  return usePurQuery(["supplier-scores", filters], async () => rowsOf(await apiGet<StoredScore[] | { items: StoredScore[] }>("/purchasing/supplier-scores", { ...filters })), enabled);
}

export function useRecalculateScores() {
  return usePurMutation((body: { from?: string; to?: string }) => apiSend<unknown>("post", "/purchasing/supplier-scores/recalculate", body));
}

export function useOverrideScore() {
  return usePurMutation(({ id, score, reason }: { id: string; score: string; reason: string }) =>
    apiSend<StoredScore>("post", `/purchasing/supplier-scores/${id}/override`, { score: Number(score.trim()), reason: reason.trim() }),
  );
}

export function useRemoveOverride() {
  return usePurMutation((id: string) => apiSend<StoredScore>("delete", `/purchasing/supplier-scores/${id}/override`));
}

/*
 * One key per intent (a payment to void, a
 * payment to allocate): the same target reuses
 * its key on a retry or a double click.
 */
export function intentKey(keys: Map<string, string>, target: string, make: () => string = () => createIdempotencyKey()): string {
  const known = keys.get(target);

  if (known) return known;

  const key = make();

  keys.set(target, key);

  return key;
}

/*
 * Posting 2026-11 — server codes with a
 * purchasing message (key under the
 * purchasing namespace + its values):
 *   FREE_QTY_NEEDS_RECEIPT_LINE  free qty on a
 *                                service line
 *   RETURN_HAS_REFUND            a cash refund is
 *                                linked: void it
 *                                before reversing
 *   RETURN_NOT_POSTED            refund / reverse a
 *                                return not posted
 *   REFUND_EXCEEDS_CREDIT        more than is left
 *                                (refundable_amount)
 *   REFUND_SUPPLIER_MISMATCH,
 *   DEBIT_NOTE_NOT_OF_RETURN,
 *   REFUND_LINK_INVALID          the link is wrong
 * null = not one of these.
 */
const POSTING_ERRORS: Record<string, string> = {
  FREE_QTY_NEEDS_RECEIPT_LINE: "invoices.errors.freeNeedsReceipt",
  RETURN_HAS_REFUND: "returns.errors.hasRefund",
  RETURN_NOT_POSTED: "returns.errors.notPosted",
  REFUND_EXCEEDS_CREDIT: "returns.errors.exceedsCredit",
  REFUND_SUPPLIER_MISMATCH: "returns.errors.supplierMismatch",
  DEBIT_NOTE_NOT_OF_RETURN: "returns.errors.linkInvalid",
  REFUND_LINK_INVALID: "returns.errors.linkInvalid",
};

export function postingError(error: unknown): { key: string; values: Record<string, string | number> } | null {
  const apiError = toApiError(error);
  const key = apiError.code ? POSTING_ERRORS[apiError.code] : undefined;

  if (!key) return null;

  if (apiError.code === "REFUND_EXCEEDS_CREDIT") {
    const raw = apiError.data?.refundable_amount;
    const left = typeof raw === "string" || typeof raw === "number" ? Number(raw) : Number.NaN;

    return { key: Number.isFinite(left) ? key : "returns.errors.exceedsCreditNoAmount", values: Number.isFinite(left) ? { amount: left } : {} };
  }

  return { key, values: {} };
}
