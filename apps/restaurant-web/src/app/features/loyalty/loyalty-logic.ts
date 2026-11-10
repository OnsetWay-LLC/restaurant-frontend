/*
 * ==========================================
 * LOYALTY & GIFT CARDS — PURE LOGIC (LOY v1.0)
 * ==========================================
 *
 * Validation, request bodies and small helpers
 * shared by the loyalty screens. No React here:
 * everything is covered by loyalty.logic.test.ts.
 */

// ---------- primitives ----------
const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/*
 * Request amounts: a string, up to 12 digits and
 * 3 decimals (§0).
 */
export const AMOUNT_RE = /^\d{1,12}(\.\d{1,3})?$/;

export function amountProblem(value: string, { required = true, positive = true } = {}): string | null {
  const raw = text(value);

  if (!raw) return required ? "errors.required" : null;
  if (!AMOUNT_RE.test(raw)) return "errors.amount";
  if (positive && Number(raw) <= 0) return "errors.positive";

  return null;
}

export function intProblem(value: string, min: number, max = Number.MAX_SAFE_INTEGER, required = true): string | null {
  const raw = text(value);

  if (!raw) return required ? "errors.required" : null;
  if (!/^-?\d+$/.test(raw)) return "errors.integer";

  const number = Number(raw);

  return number < min || number > max ? "errors.range" : null;
}

export function decimalProblem(value: string, min: number, max: number, required = true): string | null {
  const raw = text(value);

  if (!raw) return required ? "errors.required" : null;
  if (!/^\d{1,6}(\.\d{1,3})?$/.test(raw)) return "errors.number";

  const number = Number(raw);

  return number < min || number > max ? "errors.range" : null;
}

export function lengthProblem(value: string, min: number, max: number): string | null {
  const length = text(value).length;

  if (!length && min > 0) return "errors.required";
  if (length < min) return "errors.tooShort";

  return length > max ? "errors.tooLong" : null;
}

/*
 * A date-time picker value (yyyy-MM-ddTHH:mm or
 * yyyy-MM-dd) → ISO, or null when empty/invalid.
 */
