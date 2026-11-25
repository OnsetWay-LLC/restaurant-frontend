import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * END-OF-SERVICE PROVISION — LOGIC
 * ==========================================
 *
 * Contract 2026-11 §H. Each month the EOS due
 * for active employees not covered by social
 * security is booked: only the difference from
 * what was booked before (Dr EOS expense / Cr
 * EOS provision, one entry per branch).
 */
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

export const isMonth = (value: string | null | undefined): value is string => Boolean(value && MONTH.test(value));

export const monthOfDay = (day: string) => day.slice(0, 7);

/*
 * A month picked for the run / the list: this
 * month or an earlier one (a future month is
 * refused: EOS_PERIOD_IN_FUTURE).
 */
export function eosMonthProblem(month: string, today: string): "required" | "future" | null {
  if (!isMonth(month)) return "required";

  return month > monthOfDay(today) ? "future" : null;
}

export interface EosRow {
  employeeId: string;
  period: string;
  required: string | null;
  bookedBefore: string | null;
  posted: string | null;
  entryId: string | null;
}

export interface EosRunResult {
  period: string;
  processed: number;
  skipped: number;
  totalPosted: string | null;
  entryIds: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export function amountOf(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  return text(value);
}

const countOf = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0);

/*
 * GET /hr/eos-provisions?period — an array, or
 * a page ({ items }).
 */
export function normalizeEosRows(raw: unknown): EosRow[] {
  const list = Array.isArray(raw) ? raw : isRecord(raw) && Array.isArray(raw.items) ? raw.items : [];

  return list.filter(isRecord).map((row) => ({
    employeeId: text(row.employee_id) ?? "",
    period: text(row.period) ?? "",
    required: amountOf(row.required_amount),
    bookedBefore: amountOf(row.booked_before),
    posted: amountOf(row.posted_amount),
    entryId: text(row.journal_entry_id),
  }));
}

export function normalizeRunResult(raw: unknown, period: string): EosRunResult {
  const body = isRecord(raw) ? raw : {};

  return {
    period: text(body.period) ?? period,
    processed: countOf(body.employees_processed),
    skipped: countOf(body.employees_skipped),
    totalPosted: amountOf(body.total_posted),
    entryIds: Array.isArray(body.journal_entry_ids) ? body.journal_entry_ids.filter((id): id is string => typeof id === "string" && Boolean(id)) : [],
  };
}

/*
 * Total posted this month (kept as text, 4
 * decimals, no float noise).
 */
export function totalPosted(rows: readonly EosRow[]): string {
  const units = rows.reduce((sum, row) => sum + Math.round(Number(row.posted ?? 0) * 10_000), 0);

  return (units / 10_000).toFixed(4);
}

/*
 * Refusals the screen explains in place:
 * - EOS_PERIOD_IN_FUTURE → pick an earlier month
 * - ACCOUNT_MAPPING_MISSING → map the EOS
 *   expense / provision accounts
 */
export interface EosProblem {
  code: "EOS_PERIOD_IN_FUTURE" | "ACCOUNT_MAPPING_MISSING";
  fixHref: string | null;
}

export function eosProblem(error: unknown): EosProblem | null {
  const code = toApiError(error).code;

  if (code === "EOS_PERIOD_IN_FUTURE") return { code, fixHref: null };

  if (code === "ACCOUNT_MAPPING_MISSING") return { code, fixHref: "/accounting/mappings" };

  return null;
}

/*
 * Employee names by ID (the provision rows
 * carry only the employee's ID, never shown).
 */
export function namesById(employees: readonly { id: string; fullName: string }[]): Map<string, string> {
  return new Map(employees.filter((employee) => employee.id && employee.fullName).map((employee) => [employee.id, employee.fullName]));
}
