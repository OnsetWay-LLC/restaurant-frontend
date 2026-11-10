import {
  milliToString,
  toMilli,
} from "../money";

/*
 * ==========================================
 * POS PROMOTIONS — pure rules (PRM §3, §4)
 * ==========================================
 *
 * The evaluate / apply / applications replies
 * aren't spelled out field by field, so they're
 * read defensively here. Names only — a
 * promotion's code is never shown; coupon codes
 * are (the customer typed them).
 */
export const MAX_COUPONS = 10;

type Box = Record<string, unknown>;

const asBox = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});
const asArray = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "");

export interface AppliedPromotion {
  key: string;
  name: string;
  amount: string;
  freeValue: string;
  coupon: string | null;
  status: string;
}

export interface CouponCheck {
  code: string;
  valid: boolean;
  reasonCode: string | null;
  messageAr: string | null;
  message: string | null;
}

export interface PromoSummary {
  rulesetVersion: string | null;
  promotions: AppliedPromotion[];
  savings: string;
  coupons: CouponCheck[];
  hints: string[];
  pointsMultiplier: string | null;
  bonusPoints: string | null;
}

export const EMPTY_SUMMARY: PromoSummary = { rulesetVersion: null, promotions: [], savings: "0", coupons: [], hints: [], pointsMultiplier: null, bonusPoints: null };

export function normalizeCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "");
}

/*
 * A code the customer typed or scanned: 3–60
 * letters, digits, _ or -.
 */
export function codeProblem(input: string): "short" | "format" | null {
  const code = normalizeCode(input);

  if (code.length < 3) return "short";

  return /^[A-Z0-9_-]{3,60}$/.test(code) ? null : "format";
}

export function addCoupon(list: readonly string[], input: string): string[] {
  const code = normalizeCode(input);

  if (!code || list.includes(code)) return [...list];

  return [...list, code].slice(0, MAX_COUPONS);
}

export const removeCoupon = (list: readonly string[], code: string): string[] => list.filter((other) => other !== normalizeCode(code));

function nameOf(row: Box, language: string): string {
  const ar = text(row.name_ar ?? row.promotion_name_ar);
  const en = text(row.name_en ?? row.promotion_name_en);
  const plain = text(row.promotion_name ?? row.name ?? row.label);

  return (language.startsWith("ar") ? ar || plain || en : en || plain || ar) || "";
}

function amountOf(row: Box): string {
  return text(row.discount_amount ?? row.amount ?? row.total_discount ?? row.discount ?? row.capped_amount ?? "0") || "0";
}

/*
 * One applied promotion per row; rows for the
 * same promotion (per line) are added up.
 */
function promotionsFrom(rows: unknown[], language: string): AppliedPromotion[] {
  const byKey = new Map<string, AppliedPromotion>();

  for (const raw of rows) {
    const row = asBox(raw);
    const status = text(row.status);

    if (status === "reversed" || status === "reversal" || row.applied === false) continue;

    const key = text(row.promotion_id ?? row.promotion_code ?? row.id) || `row-${byKey.size}`;
    const current = byKey.get(key);
    const amount = toMilli(amountOf(row)) ?? 0n;
    const free = toMilli(text(row.free_item_value) || "0") ?? 0n;
    const coupon = text(row.coupon_code) || null;

    if (current) {
      current.amount = milliToString((toMilli(current.amount) ?? 0n) + amount);
      current.freeValue = milliToString((toMilli(current.freeValue) ?? 0n) + free);
      current.coupon = current.coupon ?? coupon;
    } else {
      byKey.set(key, { key, name: nameOf(row, language), amount: milliToString(amount), freeValue: milliToString(free), coupon, status: status || "pending" });
    }
  }

  return [...byKey.values()];
}

function couponsFrom(raw: unknown): CouponCheck[] {
  const list = Array.isArray(raw) ? raw : Object.entries(asBox(raw)).map(([code, value]) => ({ code, ...asBox(value) }));

  return list.map(asBox).map((row) => {
    const valid = row.valid !== false && row.is_valid !== false && row.ok !== false && !row.reason_code && !row.error_code;

    return {
      code: normalizeCode(text(row.code ?? row.coupon_code)),
      valid,
      reasonCode: valid ? null : text(row.reason_code ?? row.error_code ?? row.reason) || null,
      messageAr: text(row.message_ar) || null,
      message: text(row.message ?? row.message_en) || null,
    };
  });
}

