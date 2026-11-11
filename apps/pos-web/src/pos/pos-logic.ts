import {
  milliToString,
  remaining,
  toMilli,
} from "./money";

import type {
  FloorTable,
  OrderDetail,
  OrderLine,
  OrderStatus,
  PaymentMethod,
  RefundMethod,
  SnapshotLine,
} from "./pos-types";

/*
 * ==========================================
 * POS — PURE RULES FOR THE SCREENS
 * ==========================================
 */

/*
 * §11.1
 */
export const EDITABLE_STATUSES: readonly OrderStatus[] = ["draft", "confirmed", "in_kitchen", "ready", "served"];

export const ACTIVE_STATUSES: readonly OrderStatus[] = [...EDITABLE_STATUSES, "parked"];

export const SETTLED_STATUSES: readonly OrderStatus[] = ["paid", "closed", "refunded"];

export const isEditable = (status: OrderStatus) => EDITABLE_STATUSES.includes(status);

export const isActiveOrder = (status: OrderStatus) => ACTIVE_STATUSES.includes(status);

export const isRefundable = (status: OrderStatus) => status === "paid" || status === "closed";

/*
 * Cancel: draft / confirmed / parked, and
 * nothing sent to the kitchen yet (§4.5).
 */
export function canCancel(order: OrderDetail): boolean {
  return ["draft", "confirmed", "parked"].includes(order.status) && !activeLines(order).some((line) => line.kitchen_status !== "pending");
}

/*
 * The first payment freezes the bill.
 */
export const isFrozen = (order: OrderDetail) => order.payable_total !== null;

/*
 * Lines to show: active only (removed and
 * voided stay in the data).
 */
export function activeLines(order: OrderDetail): OrderLine[] {
  return order.lines.filter((line) => line.status === "active").sort((a, b) => a.line_no - b.line_no);
}

export const pendingLines = (order: OrderDetail) => activeLines(order).filter((line) => line.kitchen_status === "pending");

/*
 * The bill amount (§13): payable_total once
 * frozen, else totals.grand_total. Never
 * rounded_amount.
 */
export function amountDue(order: OrderDetail): string | null {
  return order.payable_total ?? order.totals?.grand_total ?? null;
}

export function leftToPay(order: OrderDetail, paid: string | null | undefined): bigint | null {
  return remaining(amountDue(order), paid);
}

/*
 * One line's total from the server's totals
 * (line_total); before totals exist, the
 * plain unit × quantity − discount, for show.
 */
export function lineAmount(order: OrderDetail, line: OrderLine): string | null {
  const fromServer = order.totals?.lines.find((row) => row.line_no === line.line_no);

  if (fromServer) {
    return fromServer.line_total;
  }

  const unit = (toMilli(line.unit_price) ?? 0n) + (toMilli(line.modifiers_total) ?? 0n);
  const quantity = toMilli(line.quantity) ?? 0n;
  const gross = (unit * quantity) / 1000n;

  return milliToString(gross - (toMilli(line.discount_amount) ?? 0n));
}

/*
 * Sum of active discounts, for show.
 */
export function discountsTotal(order: OrderDetail): bigint {
  return order.discounts.filter((row) => row.status === "active").reduce((sum, row) => sum + (toMilli(row.amount) ?? 0n), 0n);
}

/*
 * ------------------------------------------
 * Manager approval
 * ------------------------------------------
 *
 * "Approval required" answers → the
 * permission the approver needs (§1.3, §10.3,
 * addendum §4.1). The UI asks for a manager
 * PIN or a remote code and sends the SAME
 * request again with approver_pin.
 */
const APPROVAL_PERMISSIONS: Record<string, string> = {
  DISCOUNT_APPROVAL_REQUIRED: "pos.discount.approve",
  DISCOUNT_ABOVE_APPROVER_LIMIT: "pos.discount.approve",
  COMP_APPROVAL_REQUIRED: "pos.comp.approve",
  VOID_APPROVAL_REQUIRED: "pos.void.approve",
  POS_REFUND_APPROVAL_REQUIRED: "pos.refund.approve",
  POS_REVERSE_APPROVAL_REQUIRED: "pos.payment.reverse",
  CREDIT_LIMIT_EXCEEDED: "pos.credit.override",
  POS_CHEQUE_APPROVAL_REQUIRED: "pos.cheque.approve",
};

