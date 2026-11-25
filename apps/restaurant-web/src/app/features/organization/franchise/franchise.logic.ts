import type {
  FrnRate,
  FrnRunStatus,
} from "./franchise.types";

/*
 * ==========================================
 * FRANCHISE FEES — rules the screen checks
 * ==========================================
 *
 * The server stays the judge; these only
 * stop the obvious mistakes before sending.
 */

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isMonth = (value: string) => MONTH.test(value);

export const monthOf = (day: string) => day.slice(0, 7);

export function previousMonth(month: string): string {
  const [year, number] = month.split("-").map(Number);

  return number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, "0")}`;
}

export function nextMonthStart(day: string): string {
  const [year, number] = monthOf(day).split("-").map(Number);

  return number === 12 ? `${year + 1}-01-01` : `${year}-${String(number + 1).padStart(2, "0")}-01`;
}

/*
 * The month being charged: last month by
 * default (the current one isn't over yet).
 */
export const defaultRunMonth = (today: string) => previousMonth(monthOf(today));

/*
 * Calculate: a month, not in the future
 * (FRN_FUTURE_PERIOD).
 */
export function runMonthProblem(month: string, today: string): string | null {
  if (!isMonth(month)) return "franchise.errors.month";

  return month > monthOf(today) ? "franchise.errors.futureMonth" : null;
}

/*
 * 0–100 with at most 4 decimals.
 */
export function ratePercentProblem(text: string): string | null {
  const value = text.trim();

  if (!value) return "franchise.errors.rateRequired";
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(value)) return "franchise.errors.rateFormat";

  const number = Number(value);

  return number < 0 || number > 100 ? "franchise.errors.rateRange" : null;
}

/*
 * A new rate may not start before the first
 * day of the current month (FRN_RATE_BACKDATED)
 * nor on a date that already has one
 * (FRN_RATE_DATE_EXISTS).
 */
export function rateDateProblem(day: string, today: string, rates: readonly FrnRate[] = []): string | null {
  if (!DAY.test(day)) return "franchise.errors.dateRequired";
  if (day < `${monthOf(today)}-01`) return "franchise.errors.backdated";

  return rates.some((rate) => rate.effective_from.slice(0, 10) === day) ? "franchise.errors.dateExists" : null;
}

/*
 * The rate in force on a day: the latest one
 * that started on or before it.
 */
export function rateOn(rates: readonly FrnRate[], day: string): FrnRate | null {
  return [...rates]
    .filter((rate) => rate.effective_from.slice(0, 10) <= day)
    .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0] ?? null;
}

/*
 * Rates newest first (the server sends them
 * so; sorted again to be safe).
 */
export const newestFirst = (rates: readonly FrnRate[]) => [...rates].sort((a, b) => b.effective_from.localeCompare(a.effective_from));

export type RunAction = "post" | "delete" | "reverse";

export function runActions(status: FrnRunStatus): RunAction[] {
  if (status === "draft") return ["post", "delete"];
  if (status === "posted") return ["reverse"];

  return [];
}

export const STATUS_TONE: Record<FrnRunStatus, "warning" | "success" | "neutral"> = {
  draft: "warning",
  posted: "success",
  reversed: "neutral",
};

export function percentText(value: string | number | null | undefined): string {
  const number = Number(value ?? 0);

  return Number.isFinite(number) ? `${Number(number.toFixed(4))}%` : "—";
}