function hintsFrom(raw: unknown, language: string): string[] {
  return asArray(raw)
    .map(asBox)
    .map((row) => (language.startsWith("ar") ? text(row.message_ar) || text(row.message) : text(row.message_en) || text(row.message) || text(row.message_ar)))
    .filter(Boolean);
}

/*
 * apply / evaluate → { ruleset_version, result }
 * and GET applications → a list (or { items }).
 */
export function readPromoResult(raw: unknown, language: string): PromoSummary {
  const box = asBox(raw);
  const result = asBox(box.result ?? box);
  const rows = Array.isArray(raw)
    ? raw
    : asArray(result.applications ?? result.applied ?? result.promotions ?? result.applied_promotions ?? box.applications ?? box.items ?? result.items);
  const promotions = promotionsFrom(rows, language);
  const listed = promotions.reduce((sum, row) => sum + (toMilli(row.amount) ?? 0n), 0n);
  const total = toMilli(text(result.total_discount ?? result.discount_total ?? result.promotion_discount_total ?? ""));
  const points = asBox(result.points);

  return {
    rulesetVersion: text(box.ruleset_version ?? result.ruleset_version) || null,
    promotions,
    savings: milliToString(total !== null ? total : listed),
    coupons: couponsFrom(result.coupons),
    hints: hintsFrom(result.hints, language),
    pointsMultiplier: text(points.multiplier ?? points.promo_multiplier) || null,
    bonusPoints: text(points.bonus_points ?? points.promo_bonus_points) || null,
  };
}

export const hasSavings = (summary: PromoSummary) => (toMilli(summary.savings) ?? 0n) > 0n || summary.promotions.some((row) => (toMilli(row.freeValue) ?? 0n) > 0n);

/*
 * Why a coupon was refused, readable: the
 * server's Arabic text for Arabic readers (§0
 * "show it to the cashier as is"), else our
 * text for the code, else whatever text came.
 */
export function refusalText(check: Pick<CouponCheck, "reasonCode" | "messageAr" | "message">, language: string, translate: (code: string) => string | null, fallback: string): string {
  if (language.startsWith("ar") && check.messageAr) return check.messageAr;

  const known = check.reasonCode ? translate(check.reasonCode) : null;

  return known ?? check.messageAr ?? check.message ?? fallback;
}

/*
 * A server error code (not the coupon's own
 * code, which a good answer may echo).
 */
export const isErrorCode = (value: string) => /^(COUPON|PRM)_[A-Z_]+$/.test(value) || value === "VALIDATION_FAILED";

/*
 * A refused validate (200 with valid:false, or
 * a 4xx { code, message, message_ar }).
 */
export function readValidate(data: unknown, code: string): CouponCheck {
  const box = asBox(data);
  const inner = asBox(box.error);
  const errorCode = [box.code, inner.code].map(text).find(isErrorCode) ?? "";
  const valid = box.valid !== false && box.is_valid !== false && box.ok !== false && !box.reason_code && !errorCode;

  return {
    code: normalizeCode(code),
    valid,
    reasonCode: valid ? null : text(box.reason_code) || errorCode || null,
    messageAr: text(box.message_ar ?? inner.message_ar) || null,
    message: text(box.message ?? inner.message) || null,
  };
}

/*
 * What changes the promotions: lines (item,
 * quantity), customer and order type. Same
 * signature = no new apply.
 */
export function orderSignature(order: { id: string; customer_id: string | null; order_type: string; lines: readonly { id: string; item_id: string; quantity: string; status: string }[] } | null): string {
  if (!order) return "";

  const lines = order.lines
    .filter((line) => line.status === "active")
    .map((line) => `${line.item_id}:${line.quantity}`)
    .sort()
    .join(",");

  return `${order.id}|${order.customer_id ?? ""}|${order.order_type}|${lines}`;
}

/*
 * Server promotions can only be worked out for
 * a server order, online, with lines.
 */
export function promoMode(input: { orderId: string | null; offline: boolean; local: boolean; hasLines: boolean; editable: boolean }): "none" | "offline" | "local" | "readonly" | "live" {
  if (!input.orderId || !input.hasLines) return "none";
  if (input.local) return "local";
  if (input.offline) return "offline";

  return input.editable ? "live" : "readonly";
}
