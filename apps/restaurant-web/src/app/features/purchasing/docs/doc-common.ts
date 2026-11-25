import {
  z,
} from "zod";

import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  DECIMAL,
  toNumber,
} from "../pur-api";

/*
 * ==========================================
 * PURCHASING DOCUMENTS — SHARED (PUR v1.1)
 * ==========================================
 *
 * Statuses and their tones, events (§0.7) and
 * the editable lines shared by requests, RFQs
 * and orders. Quantities and prices go out as
 * JSON numbers with up to 4 decimals (§0.2).
 */
export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export const REQUEST_STATUSES = ["draft", "pending_approval", "approved", "partially_converted", "converted", "cancelled"] as const;
export const RFQ_STATUSES = ["draft", "sent", "quoted", "partially_awarded", "awarded", "cancelled"] as const;
export const ORDER_STATUSES = ["draft", "pending_approval", "approved", "sent", "partially_received", "received", "invoiced", "closed", "cancelled", "superseded"] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type RfqStatus = (typeof RFQ_STATUSES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_TONE: Record<string, Tone> = {
  draft: "neutral",
  pending_approval: "warning",
  approved: "info",
  partially_converted: "primary",
  converted: "success",
  cancelled: "neutral",
  sent: "info",
  quoted: "primary",
  partially_awarded: "primary",
  awarded: "success",
  partially_received: "primary",
  received: "success",
  invoiced: "success",
  closed: "neutral",
  superseded: "neutral",
  posted: "success",
  reversed: "danger",
  blocked: "danger",
  imported: "info",
  matched: "primary",
};

export interface DocEvent {
  id: string;
  event: string;
  from_status?: string | null;
  to_status?: string | null;
  note?: string | null;
  actor_name?: string | null;
  created_at: string;
}

export const KNOWN_EVENTS = [
  "created",
  "updated",
  "submitted",
  "approved",
  "rejected",
  "sent",
  "quote_recorded",
  "supplier_replied",
  "supplier_file_uploaded",
  "awarded",
  "cancelled",
  "closed",
  "superseded",
  "status_changed",
  "posted",
  "reversed",
  "matched",
  "match_overridden",
  "inspected",
  "over_receipt_approved",
  "payment_allocated",
  "payment_voided",
  "created_from_return",
] as const;

export function eventKey(event: string): string {
  return (KNOWN_EVENTS as readonly string[]).includes(event) ? event : "other";
}

export const REASON_MIN = 3;
export const REASON_MAX = 500;

export function reasonValid(reason: string, min = REASON_MIN): boolean {
  const length = reason.trim().length;

  return length >= min && length <= REASON_MAX;
}

/*
 * One editable line: item + unit + quantity
 * (+ price and tax group on an order). Strings
 * while typing.
 */
export const lineSchema = z
  .object({
    key: z.string(),
    item_id: z.string(),
    item_name: z.string(),
    uom_id: z.string(),
    qty: z.string().trim(),
    unit_price: z.string().trim(),
    tax_group_code: z.string(),
    notes: z.string().trim().max(500, "docs.errors.tooLong"),
  })
  .superRefine((line, context) => {
    if (!line.item_id) context.addIssue({ code: "custom", path: ["item_id"], message: "docs.errors.item" });
    if (!line.uom_id) context.addIssue({ code: "custom", path: ["uom_id"], message: "docs.errors.unit" });
    if (!DECIMAL.test(line.qty) || toNumber(line.qty) <= 0) context.addIssue({ code: "custom", path: ["qty"], message: "docs.errors.qty" });
    if (line.unit_price && !DECIMAL.test(line.unit_price)) context.addIssue({ code: "custom", path: ["unit_price"], message: "docs.errors.price" });
  });

export type LineValues = z.infer<typeof lineSchema>;

let lineSeq = 0;

export function emptyLine(): LineValues {
  lineSeq += 1;

  return { key: `line-${lineSeq}`, item_id: "", item_name: "", uom_id: "", qty: "", unit_price: "", tax_group_code: "", notes: "" };
}

export const optionalDay = z.string().refine((value) => !value || isCalendarDay(value), "docs.errors.date");

/*
 * The server refuses the same item and unit
 * twice on an RFQ (DUPLICATE_RFQ_LINE): say so
 * before sending. Returns the repeated rows.
 */
export function duplicateLines(lines: readonly Pick<LineValues, "item_id" | "uom_id">[]): number[] {
  const seen = new Set<string>();
  const out: number[] = [];

  lines.forEach((line, index) => {
    if (!line.item_id || !line.uom_id) return;

    const key = `${line.item_id}|${line.uom_id}`;

    if (seen.has(key)) out.push(index);
    else seen.add(key);
  });

  return out;
}

/*
 * What's left on a line, never below zero.
 */
export function openQty(total: string, done: string | null | undefined): number {
  return Math.max(0, Math.round((Number(total) - Number(done ?? 0)) * 10000) / 10000);
}

export function fmtQty(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "—";

  return String(Number(value));
}

export function linesBody(lines: readonly LineValues[]) {
  return lines.map((line) => ({
    item_id: line.item_id,
    qty: toNumber(line.qty),
    uom_id: line.uom_id,
    ...(line.notes ? { notes: line.notes } : {}),
  }));
}
