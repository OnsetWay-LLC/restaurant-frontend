/*
 * ==========================================
 * DOCUMENT NUMBERING (R2 §5) + GLUE (Z1) —
 * PURE LOGIC
 * ==========================================
 */
export const DOC_NUMBERING = {
  view: "doc.numbering.view",
  manage: "doc.numbering.manage",
} as const;

export const GLUE = {
  view: "glue.settings.view",
  manage: "glue.settings.manage",
} as const;

export interface NumberingSetting {
  doc_type: string;
  label_ar?: string | null;
  label_en?: string | null;
  prefix?: string | null;
  digits?: number | null;
  reset_frequency?: "yearly" | "never" | string | null;
  year?: number | null;
  last_number?: number | null;
  used?: boolean;
  next_number?: number | null;
  next_preview?: string | null;
  wired?: boolean;
  legacy_not_yearly?: boolean;
  updated_at?: string | null;
}

export interface NumberingDraft {
  prefix: string;
  digits: string;
  next_number: string;
}

export const DIGITS_MIN = 3;

export const DIGITS_MAX = 10;

export function draftOf(setting: NumberingSetting): NumberingDraft {
  return {
    prefix: setting.prefix ?? "",
    digits: setting.digits === null || setting.digits === undefined ? "" : String(setting.digits),
    next_number: setting.next_number === null || setting.next_number === undefined ? "" : String(setting.next_number),
  };
}

export type NumberingProblem = "prefix" | "digits" | "nextNumber" | "belowUsed" | "tooLarge";

/*
 * Same rules the server checks: prefix 1–6
 * A–Z/0–9 (upper-cased), digits 3..10, next
 * number above the last used and fitting the
 * digits.
 */
export function numberingProblems(draft: NumberingDraft, setting: NumberingSetting): Partial<Record<keyof NumberingDraft, NumberingProblem>> {
  const problems: Partial<Record<keyof NumberingDraft, NumberingProblem>> = {};
  const prefix = draft.prefix.trim().toUpperCase();
  const digits = Number(draft.digits);
  const next = Number(draft.next_number);

  if (!/^[A-Z0-9]{1,6}$/.test(prefix)) problems.prefix = "prefix";
  if (!Number.isInteger(digits) || digits < DIGITS_MIN || digits > DIGITS_MAX) problems.digits = "digits";

  if (!Number.isInteger(next) || next < 1) {
    problems.next_number = "nextNumber";
  } else if (setting.used && typeof setting.last_number === "number" && next <= setting.last_number) {
    problems.next_number = "belowUsed";
  } else if (!problems.digits && String(next).length > digits) {
    problems.next_number = "tooLarge";
  }

  return problems;
}

/*
 * Only what changed is sent (R2 §5). null =
 * nothing changed.
 */
export function numberingChanges(draft: NumberingDraft, setting: NumberingSetting): { prefix?: string; digits?: number; next_number?: number } | null {
  const body: { prefix?: string; digits?: number; next_number?: number } = {};
  const prefix = draft.prefix.trim().toUpperCase();

  if (prefix !== (setting.prefix ?? "")) body.prefix = prefix;
  if (Number(draft.digits) !== setting.digits) body.digits = Number(draft.digits);
  if (Number(draft.next_number) !== setting.next_number) body.next_number = Number(draft.next_number);

  return Object.keys(body).length ? body : null;
}

/*
 * P3 §2: editing a year other than the current
 * one sends `?year=` and changes only that
 * year's counter — prefix and digits are shared
 * by all years (else 422
 * YEAR_SCOPE_NEXT_NUMBER_ONLY). A type that
 * never restarts has one counter, so it is not
 * year scoped. null = the old behaviour.
 */
export function numberingYearScope(setting: NumberingSetting, year: number, currentYear: number): number | null {
  return year !== currentYear && setting.reset_frequency !== "never" ? year : null;
}

export function yearScopedChanges(changes: ReturnType<typeof numberingChanges>): { next_number: number } | null {
  return changes?.next_number === undefined ? null : { next_number: changes.next_number };
}

/*
 * A preview built on the screen — only as a
 * hint; the server's next_preview is shown
 * as the real shape only when `wired`.
 */
export function previewNumber(prefix: string, year: number | null | undefined, digits: number, next: number, yearly: boolean): string {
  const body = String(Math.max(0, Math.trunc(next))).padStart(Math.max(1, Math.trunc(digits)), "0");
  const head = prefix.trim().toUpperCase();

  return yearly && year ? `${head}-${year}-${body}` : `${head}-${body}`;
}

/*
 * ---------- glue settings (Z1 §1) ----------
 */
export interface GlueSettings {
  numbering_central?: boolean;
  posting_rules_enabled?: boolean;
  auto_cost_center_tagging?: boolean;
  branch_cost_center_fallback?: boolean;
  cost_center_sync?: boolean;
  rating_sink_enabled?: boolean;
  drc_unpaid_auto_cancel?: boolean;
  drc_unpaid_timeout_minutes?: number | null;
  // X1 §6
  journal_numbering_central?: boolean;
  pos_table_hold_mode?: TableHoldMode | null;
  pos_table_hold_minutes?: number | null;
  crm_blacklist_mode?: BlacklistMode | null;
  updated_at?: string | null;
}

export const TABLE_HOLD_MODES = ["off", "warn", "confirm", "block"] as const;

export type TableHoldMode = (typeof TABLE_HOLD_MODES)[number];

export const BLACKLIST_MODES = ["off", "warn", "block"] as const;

export type BlacklistMode = (typeof BLACKLIST_MODES)[number];

export const HOLD_MIN = 5;

export const HOLD_MAX = 240;

export function holdMinutesProblem(value: string): boolean {
  const minutes = Number(value);

  return !Number.isInteger(minutes) || minutes < HOLD_MIN || minutes > HOLD_MAX;
}

export const GLUE_SWITCHES = [
  "numbering_central",
  "journal_numbering_central",
  "posting_rules_enabled",
  "auto_cost_center_tagging",
  "branch_cost_center_fallback",
  "cost_center_sync",
  "rating_sink_enabled",
  "drc_unpaid_auto_cancel",
] as const;

export type GlueSwitch = (typeof GLUE_SWITCHES)[number];

export const TIMEOUT_MIN = 5;

export const TIMEOUT_MAX = 1440;

export function timeoutProblem(value: string): boolean {
  const minutes = Number(value);

  return !Number.isInteger(minutes) || minutes < TIMEOUT_MIN || minutes > TIMEOUT_MAX;
}

/*
 * Status counters: -1 = the table doesn't
 * exist yet (module not installed) → hidden.
 */
export function counterValue(value: unknown): number | null {
  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) return null;

  return number;
}

export interface WiredType {
  doc_type: string;
  wired?: boolean;
}

export function wiredCount(types: readonly WiredType[] | null | undefined): { wired: number; total: number } {
  const list = types ?? [];

  return { wired: list.filter((type) => type.wired).length, total: list.length };
}
