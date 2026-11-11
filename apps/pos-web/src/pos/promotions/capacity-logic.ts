import { milliToString, toMilli } from "../money";

/*
 * ==========================================
 * POS — ROOM FOR A MANUAL DISCOUNT (PRM §3)
 * ==========================================
 *
 * GET /promotions/discount-capacity?order_id=
 * gives what's left under the order's total
 * discount cap (manual + free items + VIP +
 * promotions). Shown before the cashier asks
 * for a manual discount; the server still has
 * the last word (PRM_MANUAL_DISCOUNT_BLOCKED /
 * PRM_DISCOUNT_CAP_EXCEEDED).
 */
export type ManualMode = "block_manual_when_promo" | "allow_with_approval" | "allow_free";

export interface DiscountCapacity {
  /* null = no cap */
  remaining: string | null;
  cap: string | null;
  used: string | null;
  mode: ManualMode | null;
  promoActive: boolean;
  /* the server said outright that a manual discount can't go on */
  manualBlocked: boolean;
}

type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});

const amount = (value: unknown): string | null => {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "string" && value.trim() && toMilli(value) !== null) return value.trim();

  return null;
};

const first = (source: Box, keys: readonly string[]): string | null => {
  for (const key of keys) {
    const value = amount(source[key]);

    if (value !== null) return value;
  }

  return null;
};

const MODES: readonly ManualMode[] = ["block_manual_when_promo", "allow_with_approval", "allow_free"];

/*
 * The answer may sit under `capacity` / `data`;
 * field names are read loosely (the contract
 * names the idea, not the fields).
 */
export function readCapacity(raw: unknown): DiscountCapacity {
  const outer = box(raw);
  const source = Object.keys(box(outer.capacity)).length ? box(outer.capacity) : Object.keys(box(outer.data)).length ? box(outer.data) : outer;
  const mode = typeof source.manual_discount_mode === "string" && (MODES as readonly string[]).includes(source.manual_discount_mode) ? (source.manual_discount_mode as ManualMode) : null;
  const promoCount = typeof source.promotions_count === "number" ? source.promotions_count : Array.isArray(source.promotions) ? source.promotions.length : 0;
  const promoActive = source.has_promotion === true || source.promotion_active === true || source.promotions_applied === true || promoCount > 0 || (toMilli(first(source, ["promotion_discount", "promotions_total", "promotion_total"])) ?? 0n) > 0n;

  return {
    remaining: first(source, ["remaining", "remaining_amount", "available", "available_amount", "capacity", "headroom"]),
    cap: first(source, ["cap_amount", "cap", "max_total_discount_amount", "limit_amount"]),
    used: first(source, ["used", "used_amount", "discount_total", "current_total", "applied_total"]),
    mode,
    promoActive,
    manualBlocked: source.manual_allowed === false || source.allowed === false,
  };
}

/*
 * What the discount being typed is worth, in
 * milli: an amount as is; a percent of the
 * base (the line, or the order's subtotal).
 */
export function requestedMilli(kind: "percent" | "amount", value: bigint | null, base: string | null | undefined): bigint | null {
  if (value === null || value <= 0n) return null;
  if (kind === "amount") return value;

  const total = toMilli(base ?? null);

  if (total === null) return null;

  // value is milli-percent (100 % = 100 000)
  return (total * value) / 100_000n;
}

export type CapacityVerdict = "ok" | "blocked" | "over" | "approval";

export function capacityVerdict(capacity: DiscountCapacity | null, requested: bigint | null): CapacityVerdict {
  if (!capacity) return "ok";
  if (capacity.manualBlocked || (capacity.mode === "block_manual_when_promo" && capacity.promoActive)) return "blocked";

  const left = toMilli(capacity.remaining);

  if (left !== null && requested !== null && requested > left) return "over";
  if (left !== null && left <= 0n) return "over";
  if (capacity.mode === "allow_with_approval" && capacity.promoActive) return "approval";

  return "ok";
}

/*
 * The base a percent is taken from: the line
 * (price + options) × quantity, or the order's
 * subtotal.
 */
export function discountBase(order: { totals: { subtotal: string } | null; lines: readonly { id: string; unit_price: string; modifiers_total: string; quantity: string }[] }, lineId?: string): string | null {
  if (!lineId) return order.totals?.subtotal ?? null;

  const line = order.lines.find((row) => row.id === lineId);

  if (!line) return null;

  const unit = (toMilli(line.unit_price) ?? 0n) + (toMilli(line.modifiers_total) ?? 0n);
  const quantity = Number(line.quantity);

  if (!Number.isFinite(quantity) || quantity <= 0) return null;

  return milliToString((unit * BigInt(Math.round(quantity * 1000))) / 1000n);
}