export function toIso(value: string): string | null {
  const raw = text(value);

  if (!raw) return null;

  const date = new Date(raw);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function isPast(value: string, now: Date = new Date()): boolean {
  const iso = toIso(value);

  return iso !== null && new Date(iso).getTime() < now.getTime();
}

/*
 * A new expiry must be a real date later than
 * the current one (lots, gift cards).
 */
export function laterDateProblem(value: string, current: string | null | undefined): string | null {
  const iso = toIso(value);

  if (!text(value)) return "errors.required";
  if (!iso) return "errors.date";
  if (current && new Date(iso).getTime() <= new Date(current).getTime()) return "errors.notLater";

  return null;
}

export type Problems<T> = Partial<Record<keyof T, string>>;

export const hasProblems = (problems: Record<string, unknown>) => Object.keys(problems).length > 0;

// ---------- program settings (§1) ----------
export const BALANCE_SCOPES = ["unified", "per_branch"] as const;
export const ACCOUNTING_METHODS = ["deferred", "simple"] as const;

export type BalanceScope = (typeof BALANCE_SCOPES)[number];
export type AccountingMethod = (typeof ACCOUNTING_METHODS)[number];

/*
 * The number fields of PUT /loyalty/settings and
 * their limits. `decimal` ones travel as text.
 */
export const SETTING_NUMBERS = {
  earn_rate: { kind: "decimal", min: 0, max: 10 },
  points_per_unit: { kind: "int", min: 1, max: 100_000 },
  redeem_multiple: { kind: "int", min: 1, max: 100_000 },
  min_redeem_points: { kind: "int", min: 0, max: Number.MAX_SAFE_INTEGER },
  max_redeem_pct: { kind: "decimal", min: 1, max: 100 },
  expiry_months: { kind: "int", min: 3, max: 36 },
  reminder_days: { kind: "int", min: 0, max: 365 },
  daily_cross_branch_cap: { kind: "int", min: 0, max: Number.MAX_SAFE_INTEGER },
  manager_adjust_cap: { kind: "int", min: 0, max: Number.MAX_SAFE_INTEGER },
  same_day_alert_threshold: { kind: "int", min: 1, max: Number.MAX_SAFE_INTEGER },
  gc_min_validity_months: { kind: "int", min: 0, max: 120 },
  gc_cash_refund_threshold: { kind: "amount", min: 0, max: Number.MAX_SAFE_INTEGER },
} as const;

export type SettingNumber = keyof typeof SETTING_NUMBERS;

export const SETTING_FLAGS = ["commission_on_redeemed_items", "staff_participation", "gc_breakage_enabled"] as const;

export type SettingFlag = (typeof SETTING_FLAGS)[number];

export type SettingsValues = Record<SettingNumber, string> &
  Record<SettingFlag, boolean> & {
    balance_scope: BalanceScope;
    accounting_method: AccountingMethod;
  };

export interface SettingsDraft {
  values: SettingsValues;
  reason: string;
  effective_from: string;
}

export function settingsValuesOf(data: Record<string, unknown> | null | undefined): SettingsValues {
  const box = data ?? {};
  const out = {} as SettingsValues;

  for (const key of Object.keys(SETTING_NUMBERS) as SettingNumber[]) {
    const value = box[key];

    out[key] = value === null || value === undefined ? "" : String(value);
  }

  for (const key of SETTING_FLAGS) out[key] = Boolean(box[key]);

  out.balance_scope = box.balance_scope === "per_branch" ? "per_branch" : "unified";
  out.accounting_method = box.accounting_method === "simple" ? "simple" : "deferred";

  return out;
}

export function settingsProblems(draft: SettingsDraft, now: Date = new Date()): Partial<Record<SettingNumber | "reason" | "effective_from", string>> {
  const problems: Partial<Record<SettingNumber | "reason" | "effective_from", string>> = {};

  for (const [key, rule] of Object.entries(SETTING_NUMBERS) as [SettingNumber, (typeof SETTING_NUMBERS)[SettingNumber]][]) {
    const value = draft.values[key];
    const problem = rule.kind === "int" ? intProblem(value, rule.min, rule.max) : rule.kind === "decimal" ? decimalProblem(value, rule.min, rule.max) : amountProblem(value, { positive: false });

    if (problem) problems[key] = problem;
  }

  const reason = lengthProblem(draft.reason, 3, 300);

  if (reason) problems.reason = reason;
  if (text(draft.effective_from) && !toIso(draft.effective_from)) problems.effective_from = "errors.date";
  else if (isPast(draft.effective_from, now)) problems.effective_from = "errors.past";

  return problems;
}

/*
 * Only what changed, plus the reason (and the
 * start time when picked).
 */
export function settingsBody(draft: SettingsDraft, before: SettingsValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  for (const [key, rule] of Object.entries(SETTING_NUMBERS) as [SettingNumber, (typeof SETTING_NUMBERS)[SettingNumber]][]) {
    const value = text(draft.values[key]);

    if (value === text(before[key])) continue;

    body[key] = rule.kind === "int" ? Number(value) : value;
  }

  for (const key of SETTING_FLAGS) if (draft.values[key] !== before[key]) body[key] = draft.values[key];

  if (draft.values.balance_scope !== before.balance_scope) body.balance_scope = draft.values.balance_scope;
  if (draft.values.accounting_method !== before.accounting_method) body.accounting_method = draft.values.accounting_method;

  if (!Object.keys(body).length) return {};

  body.reason = text(draft.reason);

  const from = toIso(draft.effective_from);

  if (from) body.effective_from = from;

  return body;
}

/*
 * GET /loyalty/settings: "current + upcoming".
 * The exact envelope isn't spelled out, so read
 * the usual spellings.
 */
export interface UpcomingChange {
  id: string;
  effective_from: string | null;
  changes: Record<string, unknown>;
  reason: string | null;
  created_by_name: string | null;
}

export function readSettings(data: unknown): { current: Record<string, unknown>; upcoming: UpcomingChange[]; locked: boolean } {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const current = (box.current ?? box.settings ?? box) as Record<string, unknown>;
  const raw = box.upcoming ?? box.scheduled ?? null;
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" ? [raw] : [];
  const upcoming = list
    .filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object")
    .map((row) => {
      const changes = (row.changes ?? row.values ?? row.settings ?? {}) as Record<string, unknown>;

      return {
        id: String(row.id ?? ""),
        effective_from: typeof row.effective_from === "string" ? row.effective_from : null,
        changes: changes && typeof changes === "object" ? changes : {},
        reason: typeof row.reason === "string" ? row.reason : null,
        created_by_name: typeof row.created_by_name === "string" ? row.created_by_name : null,
      };
    })
    .filter((row) => row.id);
  const locked = Boolean(box.locked ?? current.locked ?? current.has_transactions ?? box.has_transactions);

  return { current, upcoming, locked };
}

/*
 * The setting keys a change touches (known ones
 * only, so the screen can name them).
 */
export function changedKeys(changes: Record<string, unknown>): string[] {
  const known = new Set<string>([...Object.keys(SETTING_NUMBERS), ...SETTING_FLAGS, "balance_scope", "accounting_method"]);

  return Object.keys(changes).filter((key) => known.has(key));
}

// ---------- category rates / tiers / bonus rules (§1) ----------
export const BONUS_TYPES = ["first_visit", "birthday", "profile_completion"] as const;

export type BonusType = (typeof BONUS_TYPES)[number];

export const earnRateProblem = (value: string) => decimalProblem(value, 0, 10);

export const multiplierProblem = (value: string) => decimalProblem(value, 0, 100);

export const bonusPointsProblem = (value: string) => intProblem(value, 1, 100_000);

// ---------- rewards (§2) ----------
export const REWARD_TYPES = ["menu_item", "discount_amount", "discount_percent"] as const;

export type RewardType = (typeof REWARD_TYPES)[number];

export interface RewardValues {
  name: string;
  description: string;
  points_cost: string;
  reward_type: RewardType;
  menu_item_id: string;
  menu_item_name: string;
  discount_value: string;
  branch_ids: string[];
  min_tier_id: string;
  valid_from: string;
  valid_to: string;
  is_active: boolean;
}

export const EMPTY_REWARD: RewardValues = {
  name: "",
  description: "",
  points_cost: "",
  reward_type: "discount_amount",
  menu_item_id: "",
  menu_item_name: "",
  discount_value: "",
  branch_ids: [],
  min_tier_id: "",
  valid_from: "",
  valid_to: "",
  is_active: true,
};

export function rewardProblems(values: RewardValues): Problems<RewardValues> {
  const problems: Problems<RewardValues> = {};
  const name = lengthProblem(values.name, 2, 120);
  const points = intProblem(values.points_cost, 1, 10_000_000);

  if (name) problems.name = name;
  if (text(values.description).length > 500) problems.description = "errors.tooLong";
  if (points) problems.points_cost = points;
  if (values.reward_type === "menu_item" && !values.menu_item_id) problems.menu_item_id = "errors.item";

  if (values.reward_type !== "menu_item") {
    const value = amountProblem(values.discount_value);

    if (value) problems.discount_value = value;
    else if (values.reward_type === "discount_percent" && Number(values.discount_value) > 100) problems.discount_value = "errors.percent";
  }

  if (values.branch_ids.length > 100) problems.branch_ids = "errors.tooMany";

  const from = toIso(values.valid_from);
  const to = toIso(values.valid_to);

  if (text(values.valid_from) && !from) problems.valid_from = "errors.date";
  if (text(values.valid_to) && !to) problems.valid_to = "errors.date";
  else if (from && to && new Date(to) < new Date(from)) problems.valid_to = "errors.dateOrder";

  return problems;
}

export function rewardBody(values: RewardValues, editing: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: text(values.name),
    description: text(values.description) || undefined,
    points_cost: Number(values.points_cost),
    menu_item_id: values.reward_type === "menu_item" ? values.menu_item_id : undefined,
    discount_value: values.reward_type === "menu_item" ? undefined : text(values.discount_value),
    branch_ids: values.branch_ids,
    min_tier_id: values.min_tier_id || undefined,
    valid_from: toIso(values.valid_from) ?? undefined,
    valid_to: toIso(values.valid_to) ?? undefined,
  };

  if (editing) body.is_active = values.is_active;
  else body.reward_type = values.reward_type;

  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined));
}

