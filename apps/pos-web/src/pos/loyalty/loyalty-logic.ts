import { toApiError } from "@onsetway/api-client";

import { milliToNumber, toMilli } from "../money";

/*
 * ==========================================
 * POS — LOYALTY & GIFT CARDS (LOY v1.0 §6)
 * ==========================================
 *
 * Pure rules for paying with points or a gift
 * card at the counter. §6 is "being wired" on
 * the server: the payment fields are the planned
 * ones, so a 404/501 (or a validation answer
 * about the new fields) reads as "not connected
 * yet", never as a failure.
 */
export interface RedemptionPreview {
  allowed: boolean;
  reasons: { code: string; message?: string }[];
  balance: number;
  usable_points: number;
  min_redeem_points: number;
  redeem_multiple: number;
  max_redeem_pct: string | number;
  points_per_unit: number;
  eligible_amount: string;
  max_points: number;
  max_value: string;
  requested_points: number | null;
  applicable_points: number;
  applicable_value: string;
  cross_branch_left: number | null;
}

/*
 * Down to a whole multiple of `multiple`.
 */
export function roundDown(points: number, multiple: number): number {
  const step = Math.max(1, Math.floor(multiple || 1));

  return Math.max(0, Math.floor(points / step) * step);
}

/*
 * What the cashier may type: a whole number, a
 * multiple of redeem_multiple, between the
 * minimum and the preview's maximum.
 */
export function pointsProblem(raw: string, preview: Pick<RedemptionPreview, "min_redeem_points" | "redeem_multiple" | "max_points"> | null): string | null {
  const text = raw.trim();

  if (!text) return "loyalty.errors.required";
  if (!/^\d+$/.test(text)) return "loyalty.errors.whole";

  const points = Number(text);

  if (points <= 0) return "loyalty.errors.whole";
  if (!preview) return null;
  if (points < preview.min_redeem_points) return "loyalty.errors.belowMin";
  if (preview.redeem_multiple > 1 && points % preview.redeem_multiple !== 0) return "loyalty.errors.notMultiple";
  if (points > preview.max_points) return "loyalty.errors.aboveMax";

  return null;
}

/*
 * The money value of some points at the
 * program's rate (points_per_unit = points for
 * one unit of currency), in milli.
 */
export function pointsValue(points: number, pointsPerUnit: number): bigint {
  if (!pointsPerUnit || pointsPerUnit <= 0 || points <= 0) return 0n;

  return (BigInt(Math.floor(points)) * 1000n) / BigInt(Math.floor(pointsPerUnit));
}

/*
 * A gift card pays min(left, balance); the rest
 * is paid another way (remaining_to_pay).
 */
export function giftCardCharge(left: bigint | null, balance: string | number | null | undefined): bigint {
  const available = toMilli(balance ?? null) ?? 0n;
  const due = left ?? 0n;

  if (due <= 0n || available <= 0n) return 0n;

  return due < available ? due : available;
}

export function cleanCardNumber(value: string): string {
  return value.replace(/[\s-]/g, "");
}

export function cardNumberOk(value: string): boolean {
  const digits = cleanCardNumber(value);

  return digits.length >= 12 && digits.length <= 40;
}

export function maskCard(value: string | null | undefined): string {
  const digits = cleanCardNumber(value ?? "");

  if (!digits) return "—";
  if (digits.startsWith("*")) return value ?? "—";

  return `•••• ${digits.slice(-4)}`;
}

export const last4Ok = (value: string) => !value.trim() || /^\d{4}$/.test(value.trim());

export interface Identity {
  pin: string;
  phone_last4: string;
}

export function identityBody(identity: Identity): { pin?: string; phone_last4?: string } {
  const pin = identity.pin.trim();
  const last4 = identity.phone_last4.trim();

  return { ...(pin ? { pin } : {}), ...(last4 ? { phone_last4: last4 } : {}) };
}

