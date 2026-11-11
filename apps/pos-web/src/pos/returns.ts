import {
  asList,
} from "../qr/qr-api";

import {
  milliToString,
  toMilli,
} from "./money";

/*
 * ==========================================
 * RETURNS (N4 RET)
 * ==========================================
 *
 * GET pos/orders/:id/returnable says what can
 * still go back; POST pos/orders/:id/returns
 * pays it out and puts the stock back (or
 * books it as waste) line by line.
 */
export type RefundTo = "original" | "cash" | "card" | "wallet" | "store_credit" | "bank_transfer" | "on_account" | "loyalty_points" | "gift_card";

export const REFUND_TO: readonly RefundTo[] = ["original", "cash", "card", "wallet", "store_credit", "bank_transfer", "on_account", "loyalty_points", "gift_card"];

export type ReturnDisposition = "restock" | "waste" | "none";

export const DISPOSITIONS: readonly ReturnDisposition[] = ["restock", "waste", "none"];

export interface ReturnableLine {
  line_id: string;
  name: string;
  sold_quantity: string;
  returned_quantity: string;
  returnable_quantity: string;
  line_total: string;
}

export interface ReturnablePayment {
  id: string;
  method: string;
  amount: string;
  restored_amount: string;
}

export interface ReturnSettings {
  auto_restock: boolean;
  default_disposition: ReturnDisposition;
  waste_reason_codes: string[];
  none_reason_codes: string[];
  block_cash_over_drawer: boolean;
}

export interface Returnable {
  refundable: boolean;
  grand_total: string;
  refunded_total: string;
  remaining: string;
  lines: ReturnableLine[];
  payments: ReturnablePayment[];
  settings: ReturnSettings;
}

const text = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : fallback);

const codes = (value: unknown): string[] => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []);

export function readDisposition(value: unknown): ReturnDisposition {
  return value === "waste" || value === "none" ? value : "restock";
}

export function returnableFrom(data: unknown): Returnable {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const settings = (box.settings && typeof box.settings === "object" ? box.settings : {}) as Record<string, unknown>;

  return {
    refundable: box.refundable !== false,
    grand_total: text(box.grand_total, "0"),
    refunded_total: text(box.refunded_total, "0"),
    remaining: text(box.remaining, "0"),
    lines: asList<Record<string, unknown>>(box.lines ?? []).map((raw) => ({
      line_id: text(raw.line_id),
      name: text(raw.name),
      sold_quantity: text(raw.sold_quantity, "0"),
      returned_quantity: text(raw.returned_quantity, "0"),
      returnable_quantity: text(raw.returnable_quantity, "0"),
      line_total: text(raw.line_total, "0"),
    })),
    payments: asList<Record<string, unknown>>(box.payments ?? []).map((raw) => ({
      id: text(raw.id),
      method: text(raw.method),
      amount: text(raw.amount, "0"),
      restored_amount: text(raw.restored_amount, "0"),
    })),
    settings: {
      auto_restock: settings.auto_restock !== false,
      default_disposition: readDisposition(settings.default_disposition),
      waste_reason_codes: codes(settings.waste_reason_codes),
      none_reason_codes: codes(settings.none_reason_codes),
      block_cash_over_drawer: settings.block_cash_over_drawer === true,
    },
  };
}

/*
 * Lines still open for return (above zero).
 */
export const openLines = (lines: readonly ReturnableLine[]) => lines.filter((line) => (toMilli(line.returnable_quantity) ?? 0n) > 0n);

/*
 * "original" = the method of the biggest
 * payment on the order (the server's rule),
 * shown so the cashier knows where it goes.
 */
export function originalMethod(payments: readonly ReturnablePayment[]): string | null {
  let best: ReturnablePayment | null = null;

  for (const row of payments) {
    if (!best || (toMilli(row.amount) ?? 0n) > (toMilli(best.amount) ?? 0n)) best = row;
  }

  return best?.method ?? null;
}

/*
 * The method the money really goes back by.
 */
export const effectiveMethod = (refundTo: RefundTo, payments: readonly ReturnablePayment[]) => (refundTo === "original" ? originalMethod(payments) : refundTo);

/*
 * Card, wallet and bank transfer need a
 * reference (also when "original" lands on
 * one of them).
 */
export function needsReturnReference(refundTo: RefundTo, payments: readonly ReturnablePayment[]): boolean {
  const method = effectiveMethod(refundTo, payments);

  return method === "card" || method === "wallet" || method === "bank_transfer";
}

export const needsReturnCustomer = (refundTo: RefundTo) => refundTo === "store_credit" || refundTo === "on_account";

/*
 * Picked quantities → request lines. A line
 * with no explicit choice leaves disposition
 * out (the server picks: request default,
 * then the reason, then the branch).
 */