export function rewardValuesOf(row: {
  name: string;
  description?: string | null;
  points_cost: number;
  reward_type: RewardType;
  menu_item_id?: string | null;
  menu_item_name?: string | null;
  discount_value?: string | number | null;
  branch_ids?: string[] | null;
  min_tier_id?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
  is_active?: boolean;
}): RewardValues {
  return {
    name: row.name ?? "",
    description: row.description ?? "",
    points_cost: String(row.points_cost ?? ""),
    reward_type: row.reward_type,
    menu_item_id: row.menu_item_id ?? "",
    menu_item_name: row.menu_item_name ?? "",
    discount_value: row.discount_value === null || row.discount_value === undefined ? "" : String(Number(row.discount_value)),
    branch_ids: row.branch_ids ?? [],
    min_tier_id: row.min_tier_id ?? "",
    valid_from: row.valid_from ? row.valid_from.slice(0, 10) : "",
    valid_to: row.valid_to ? row.valid_to.slice(0, 10) : "",
    is_active: row.is_active !== false,
  };
}

/*
 * Is the reward usable today (active and inside
 * its dates)?
 */
export function rewardWindow(row: { is_active?: boolean; valid_from?: string | null; valid_to?: string | null }, now: Date = new Date()): "inactive" | "scheduled" | "ended" | "active" {
  if (row.is_active === false) return "inactive";
  if (row.valid_from && new Date(row.valid_from).getTime() > now.getTime()) return "scheduled";
  if (row.valid_to && new Date(row.valid_to).getTime() < now.getTime()) return "ended";

  return "active";
}