export function approvalPermissionFor(code: string | null | undefined): string | null {
  return code ? (APPROVAL_PERMISSIONS[code] ?? null) : null;
}

/*
 * Wrong approver answers: ask again in the
 * same dialog instead of failing.
 */
const APPROVER_RETRY_CODES = new Set(["INVALID_PIN", "APPROVER_NOT_AUTHORIZED", "DISCOUNT_ABOVE_APPROVER_LIMIT", "ACCOUNT_LOCKED"]);

export const isApproverRetry = (code: string | null | undefined) => Boolean(code && APPROVER_RETRY_CODES.has(code));

/*
 * A remote code is exactly 8 digits; a PIN
 * is 4–8 digits.
 */
export const isPinShape = (value: string) => /^\d{4,8}$/.test(value);

/*
 * ------------------------------------------
 * Undo (addendum §1)
 * ------------------------------------------
 */
export const UNDO_WINDOW_MS = 10_000;

export function undoLeft(doneAt: number | null, now: number): number {
  if (doneAt === null) {
    return 0;
  }

  return Math.max(0, UNDO_WINDOW_MS - (now - doneAt));
}

/*
 * ------------------------------------------
 * Payments
 * ------------------------------------------
 */
export const PAYMENT_METHODS: readonly PaymentMethod[] = ["cash", "card", "wallet", "bank_transfer", "cheque", "on_account", "credit"];

export const REFUND_METHODS: readonly RefundMethod[] = ["cash", "card", "wallet", "bank_transfer", "on_account", "credit"];

export const needsReference = (method: PaymentMethod | RefundMethod) => method === "card" || method === "wallet" || method === "bank_transfer";

export const allowsTip = (method: PaymentMethod) => method === "cash" || method === "card" || method === "wallet" || method === "bank_transfer";

export const needsCustomer = (method: PaymentMethod | RefundMethod) => method === "on_account" || method === "credit";

/*
 * ------------------------------------------
 * Reason lists (§11.7)
 * ------------------------------------------
 */
export const VOID_REASONS = ["not_prepared", "customer_changed_mind", "wrong_item", "quality_issue", "other"] as const;

export const COMP_REASONS = ["hospitality", "staff_meal", "quality_issue", "promotion", "other"] as const;

export const CASH_IN_REASONS = ["float_top_up", "custody_return", "other"] as const;

export const CASH_OUT_REASONS = ["supplies_purchase", "safe_drop", "tip_payout", "other"] as const;

/*
 * §7: free text on the server; our list.
 */
export const REFUND_REASONS = ["customer_complaint", "wrong_order", "quality_issue", "overcharge", "other"] as const;

/*
 * Bills and coins in a drawer count (JOD).
 */
export const DENOMINATIONS = ["50", "20", "10", "5", "1", "0.5", "0.25", "0.1", "0.05"] as const;

/*
 * ------------------------------------------
 * Refund lines from the invoice snapshot
 * ------------------------------------------
 */
export interface RefundPick {
  lineId: string;
  quantity: string;
}

export function refundableLines(lines: readonly SnapshotLine[]): SnapshotLine[] {
  return lines.filter((line) => line.status === "active" && (toMilli(line.quantity) ?? 0n) > 0n);
}

/*
 * Picked quantities → the request lines (only
 * those above zero and not above the line).
 */
export function refundRequestLines(lines: readonly SnapshotLine[], picks: Record<string, string>): { line_id: string; quantity: number }[] {
  return lines.flatMap((line) => {
    const picked = toMilli(picks[line.id] ?? "");
    const max = toMilli(line.quantity) ?? 0n;

    if (picked === null || picked <= 0n || picked > max) {
      return [];
    }

    return [{ line_id: line.id, quantity: Number(milliToString(picked)) }];
  });
}

/*
 * ------------------------------------------
 * Split by items
 * ------------------------------------------
 *
 * lineId → part number (0 = stays). Parts
 * with no line are dropped.
 */
