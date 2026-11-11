import {
  fromUnits,
  toUnits,
} from "../../lib/money";

import {
  amountInRange,
} from "../../lib/amount-range";

/*
 * ==========================================
 * N7_ACC — SHARED PURE HELPERS
 * ==========================================
 *
 * Fixed assets, posting rules and cost
 * centers: reading replies, amounts (4
 * decimals, like the server), days, months
 * and the permission codes (N7 §1).
 */
export const N7 = {
  assetView: "acc.fixed_asset.view",
  assetCreate: "acc.fixed_asset.create",
  assetUpdate: "acc.fixed_asset.update",
  assetApprove: "acc.fixed_asset.approve",
  assetDepreciate: "acc.fixed_asset.depreciate",
  assetConfigure: "acc.fixed_asset.configure",
  rulesView: "acc.posting-rules.view",
  rulesConfigure: "acc.posting-rules.configure",
  centerView: "acc.cost_center.view",
  centerManage: "acc.cost_center.manage",
  centerTag: "acc.cost_center.tag",
  centerReport: "acc.cost_center.report",
} as const;

export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";
export type Problems<K extends string> = Partial<Record<K, string>>;

export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (!data || typeof data !== "object") return [];

  const box = data as Record<string, unknown>;
  const inner = ["items", "data", "rows", "results"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export function pageOf<T>(data: unknown, page = 1, limit = 50): { items: T[]; total: number; page: number; limit: number } {
  const items = listOf<T>(data);
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

  return { items, total: num(box.total, items.length), page: num(box.page, page), limit: num(box.limit, limit) };
}

export const pageCount = (total: number, limit: number) => Math.max(1, Math.ceil(total / Math.max(1, limit)));

// ---------- amounts ----------
export const units = toUnits;
export { fromUnits };

/*
 * Required, more than zero.
 */
export function positiveProblem(value: string): string | null {
  if (!value.trim()) return "n7.errors.required";

  const parsed = toUnits(value);

  if (parsed === null || parsed <= 0n) return "n7.errors.amount";

  return amountInRange(value) ? null : "n7.errors.amountTooBig";
}

/*
 * Optional, zero or more.
 */
export function optionalAmountProblem(value: string): string | null {
  if (!value.trim()) return null;

  const parsed = toUnits(value);

  if (parsed === null || parsed < 0n) return "n7.errors.amount";

  return amountInRange(value) ? null : "n7.errors.amountTooBig";
}

export const normalAmount = (value: string) => fromUnits(toUnits(value) ?? 0n);

export function reasonProblem(reason: string, min = 3, max = 500): string | null {
  const length = reason.trim().length;

  if (length < min) return "n7.errors.reasonShort";

  return length > max ? "n7.errors.reasonLong" : null;
}

// ---------- days and months ----------
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export const isDay = (value: string | null | undefined): value is string => Boolean(value && DAY.test(value));
export const isMonth = (value: string | null | undefined): value is string => Boolean(value && MONTH.test(value));

/*
 * "2026-11-10" → "2026-11".
 */
export const monthOf = (day: string) => day.slice(0, 7);

/*
 * The month before ("2026-01" → "2025-12").
 */
export function previousMonth(month: string): string {
  const [year, value] = month.split("-").map(Number);

  if (!year || !value) return month;

  return value === 1 ? `${year - 1}-12` : `${year}-${String(value - 1).padStart(2, "0")}`;
}

export function addMonths(month: string, count: number): string {
  const [year, value] = month.split("-").map(Number);

  if (!year || !value) return month;

  const index = year * 12 + (value - 1) + count;

  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/*
 * Only text the user typed; empty → left out.
 */
export const textOrUndefined = (value: string) => (value.trim() ? value.trim() : undefined);

/*
 * A humane fallback for a server key we don't
 * translate yet ("order_type" → "Order type").
 */
export function humanize(key: string | null | undefined): string {
  if (!key) return "—";

  const words = key.replace(/[._-]+/g, " ").trim();

  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function sumAmounts(values: readonly (string | null | undefined)[]): string {
  return fromUnits(values.reduce<bigint>((total, value) => total + (toUnits(value) ?? 0n), 0n));
}