// ---------- customer file (§3) ----------
export const TX_TYPES = ["earn", "redeem", "expire", "cancel", "adjust", "bonus", "reversal", "restore"] as const;

export type TxType = (typeof TX_TYPES)[number];

export const ENROLL_CHANNELS = ["pos", "qr", "phone", "web"] as const;

export type EnrollChannel = (typeof ENROLL_CHANNELS)[number];

export const ADJUSTMENT_STATUSES = ["pending", "applied", "rejected"] as const;

export type AdjustmentStatus = (typeof ADJUSTMENT_STATUSES)[number];

export const ADJUSTMENT_TONE: Record<AdjustmentStatus, "warning" | "success" | "danger"> = { pending: "warning", applied: "success", rejected: "danger" };

export interface PointsAdjustValues {
  direction: "in" | "out";
  points: string;
  branch_id: string;
  reason: string;
}

export function pointsAdjustProblems(values: PointsAdjustValues): Problems<PointsAdjustValues> {
  const problems: Problems<PointsAdjustValues> = {};
  const points = intProblem(values.points, 1, 1_000_000);
  const reason = lengthProblem(values.reason, 3, 300);

  if (points) problems.points = points;
  if (!values.branch_id) problems.branch_id = "errors.branch";
  if (reason) problems.reason = reason;

  return problems;
}

export function pointsAdjustBody(values: PointsAdjustValues) {
  const points = Number(text(values.points));

  return { branch_id: values.branch_id, points: values.direction === "out" ? -points : points, reason: text(values.reason) };
}

/*
 * Over the manager cap the change waits for the
 * owner (§3). null cap = unknown → don't guess.
 */
export function needsOwnerApproval(points: string, cap: number | null | undefined): boolean {
  if (cap === null || cap === undefined) return false;

  const value = Math.abs(Number(text(points)));

  return Number.isFinite(value) && value > cap;
}

export const pinProblem = (value: string) => (/^\d{4,6}$/.test(text(value)) ? null : "errors.pin");

/*
 * The full summary carries `balance`; the
 * waiter's short one doesn't (§0).
 */
export function isFullSummary(summary: Record<string, unknown> | null | undefined): boolean {
  return Boolean(summary) && summary?.balance !== undefined && summary?.balance !== null;
}

/*
 * Points as signed text for a history row.
 */