export function splitParts(assignment: Record<string, number>, partCount: number, labelFor: (part: number) => string): { label: string; lines: { line_id: string }[] }[] {
  const parts: { label: string; lines: { line_id: string }[] }[] = [];

  for (let part = 1; part <= partCount; part += 1) {
    const lines = Object.entries(assignment)
      .filter(([, value]) => value === part)
      .map(([lineId]) => ({ line_id: lineId }));

    if (lines.length) {
      parts.push({ label: labelFor(part), lines });
    }
  }

  return parts;
}

/*
 * ------------------------------------------
 * Floor
 * ------------------------------------------
 */
export function tableTone(table: FloorTable): "success" | "warning" | "danger" | "neutral" | "info" {
  if (table.merged_into) {
    return "info";
  }

  switch (table.status) {
    case "available":
      return "success";
    case "occupied":
      return "warning";
    case "cleaning":
      return "info";
    default:
      return "neutral";
  }
}

/*
 * Tables that may be merged (§3.2).
 */
export const canMerge = (table: FloorTable) => table.is_active && table.status === "available" && !table.merged_into && !table.order;

/*
 * ------------------------------------------
 * W2 / W6 — lines
 * ------------------------------------------
 */

/*
 * W6 §2: a free gift added by a promotion.
 */
export const isGiftLine = (line: Pick<OrderLine, "price_source">) => line.price_source === "promotion_gift";

/*
 * W2 §6: held back from the kitchen (only a
 * line not sent yet can be held).
 */
export const isHeld = (line: Pick<OrderLine, "held" | "kitchen_status">) => Boolean(line.held) && line.kitchen_status === "pending";

/*
 * Lines the normal "Send" sends: pending and
 * not held.
 */
export const sendableLines = (order: OrderDetail) => activeLines(order).filter((line) => line.kitchen_status === "pending" && !isHeld(line));

export type HoldState = { kind: "manual" } | { kind: "timed"; secondsLeft: number } | { kind: "due" } | { kind: "error"; message: string };

/*
 * What a held line shows: a failed timed fire
 * first (it stays held for a manual fire),
 * then the countdown, "any moment now" once
 * the time has passed (the server fires every
 * 15 s), or "fire by hand".
 */
export function holdState(line: Pick<OrderLine, "fire_at" | "fire_error">, now: number): HoldState {
  if (line.fire_error) {
    return { kind: "error", message: line.fire_error };
  }

  if (!line.fire_at) {
    return { kind: "manual" };
  }

  const at = new Date(line.fire_at).getTime();

  if (Number.isNaN(at)) {
    return { kind: "manual" };
  }

  const secondsLeft = Math.ceil((at - now) / 1000);

  return secondsLeft > 0 ? { kind: "timed", secondsLeft } : { kind: "due" };
}

/*
 * 75 → "1:15", 3725 → "1:02:05".
 */