export function returnLines(
  lines: readonly ReturnableLine[],
  picks: Record<string, string>,
  dispositions: Record<string, ReturnDisposition | "">,
): { line_id: string; quantity: number; disposition?: ReturnDisposition }[] {
  return lines.flatMap((line) => {
    const picked = toMilli(picks[line.line_id] ?? "");
    const max = toMilli(line.returnable_quantity) ?? 0n;

    if (picked === null || picked <= 0n || picked > max) return [];

    const disposition = dispositions[line.line_id];

    return [{ line_id: line.line_id, quantity: Number(picked) / 1000, ...(disposition ? { disposition } : {}) }];
  });
}

/*
 * Lines whose typed quantity is too big (or
 * not a number) — shown in red.
 */
export function badPicks(lines: readonly ReturnableLine[], picks: Record<string, string>): Set<string> {
  const bad = new Set<string>();

  for (const line of lines) {
    const raw = (picks[line.line_id] ?? "").trim();

    if (!raw) continue;

    const picked = toMilli(raw);
    const max = toMilli(line.returnable_quantity) ?? 0n;

    if (picked === null || picked < 0n || picked > max) bad.add(line.line_id);
  }

  return bad;
}

/*
 * ------------------------------------------
 * What the return did (return_effects)
 * ------------------------------------------
 */
export type StockStatus = "processing" | "done" | "partial" | "none" | "failed";

export interface ReturnEffects {
  stockStatus: StockStatus;
  restockedCost: string;
  wasteCost: string;
  drawerCashOut: string;
  drawerExpectedAfter: string | null;
  drawerShortfall: boolean;
  lines: { name: string; quantity: string; disposition: ReturnDisposition }[];
}

const STOCK_STATUSES: readonly StockStatus[] = ["processing", "done", "partial", "none", "failed"];

export function effectsFrom(raw: unknown): ReturnEffects | null {
  if (!raw || typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;
  const effects = (box.effects && typeof box.effects === "object" ? box.effects : {}) as Record<string, unknown>;
  const status = text(effects.stock_status) as StockStatus;

  return {
    stockStatus: STOCK_STATUSES.includes(status) ? status : "none",
    restockedCost: text(effects.restocked_cost, "0"),
    wasteCost: text(effects.waste_cost, "0"),
    drawerCashOut: text(effects.drawer_cash_out, "0"),
    drawerExpectedAfter: effects.drawer_expected_after === null || effects.drawer_expected_after === undefined ? null : text(effects.drawer_expected_after),
    drawerShortfall: effects.drawer_shortfall === true,
    lines: asList<Record<string, unknown>>(box.lines ?? []).map((line) => ({
      name: text(line.item_name),
      quantity: text(line.quantity, "0"),
      disposition: readDisposition(line.disposition),
    })),
  };
}

/*
 * ------------------------------------------
 * P1 §5–§6
 * ------------------------------------------
 */

/*
 * A cash refund needs a cash (or cheque)
 * payment on the order. Unknown (no payments
 * listed yet) counts as allowed — the server
 * still decides.
 */
export function cashRefundAllowed(payments: readonly ReturnablePayment[]): boolean {
  if (payments.length === 0) return true;

  return payments.some((row) => row.method === "cash" || row.method === "cheque");
}

/*
 * Paid by more than one method: "same as
 * paid" sends each part back to its own
 * method.
 */
export const paidByMany = (payments: readonly ReturnablePayment[]) => new Set(payments.map((row) => row.method)).size > 1;

export interface SplitRefund {
  refundNo: string;
  method: string;
  amount: string;
}

export interface ReturnResult {
  splits: SplitRefund[];
  restoredPoints: string | null;
}

/*
 * What "same as paid" did: one refund per
 * method (split_refunds) and the points put
 * back (tender_restore). An older answer
 * without split_refunds gives nothing here.
 */
export function returnResultFrom(raw: unknown): ReturnResult {
  const box = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const restore = (box.tender_restore && typeof box.tender_restore === "object" ? box.tender_restore : null) as Record<string, unknown> | null;
  const points = restore ? restore.restored_points : null;

  return {
    splits: asList<Record<string, unknown>>(box.split_refunds ?? []).map((row) => ({
      refundNo: text(row.refund_no),
      method: text(row.method),
      amount: text(row.amount, "0"),
    })),
    restoredPoints: points === null || points === undefined || text(points) === "" ? null : text(points),
  };
}

/*
 * The main answer is the first refund only;
 * with several parts the total is their sum.
 */
export function returnTotal(amount: string, result: ReturnResult): string {
  if (result.splits.length < 2) return amount;

  return milliToString(result.splits.reduce((sum, row) => sum + (toMilli(row.amount) ?? 0n), 0n));
}