export function signedPoints(points: number, language = "en"): string {
  const abs = Math.abs(points).toLocaleString(language);

  if (points > 0) return `+${abs}`;
  if (points < 0) return `−${abs}`;

  return abs;
}

/*
 * Progress to the next tier: 0–100 (clamped);
 * null when there's no next tier.
 */
export function progressPercent(current: number | string | null | undefined, target: number | string | null | undefined): number | null {
  const now = Number(current ?? 0);
  const goal = Number(target ?? 0);

  if (!Number.isFinite(goal) || goal <= 0) return null;
  if (!Number.isFinite(now) || now <= 0) return 0;

  return Math.min(100, Math.round((now / goal) * 100));
}

export interface ExtendValues {
  new_expires_at: string;
  reason: string;
}

export function extendProblems(values: ExtendValues, current: string | null | undefined): Problems<ExtendValues> {
  const problems: Problems<ExtendValues> = {};
  const date = laterDateProblem(values.new_expires_at, current);
  const reason = lengthProblem(values.reason, 3, 300);

  if (date) problems.new_expires_at = date;
  if (reason) problems.reason = reason;

  return problems;
}

export interface GrantValues {
  tier_id: string;
  valid_until: string;
  reason: string;
}

export function grantProblems(values: GrantValues, now: Date = new Date()): Problems<GrantValues> {
  const problems: Problems<GrantValues> = {};
  const reason = lengthProblem(values.reason, 3, 300);

  if (!values.tier_id) problems.tier_id = "errors.tier";
  if (text(values.valid_until)) {
    if (!toIso(values.valid_until)) problems.valid_until = "errors.date";
    else if (isPast(values.valid_until, now)) problems.valid_until = "errors.past";
  }
  if (reason) problems.reason = reason;

  return problems;
}

// ---------- reports (§4) ----------
export const REPORTS = ["movement", "reconciliation", "exceptions", "expiring-by-month", "expiring-customers", "members-vs-non-members", "tier-distribution", "absentees"] as const;

export type ReportKey = (typeof REPORTS)[number];

/*
 * The tier report ignores the dates; the
 * expiring list takes a window.
 */
export const reportUsesDates = (report: ReportKey) => report !== "tier-distribution";

export const reportUsesWindow = (report: ReportKey) => report === "expiring-customers";

export function reportParams(input: { report: ReportKey; from: string; to: string; branch_id: string; within_days: string; limit: number }): Record<string, unknown> {
  const params: Record<string, unknown> = { limit: input.limit };

  if (reportUsesDates(input.report)) {
    const from = toIso(input.from);
    const to = toIso(input.to);

    if (from) params.from = from;
    if (to) params.to = endOfDay(input.to) ?? to;
  }

  if (input.branch_id) params.branch_id = input.branch_id;
  if (reportUsesWindow(input.report)) {
    const days = Number(input.within_days);

    params.within_days = Number.isInteger(days) && days >= 1 && days <= 365 ? days : 30;
  }

  return params;
}

function endOfDay(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text(value))) return null;

  const date = new Date(`${text(value)}T23:59:59.999`);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/*
 * The JSON reply is `{ report, ... }`: the first
 * list in it is the table, plain numbers are the
 * totals. Technical ids are never shown.
 */
export function reportTable(data: unknown): { rows: Record<string, unknown>[]; columns: string[]; totals: [string, number | string][] } {
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const list = Array.isArray(data) ? data : (["rows", "items", "data", "months", "customers", "tiers", "branches"].map((key) => box[key]).find(Array.isArray) ?? Object.values(box).find(Array.isArray) ?? []);
  const rows = (list as unknown[]).filter((row): row is Record<string, unknown> => Boolean(row) && typeof row === "object" && !Array.isArray(row));
  const columns: string[] = [];

  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (columns.includes(key) || !isReportField(key)) continue;
      if (value !== null && typeof value === "object") continue;

      columns.push(key);
    }
  }

  const summary = (box.totals ?? box.summary ?? box) as Record<string, unknown>;
  const totals = Object.entries(summary && typeof summary === "object" ? summary : {})
    .filter(([key, value]) => isReportField(key) && (typeof value === "number" || (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value))))
    .map(([key, value]) => [key, value as number | string] as [string, number | string]);

  return { rows, columns, totals };
}