export function pointsPaymentBody(input: { terminalId: string; points: number; value: bigint; identity: Identity; shareId?: string }) {
  return {
    terminal_id: input.terminalId,
    method: "loyalty_points" as const,
    amount: milliToNumber(input.value),
    points: input.points,
    ...identityBody(input.identity),
    ...(input.shareId ? { share_id: input.shareId } : {}),
  };
}

export function giftPaymentBody(input: { terminalId: string; code: string; amount: bigint; pin: string; shareId?: string }) {
  return {
    terminal_id: input.terminalId,
    method: "gift_card" as const,
    amount: milliToNumber(input.amount),
    gift_card_code: cleanCardNumber(input.code),
    ...(input.pin.trim() ? { pin: input.pin.trim() } : {}),
    ...(input.shareId ? { share_id: input.shareId } : {}),
  };
}

const NEW_FIELDS = new Set(["method", "points", "gift_card_code", "pin", "phone_last4"]);

/*
 * The server doesn't know the new payment
 * methods yet: 404 / 501, or a validation error
 * that only names the new fields.
 */
export function isNotWired(error: unknown): boolean {
  const api = toApiError(error);

  if (api.status === 404 && (!api.code || api.code === "NOT_FOUND" || api.code === "ROUTE_NOT_FOUND")) return true;
  if (api.status === 501) return true;
  if (api.status !== 400) return false;

  const data = (api.data && typeof api.data === "object" ? api.data : {}) as { errors?: unknown };
  const fields = Array.isArray(data.errors) ? data.errors.map((row) => (row && typeof row === "object" ? String((row as { field?: unknown }).field ?? "") : "")) : [];

  return fields.length > 0 && fields.every((field) => NEW_FIELDS.has(field));
}

/*
 * The customer summary carries `balance` only
 * for roles allowed to see it (§0).
 */
export interface LoyaltyBrief {
  enrolled: boolean;
  tier: { name: string } | null;
  balance: number | null;
  available: number | null;
}

export function toBrief(raw: unknown): LoyaltyBrief | null {
  if (!raw || typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;
  const tier = box.tier && typeof box.tier === "object" ? (box.tier as Record<string, unknown>) : null;
  const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);

  return {
    enrolled: box.enrolled === true,
    tier: tier && typeof tier.name === "string" ? { name: tier.name } : null,
    balance: num(box.balance),
    available: num(box.available),
  };
}

export function toPreview(raw: unknown): RedemptionPreview {
  const box = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() && Number.isFinite(Number(value)) ? Number(value) : fallback);
  const str = (value: unknown) => (typeof value === "string" ? value : typeof value === "number" ? String(value) : "0");
  const reasons = Array.isArray(box.reasons) ? box.reasons.filter((row): row is { code: string; message?: string } => Boolean(row) && typeof row === "object" && typeof (row as { code?: unknown }).code === "string") : [];

  return {
    allowed: box.allowed === true,
    reasons,
    balance: num(box.balance),
    usable_points: num(box.usable_points),
    min_redeem_points: num(box.min_redeem_points),
    redeem_multiple: Math.max(1, num(box.redeem_multiple, 1)),
    max_redeem_pct: str(box.max_redeem_pct),
    points_per_unit: num(box.points_per_unit, 1),
    eligible_amount: str(box.eligible_amount),
    max_points: num(box.max_points),
    max_value: str(box.max_value),
    requested_points: box.requested_points === null || box.requested_points === undefined ? null : num(box.requested_points),
    applicable_points: num(box.applicable_points),
    applicable_value: str(box.applicable_value),
    cross_branch_left: box.cross_branch_left === null || box.cross_branch_left === undefined ? null : num(box.cross_branch_left),
  };
}

export const GIFT_SALE_METHODS = ["cash", "card"] as const;

export type GiftSaleMethod = (typeof GIFT_SALE_METHODS)[number];