export function countdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const rest = safe % 60;
  const two = (value: number) => String(value).padStart(2, "0");

  return hours > 0 ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`;
}

/*
 * Hold choice → the request body (§6): no
 * time = fire by hand; minutes 1..720; a clock
 * time today (tomorrow when already past).
 */
export type HoldChoice = { mode: "manual" } | { mode: "minutes"; minutes: number } | { mode: "at"; time: string };

export function holdBody(choice: HoldChoice, now: number): { fire_at: string } | { minutes: number } | Record<string, never> | null {
  if (choice.mode === "manual") {
    return {};
  }

  if (choice.mode === "minutes") {
    return Number.isInteger(choice.minutes) && choice.minutes >= 1 && choice.minutes <= 720 ? { minutes: choice.minutes } : null;
  }

  const match = /^(\d{1,2}):(\d{2})$/.exec(choice.time);

  if (!match) {
    return null;
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours > 23 || minutes > 59) {
    return null;
  }

  const at = new Date(now);

  at.setHours(hours, minutes, 0, 0);

  if (at.getTime() <= now) {
    at.setDate(at.getDate() + 1);
  }

  return { fire_at: at.toISOString() };
}

/*
 * Offline a hold is queued with a fixed time
 * (minutes would count from the replay).
 */
export function holdFireAt(body: { fire_at: string } | { minutes: number } | Record<string, never>, now: number): string | null {
  if ("fire_at" in body) return body.fire_at;
  if ("minutes" in body) return new Date(now + body.minutes * 60_000).toISOString();

  return null;
}

/*
 * Courses on the order and what each has:
 * lines waiting to be sent, held, sent.
 */
export interface CourseSummary {
  course: number;
  pending: number;
  held: number;
  sent: number;
}

export function courseSummary(order: OrderDetail): CourseSummary[] {
  const map = new Map<number, CourseSummary>();

  for (const line of activeLines(order)) {
    const course = line.course ?? 1;
    const row = map.get(course) ?? { course, pending: 0, held: 0, sent: 0 };

    if (line.kitchen_status !== "pending") row.sent += 1;
    else if (isHeld(line)) row.held += 1;
    else row.pending += 1;

    map.set(course, row);
  }

  return [...map.values()].sort((a, b) => a.course - b.course);
}

/*
 * ------------------------------------------
 * W2 §1, §2, §4 — changes after sending
 * ------------------------------------------
 */
export type Disposition = "returned" | "waste";

/*
 * Options of a line: changed directly while
 * not sent; with a reason + manager once sent;
 * never once ready / served (the food is made:
 * void and add again).
 */
export function modifierEditRule(line: Pick<OrderLine, "kitchen_status">): "direct" | "approval" | "locked" {
  if (line.kitchen_status === "pending") return "direct";
  if (line.kitchen_status === "sent") return "approval";

  return "locked";
}

/*
 * Swap: served lines can't be swapped; a
 * ready line can only go to waste.
 */
export function swapRule(line: Pick<OrderLine, "kitchen_status">): "direct" | "approval" | "locked" {
  if (line.kitchen_status === "pending") return "direct";
  if (line.kitchen_status === "sent" || line.kitchen_status === "ready") return "approval";

  return "locked";
}

export function allowedDispositions(line: Pick<OrderLine, "kitchen_status">): Disposition[] {
  return line.kitchen_status === "sent" ? ["returned", "waste"] : ["waste"];
}

/*
 * The default the server would pick: stock
 * back while still cooking, waste once ready.
 * A void's reason "not_prepared" also means
 * stock back (old rule, §4).
 */
export function defaultDisposition(line: Pick<OrderLine, "kitchen_status">, reasonCode?: string): Disposition {
  if (line.kitchen_status !== "sent") return "waste";
  if (reasonCode === undefined) return "returned";

  return reasonCode === "not_prepared" ? "returned" : "waste";
}

/*
 * Add a quick note to what's already written.
 */
export function appendNote(current: string, note: string, max = 300): string {
  const base = current.trim();

  if (!base) return note.slice(0, max);
  if (base.split(/\s*[,،]\s*/).includes(note)) return base;

  return `${base}, ${note}`.slice(0, max);
}

/*
 * A line's chosen options → the selection the
 * item sheet starts from.
 */
export function selectionFromModifiers(modifiers: readonly { group_id: string; option_id: string }[]): Record<string, string[]> {
  const selection: Record<string, string[]> = {};

  for (const modifier of modifiers) {
    selection[modifier.group_id] = [...(selection[modifier.group_id] ?? []), modifier.option_id];
  }

  return selection;
}

/*
 * ------------------------------------------
 * P1 §2–§3 (manual discount, move / merge)
 * ------------------------------------------
 */
export type DiscountProblem = "invalid" | "percentOver" | "amountOver";

/*
 * Checked before sending (the server still
 * decides): a percent above 100, or an amount
 * above what the discounted items are worth
 * (`base`, when known).
 */
export function discountProblem(kind: "percent" | "amount", value: bigint | null, base: string | null): DiscountProblem | null {
  if (value === null || value <= 0n) return "invalid";

  if (kind === "percent") return value > 100_000n ? "percentOver" : null;

  const max = toMilli(base);

  return max !== null && max > 0n && value > max ? "amountOver" : null;
}

/*
 * Only a manual discount or "on the house" on
 * the line stops it moving; promotions and VIP
 * discounts are worked out again on both
 * orders.
 */
export function lineBlocksMove(order: Pick<OrderDetail, "discounts">, lineId: string): boolean {
  return order.discounts.some((row) => row.status === "active" && row.line_id === lineId && (row.source === "manual" || row.source === "comp"));
}