/*
 * Fields with a translated label (reports.cols.*).
 * Anything else is hidden — a raw key never
 * reaches the screen.
 */
export const REPORT_FIELDS = [
  // movement
  "earned", "redeemed", "expired", "adjusted", "bonus", "cancelled", "reversed", "restored", "net", "opening_balance", "closing_balance",
  // reconciliation
  "ledger_balance", "lots_balance", "difference", "fx_difference", "currency_code", "liability", "value",
  // exceptions
  "type", "description", "severity", "points", "customer_name", "created_at", "occurrences",
  // expiring by month / expiring customers
  "month", "points_expiring", "value_expiring", "customers", "expires_at", "phone", "name", "balance",
  // members vs non-members
  "segment", "members", "non_members", "orders", "revenue", "average_ticket", "visits", "share_pct",
  // tier distribution
  "tier_name", "count",
  // absentees
  "last_visit_at", "days_absent",
  // shared
  "branch_name", "total",
] as const;

const REPORT_FIELD_SET = new Set<string>(REPORT_FIELDS);

export const isReportField = (key: string) => REPORT_FIELD_SET.has(key);

export function isTechnicalKey(key: string): boolean {
  return key === "id" || key.endsWith("_id") || key.endsWith("_ids") || key === "code" || (key.endsWith("_code") && key !== "currency_code");
}

// ---------- gift cards (§5) ----------
export const CARD_STATUSES = ["issued", "active", "partially_used", "depleted", "expired", "voided", "blocked"] as const;

export type CardStatus = (typeof CARD_STATUSES)[number];

export const CARD_TONE: Record<CardStatus, "neutral" | "success" | "info" | "warning" | "danger"> = {
  issued: "neutral",
  active: "success",
  partially_used: "info",
  depleted: "neutral",
  expired: "warning",
  voided: "neutral",
  blocked: "danger",
};

export const SALE_METHODS = ["cash", "card", "bank_transfer", "promo"] as const;

export type SaleMethod = (typeof SALE_METHODS)[number];

/*
 * Never show a full card number outside the
 * one-time reveal: keep the last 4.
 */
export function maskCard(value: string | null | undefined): string {
  const digits = text(value).replace(/[\s-]/g, "");

  if (!digits) return "—";
  if (/^\*+/.test(text(value))) return text(value);

  return `•••• ${digits.slice(-4)}`;
}

/*
 * The one-time number in groups of 4 for
 * reading out / printing.
 */
export function groupCard(value: string | null | undefined): string {
  return (text(value).replace(/\s+/g, "").match(/.{1,4}/g) ?? []).join(" ");
}

export const cardNumberProblem = (value: string) => {
  const raw = text(value).replace(/[\s-]/g, "");

  if (!raw) return "errors.required";

  return raw.length < 12 || raw.length > 40 ? "errors.cardNumber" : null;
};

export const last4Problem = (value: string) => (!text(value) || /^\d{4}$/.test(text(value)) ? null : "errors.last4");

export interface CardTypeValues {
  name: string;
  validity_months: string;
  face_value: string;
  min_amount: string;
  max_amount: string;
  reloadable: boolean;
  pin_required: boolean;
  is_active: boolean;
}

export const EMPTY_CARD_TYPE: CardTypeValues = { name: "", validity_months: "12", face_value: "", min_amount: "", max_amount: "", reloadable: false, pin_required: true, is_active: true };

export function cardTypeProblems(values: CardTypeValues, minValidity = 0): Problems<CardTypeValues> {
  const problems: Problems<CardTypeValues> = {};
  const name = lengthProblem(values.name, 2, 100);
  const months = intProblem(values.validity_months, 1, 120);

  if (name) problems.name = name;
  if (months) problems.validity_months = months;
  else if (minValidity > 0 && Number(values.validity_months) < minValidity) problems.validity_months = "errors.minValidity";

  for (const key of ["face_value", "min_amount", "max_amount"] as const) {
    const problem = amountProblem(values[key], { required: false });

    if (problem) problems[key] = problem;
  }

  if (!problems.min_amount && !problems.max_amount && text(values.min_amount) && text(values.max_amount) && Number(values.min_amount) > Number(values.max_amount)) {
    problems.max_amount = "errors.minMax";
  }

  return problems;
}

export function cardTypeBody(values: CardTypeValues, editing: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: text(values.name),
    validity_months: Number(values.validity_months),
    reloadable: values.reloadable,
    pin_required: values.pin_required,
  };

  for (const key of ["face_value", "min_amount", "max_amount"] as const) {
    if (text(values[key])) body[key] = text(values[key]);
    else if (editing) body[key] = null;
  }

  if (editing) body.is_active = values.is_active;

  return body;
}

export interface SaleValues {
  type_id: string;
  amount: string;
  method: SaleMethod;
  branch_id: string;
  terminal_id: string;
  reason: string;
  buyer_customer_id: string;
  recipient_customer_id: string;
}

/*
 * Sale (new card / from a batch) and reload share
 * the rules (§5.2): cash needs a till, promo a
 * reason; the type's limits bound the amount.
 */
export function saleProblems(values: SaleValues, options: { needsType: boolean; min?: string | null; max?: string | null }): Problems<SaleValues> {
  const problems: Problems<SaleValues> = {};
  const amount = amountProblem(values.amount);

  if (options.needsType && !values.type_id) problems.type_id = "errors.cardType";
  if (amount) problems.amount = amount;
  else if (options.min && Number(values.amount) < Number(options.min)) problems.amount = "errors.belowMin";
  else if (options.max && Number(values.amount) > Number(options.max)) problems.amount = "errors.aboveMax";
  if (!values.branch_id) problems.branch_id = "errors.branch";
  if (values.method === "cash" && !values.terminal_id) problems.terminal_id = "errors.terminal";
  const reason = values.method === "promo" ? lengthProblem(values.reason, 1, 300) : text(values.reason).length > 300 ? "errors.tooLong" : null;

  if (reason) problems.reason = reason;

  return problems;
}

export function saleBody(values: SaleValues, kind: "sell" | "activate" | "reload"): Record<string, unknown> {
  const body: Record<string, unknown> = { amount: text(values.amount), method: values.method, branch_id: values.branch_id };

  if (kind === "sell") body.type_id = values.type_id;
  if (values.terminal_id && values.method === "cash") body.terminal_id = values.terminal_id;
  if (text(values.reason)) body.reason = text(values.reason);

  if (kind !== "reload") {
    if (values.buyer_customer_id) body.buyer_customer_id = values.buyer_customer_id;
    if (values.recipient_customer_id) body.recipient_customer_id = values.recipient_customer_id;
  }

  return body;
}

/*
 * Which operations a card's status allows (the
 * server has the last word).
 */
export function cardActions(card: { status: CardStatus; balance?: string | null; reloadable?: boolean | null }): {
  activate: boolean;
  reload: boolean;
  block: boolean;
  unblock: boolean;
  void: boolean;
  replace: boolean;
  cashRefund: boolean;
  extend: boolean;
} {
  const live = card.status === "active" || card.status === "partially_used";
  const hasBalance = Number(card.balance ?? 0) > 0;

  return {
    activate: card.status === "issued",
    reload: card.reloadable !== false && (live || card.status === "depleted"),
    block: live || card.status === "issued",
    unblock: card.status === "blocked",
    void: card.status === "active",
    replace: (live || card.status === "blocked") && hasBalance,
    cashRefund: live && hasBalance,
    extend: live || card.status === "expired",
  };
}

/*
 * A gift card transaction moves money in or out.
 */
export function cardTxDirection(type: string | null | undefined, amount: string | number | null | undefined): "in" | "out" {
  if (Number(amount ?? 0) < 0) return "out";

  return ["redeem", "redemption", "cash_refund", "void", "expire", "breakage", "transfer_out", "replace_out"].includes(String(type ?? "")) ? "out" : "in";
}

/*
 * A reply without a status (404 / 501) means the
 * backend piece isn't wired yet.
 */
export const isNotWired = (status: number | null | undefined) => status === 404 || status === 501;
