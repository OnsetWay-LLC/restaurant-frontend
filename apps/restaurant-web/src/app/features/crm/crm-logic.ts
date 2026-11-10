/*
 * ==========================================
 * CRM — PURE LOGIC (CRM C2 + completion v1.0)
 * ==========================================
 *
 * Checks, request bodies and small rules the
 * customer screens share. No React here, so it
 * is all covered by crm.logic.test.ts.
 */

// ---------- enums from the contract ----------
export const HEALTH = ["new", "active", "regular", "at_risk", "churned"] as const;
export type Health = (typeof HEALTH)[number];

export const HEALTH_TONE: Record<Health, "info" | "success" | "primary" | "warning" | "danger"> = {
  new: "info",
  active: "success",
  regular: "primary",
  at_risk: "warning",
  churned: "danger",
};

export const GENDERS = ["male", "female", "other"] as const;
export type Gender = (typeof GENDERS)[number];

export const PREFERENCE_TYPES = ["allergy", "dietary", "favorite_item"] as const;
export type PreferenceType = (typeof PREFERENCE_TYPES)[number];

export const SEVERITIES = ["mild", "moderate", "severe", "life_threatening"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_TONE: Record<Severity, "neutral" | "warning" | "danger"> = {
  mild: "neutral",
  moderate: "warning",
  severe: "danger",
  life_threatening: "danger",
};

export const OCCASION_TYPES = ["birthday", "anniversary", "other"] as const;
export type OccasionType = (typeof OCCASION_TYPES)[number];

export const TOPUP_METHODS = ["cash", "card", "bank_transfer"] as const;
export type TopupMethod = (typeof TOPUP_METHODS)[number];

export const TX_TYPES = ["topup", "adjust_in", "adjust_out", "spend", "refund", "reversal"] as const;

export const DSAR_TYPES = ["access", "rectify", "erase", "portability"] as const;
export type DsarType = (typeof DSAR_TYPES)[number];

export const DSAR_STATUSES = ["open", "in_progress", "completed", "rejected"] as const;
export type DsarStatus = (typeof DSAR_STATUSES)[number];

export const DSAR_TONE: Record<DsarStatus, "info" | "warning" | "success" | "neutral"> = {
  open: "info",
  in_progress: "warning",
  completed: "success",
  rejected: "neutral",
};

// ---------- small helpers ----------
const text = (value: string | null | undefined) => (value ?? "").trim();

export const isBlank = (value: string | null | undefined) => !text(value);

export function lengthProblem(value: string, min: number, max: number): "errors.required" | "errors.tooShort" | "errors.tooLong" | null {
  const length = text(value).length;

  if (!length && min > 0) return "errors.required";
  if (length < min) return "errors.tooShort";

  return length > max ? "errors.tooLong" : null;
}

export function intProblem(value: string, min: number, max = Number.MAX_SAFE_INTEGER, required = true): "errors.required" | "errors.number" | null {
  const raw = text(value);

  if (!raw) return required ? "errors.required" : null;
  if (!/^\d+$/.test(raw)) return "errors.number";

  const number = Number(raw);

  return number < min || number > max ? "errors.number" : null;
}

const toInt = (value: string): number | undefined => (text(value) ? Number(text(value)) : undefined);

// ---------- phone (§0) ----------
const ARABIC_DIGITS = /[٠-٩۰-۹]/g;

export function toLatinDigits(value: string): string {
  return value.replace(ARABIC_DIGITS, (digit) => {
    const code = digit.charCodeAt(0);

    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

/*
 * What we send: digits with an optional leading
 * "+" ("00" counts as "+"). The server turns a
 * local number (0791234567) into E.164 itself.
 */
export function normalizePhone(raw: string): string {
  const cleaned = toLatinDigits(raw).trim().replace(/[\s\-.()/]/g, "");
  const plus = cleaned.startsWith("+") || cleaned.startsWith("00");
  const digits = cleaned.replace(/^\+|^00/, "").replace(/\D/g, "");

  return digits ? `${plus ? "+" : ""}${digits}` : "";
}

export function phoneProblem(raw: string): "errors.required" | "errors.phone" | null {
  const phone = normalizePhone(raw);

  if (!phone) return "errors.required";

  const digits = phone.replace("+", "");

  return phone.length < 5 || phone.length > 25 || digits.length < 5 || /[^\d+]/.test(toLatinDigits(raw).replace(/[\s\-.()/]/g, "")) ? "errors.phone" : null;
}

/*
 * A search that is all digits (3 or more) looks
 * for part of the phone (§3): send it clean.
 */
export function searchTerm(raw: string): string {
  const value = toLatinDigits(raw).trim();
  const phoneLike = /^[+\d][\d\s\-()]*$/.test(value) && value.replace(/\D/g, "").length >= 3;

  return phoneLike ? normalizePhone(value) : value;
}

/*
 * Anonymized profiles keep a masked phone
 * ("ANON-…"): never shown as a number.
 */
export const isMaskedPhone = (phone: string | null | undefined) => !phone || /^ANON-/i.test(phone);

// ---------- customer form (§3) ----------
export interface CustomerValues {
  name: string;
  phone: string;
  email: string;
  dob: string;
  gender: Gender | "";
  acquisition_source: string;
}

export const EMPTY_CUSTOMER: CustomerValues = { name: "", phone: "", email: "", dob: "", gender: "", acquisition_source: "" };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function customerProblems(values: CustomerValues, today: string, withPhone = true): Partial<Record<keyof CustomerValues, string>> {
  const problems: Partial<Record<keyof CustomerValues, string>> = {};
  const name = lengthProblem(values.name, 1, 150);

  if (name) problems.name = name;

  if (withPhone) {
    const phone = phoneProblem(values.phone);

    if (phone) problems.phone = phone;
  }

  if (text(values.email) && !EMAIL.test(text(values.email))) problems.email = "errors.email";
  if (text(values.dob) && (!ISO_DATE.test(values.dob) || values.dob > today)) problems.dob = "errors.dob";
  if (text(values.acquisition_source).length > 50) problems.acquisition_source = "errors.tooLong";

  return problems;
}

export function createCustomerBody(values: CustomerValues, consent: { version?: string | null; source?: string }) {
  return {
    phone: normalizePhone(values.phone),
    name: text(values.name),
    ...(text(values.email) ? { email: text(values.email) } : {}),
    ...(text(values.dob) ? { dob: values.dob } : {}),
    ...(values.gender ? { gender: values.gender } : {}),
    ...(text(values.acquisition_source) ? { acquisition_source: text(values.acquisition_source) } : {}),
    consent_given: true as const,
    consent_source: consent.source ?? "staff",
    ...(consent.version ? { consent_version: consent.version } : {}),
  };
}

/*
 * PATCH: only what changed; a cleared optional
 * field goes as null (§3). The phone has its own
 * sheet (needs crm.customer.change-phone).
 */
export function editCustomerBody(values: CustomerValues, before: CustomerValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (text(values.name) !== text(before.name)) body.name = text(values.name);

  for (const key of ["email", "dob", "gender", "acquisition_source"] as const) {
    const next = text(values[key]);

    if (next !== text(before[key])) body[key] = next || null;
  }

  return body;
}

export function blacklistProblem(blacklisted: boolean, reason: string, hadReason: boolean): string | null {
  if (!blacklisted) return null;
  if (!text(reason) && !hadReason) return "errors.required";

  return text(reason).length > 500 ? "errors.tooLong" : null;
}

// ---------- preferences (§4) ----------
export interface PreferenceValues {
  preference_type: PreferenceType;
  value: string;
  severity: Severity | "";
  notes: string;
}

export function preferenceProblems(values: PreferenceValues): Partial<Record<keyof PreferenceValues, string>> {
  const problems: Partial<Record<keyof PreferenceValues, string>> = {};
  const value = lengthProblem(values.value, 1, 200);

  if (value) problems.value = value;
  if (values.preference_type === "allergy" && !values.severity) problems.severity = "errors.severity";
  if (text(values.notes).length > 500) problems.notes = "errors.tooLong";

  return problems;
}

export function preferenceBody(values: PreferenceValues) {
  return {
    preference_type: values.preference_type,
    value: text(values.value),
    ...(values.preference_type === "allergy" && values.severity ? { severity: values.severity } : {}),
    ...(text(values.notes) ? { notes: text(values.notes) } : {}),
  };
}

/*
 * Edit (X1 §9, PATCH): only what changed; the
 * type stays (severity is for allergies only —
 * CRM_SEVERITY_ONLY_ALLERGY). A cleared note
 * goes as null.
 */
export function preferencePatch(values: PreferenceValues, before: PreferenceValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (text(values.value) !== text(before.value)) body.value = text(values.value);
  if (values.preference_type === "allergy" && values.severity && values.severity !== before.severity) body.severity = values.severity;
  if (text(values.notes) !== text(before.notes)) body.notes = text(values.notes) || null;

  return body;
}

/*
 * Same type + value, any letter case = a
 * duplicate (409 CRM_PREFERENCE_DUPLICATE).
 */
export function isDuplicatePreference(rows: readonly { id?: string; preference_type: string; value: string }[], values: Pick<PreferenceValues, "preference_type" | "value">, exceptId?: string): boolean {
  const value = text(values.value).toLocaleLowerCase();

  return rows.some((row) => (!exceptId || row.id !== exceptId) && row.preference_type === values.preference_type && row.value.trim().toLocaleLowerCase() === value);
}

// ---------- addresses (§5) ----------
export interface AddressValues {
  label: string;
  line1: string;
  line2: string;
  city: string;
  area: string;
  building: string;
  notes: string;
  latitude: string;
  longitude: string;
  is_default: boolean;
}

export const EMPTY_ADDRESS: AddressValues = { label: "", line1: "", line2: "", city: "", area: "", building: "", notes: "", latitude: "", longitude: "", is_default: false };

const COORD = /^-?\d{1,3}(\.\d+)?$/;

export function addressProblems(values: AddressValues): Partial<Record<keyof AddressValues, string>> {
  const problems: Partial<Record<keyof AddressValues, string>> = {};
  const line1 = lengthProblem(values.line1, 2, 200);

  if (line1) problems.line1 = line1;
  if (text(values.label).length > 30) problems.label = "errors.tooLong";

  for (const key of ["line2", "city", "area", "building"] as const) {
    if (text(values[key]).length > 100) problems[key] = "errors.tooLong";
  }

  if (text(values.notes).length > 300) problems.notes = "errors.tooLong";

  const lat = text(values.latitude);
  const lng = text(values.longitude);

  if (lat || lng) {
    if (!COORD.test(lat) || Math.abs(Number(lat)) > 90) problems.latitude = "errors.latitude";
    if (!COORD.test(lng) || Math.abs(Number(lng)) > 180) problems.longitude = "errors.longitude";
  }

  return problems;
}

/*
 * New: filled fields only. Edit: changed fields,
 * a cleared one as null.
 */
export function addressBody(values: AddressValues, before?: AddressValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  for (const key of ["label", "line1", "line2", "city", "area", "building", "notes"] as const) {
    const next = text(values[key]);

    if (before) {
      if (next !== text(before[key])) body[key] = next || (key === "line1" ? next : null);
    } else if (next) body[key] = next;
  }

  for (const key of ["latitude", "longitude"] as const) {
    const next = text(values[key]);

    if (before) {
      if (next !== text(before[key])) body[key] = next ? Number(next) : null;
    } else if (next) body[key] = Number(next);
  }

  if (!before || values.is_default !== before.is_default) {
    if (before || values.is_default) body.is_default = values.is_default;
  }

  return body;
}

// ---------- notes (§6) ----------
export const noteProblem = (body: string) => lengthProblem(body, 1, 1000);

// ---------- occasions (§7) ----------
export function isRealDate(month: number, day: number, year?: number): boolean {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31) return false;

  /*
   * No year: 29 Feb is a real birthday.
   */
  const probe = new Date(Date.UTC(year ?? 2000, month - 1, day));

  return probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

export interface OccasionValues {
  occasion_type: OccasionType;
  month: string;
  day: string;
  year: string;
  label: string;
}

export function occasionProblems(values: OccasionValues): Partial<Record<keyof OccasionValues, string>> {
  const problems: Partial<Record<keyof OccasionValues, string>> = {};
  const month = intProblem(values.month, 1, 12);
  const day = intProblem(values.day, 1, 31);
  const year = intProblem(values.year, 1900, 2200, false);

  if (month) problems.month = month;
  if (day) problems.day = day;
  if (year) problems.year = year;
  if (!month && !day && !year && !isRealDate(Number(values.month), Number(values.day), toInt(values.year))) problems.day = "errors.date";
  if (text(values.label).length > 100) problems.label = "errors.tooLong";

  return problems;
}

export function occasionBody(values: OccasionValues) {
  return {
    occasion_type: values.occasion_type,
    month: Number(values.month),
    day: Number(values.day),
    ...(text(values.year) ? { year: Number(values.year) } : {}),
    ...(text(values.label) ? { label: text(values.label) } : {}),
  };
}

/*
 * "14 March" (or "14 March 1990" with a year),
 * whatever the user's language.
 */
export function occasionDate(month: number, day: number, year: number | null, language: string): string {
  const date = new Date(Date.UTC(year ?? 2000, month - 1, day));

  return new Intl.DateTimeFormat(language, { day: "numeric", month: "long", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" }).format(date);
}

// ---------- visits (§8) ----------
export function visitProblems(values: { branch_id: string; party_size: string; checked_in_at: string }, now: Date): Partial<Record<"branch_id" | "party_size" | "checked_in_at", string>> {
  const problems: Partial<Record<"branch_id" | "party_size" | "checked_in_at", string>> = {};

  if (!values.branch_id) problems.branch_id = "errors.branch";

  const size = intProblem(values.party_size, 1, 500, false);

  if (size) problems.party_size = size;
  if (values.checked_in_at && new Date(values.checked_in_at).getTime() > now.getTime()) problems.checked_in_at = "errors.future";

  return problems;
}

// ---------- money (§0, §10) ----------
const WALLET_AMOUNT = /^\d{1,14}(\.\d{1,4})?$/;
const ANY_AMOUNT = /^\d{1,14}(\.\d+)?$/;

/*
 * The wallet takes as many decimals as the
 * restaurant's currency (X1 §10: 3 for JOD,
 * `currency_decimals` on the wallet); more →
 * 422 CRM_WALLET_AMOUNT_PRECISION.
 */
export function walletDecimals(value: unknown): number {
  const decimals = typeof value === "number" || (typeof value === "string" && value.trim()) ? Number(value) : Number.NaN;

  return Number.isInteger(decimals) && decimals >= 0 && decimals <= 4 ? decimals : 4;
}

export function walletAmountProblem(value: string, decimals = 4): "errors.required" | "errors.amount" | "errors.precision" | null {
  const raw = toLatinDigits(text(value)).replace(",", ".");

  if (!raw) return "errors.required";
  if (!ANY_AMOUNT.test(raw) || !(Number(raw) > 0)) return "errors.amount";

  return (raw.split(".")[1] ?? "").length > decimals ? "errors.precision" : null;
}

export const cleanAmount = (value: string) => toLatinDigits(text(value)).replace(",", ".");

/*
 * Compare two money strings exactly (whole
 * ten-thousandths, no float).
 */
export function moneyUnits(value: string | number | null | undefined): bigint {
  const raw = String(value ?? "0").trim().replace(",", ".");

  if (!/^-?\d+(\.\d+)?$/.test(raw)) return 0n;

  const negative = raw.startsWith("-");
  const [whole, fraction = ""] = raw.replace("-", "").split(".");
  const units = BigInt(whole) * 10_000n + BigInt(fraction.slice(0, 4).padEnd(4, "0"));

  return negative ? -units : units;
}

export interface TopupValues {
  amount: string;
  method: TopupMethod;
  branch_id: string;
  terminal_id: string;
  reference: string;
}

export function topupProblems(values: TopupValues, decimals = 4): Partial<Record<keyof TopupValues, string>> {
  const problems: Partial<Record<keyof TopupValues, string>> = {};
  const amount = walletAmountProblem(values.amount, decimals);

  if (amount) problems.amount = amount;
  if (!values.branch_id) problems.branch_id = "errors.branch";
  if (values.method === "cash" && !values.terminal_id) problems.terminal_id = "errors.terminal";
  if (text(values.reference).length > 100) problems.reference = "errors.tooLong";

  return problems;
}

export function topupBody(values: TopupValues) {
  return {
    amount: cleanAmount(values.amount),
    method: values.method,
    branch_id: values.branch_id,
    ...(values.method === "cash" && values.terminal_id ? { terminal_id: values.terminal_id } : {}),
    ...(text(values.reference) ? { reference: text(values.reference) } : {}),
  };
}

export interface AdjustValues {
  amount: string;
  direction: "in" | "out";
  branch_id: string;
  reason: string;
}

/*
 * Taking money out can't go past the balance,
 * nor past what that branch funded (§10).
 */
export function adjustProblems(values: AdjustValues, balance: string, branchShare: string | null, decimals = 4): Partial<Record<keyof AdjustValues, string>> {
  const problems: Partial<Record<keyof AdjustValues, string>> = {};
  const amount = walletAmountProblem(values.amount, decimals);

  if (amount) problems.amount = amount;
  else if (values.direction === "out") {
    const wanted = moneyUnits(cleanAmount(values.amount));

    if (wanted > moneyUnits(balance)) problems.amount = "errors.overBalance";
    else if (values.branch_id && wanted > moneyUnits(branchShare ?? "0")) problems.amount = "errors.overBranch";
  }

  if (!values.branch_id) problems.branch_id = "errors.branch";

  const reason = lengthProblem(values.reason, 5, 500);

  if (reason) problems.reason = reason;

  return problems;
}

export function adjustBody(values: AdjustValues) {
  return { amount: cleanAmount(values.amount), direction: values.direction, branch_id: values.branch_id, reason: text(values.reason) };
}

/*
 * Money in or out of the wallet, whatever sign
 * the server put on the amount.
 */
export function txDirection(txType: string, amount: string): "in" | "out" {
  if (txType === "spend" || txType === "adjust_out") return "out";
  if (txType === "topup" || txType === "adjust_in" || txType === "refund") return "in";

  return moneyUnits(amount) < 0n ? "out" : "in";
}

// ---------- VIP (§9) ----------
export interface TierValues {
  name: string;
  min_spend_threshold: string;
  min_visit_count: string;
  evaluation_window_days: string;
  demotion_grace_days: string;
  priority: string;
}

export const EMPTY_TIER: TierValues = { name: "", min_spend_threshold: "0", min_visit_count: "0", evaluation_window_days: "365", demotion_grace_days: "30", priority: "1" };

export function tierProblems(values: TierValues): Partial<Record<keyof TierValues, string>> {
  const problems: Partial<Record<keyof TierValues, string>> = {};
  const name = lengthProblem(values.name, 1, 100);

  if (name) problems.name = name;

  const spend = cleanAmount(values.min_spend_threshold);

  if (!spend) problems.min_spend_threshold = "errors.required";
  else if (!WALLET_AMOUNT.test(spend)) problems.min_spend_threshold = "errors.amount";

  const visits = intProblem(values.min_visit_count, 0);
  const window = intProblem(values.evaluation_window_days, 1, 3650);
  const grace = intProblem(values.demotion_grace_days, 0, 365);
  const priority = intProblem(values.priority, 1);

  if (visits) problems.min_visit_count = visits;
  if (window) problems.evaluation_window_days = window;
  if (grace) problems.demotion_grace_days = grace;
  if (priority) problems.priority = priority;

  return problems;
}

/*
 * Spend and discount go as numbers (§0).
 */
export function tierBody(values: TierValues) {
  return {
    name: text(values.name),
    min_spend_threshold: Number(cleanAmount(values.min_spend_threshold)),
    min_visit_count: Number(values.min_visit_count),
    evaluation_window_days: Number(values.evaluation_window_days),
    demotion_grace_days: Number(values.demotion_grace_days),
    priority: Number(values.priority),
  };
}

/*
 * The ladder (§9): a higher priority must be
 * harder — spend and visits ≥ every lower active
 * tier, and at least one of them bigger. Checked
 * here first so the owner sees why before the
 * server answers 409 CRM_VIP_TIER_OVERLAP.
 */
export function ladderProblem(
  tiers: readonly { id: string; priority: number; min_spend_threshold: string | number; min_visit_count: number; is_active: boolean }[],
  candidate: { id?: string; priority: number; min_spend_threshold: number; min_visit_count: number },
): "priorityTaken" | "overlap" | null {
  const others = tiers.filter((tier) => tier.is_active && tier.id !== candidate.id);

  if (others.some((tier) => tier.priority === candidate.priority)) return "priorityTaken";

  const spend = moneyUnits(candidate.min_spend_threshold);

  for (const tier of others) {
    const otherSpend = moneyUnits(tier.min_spend_threshold);
    const [low, high] =
      tier.priority < candidate.priority
        ? [{ spend: otherSpend, visits: tier.min_visit_count }, { spend, visits: candidate.min_visit_count }]
        : [{ spend, visits: candidate.min_visit_count }, { spend: otherSpend, visits: tier.min_visit_count }];

    if (high.spend < low.spend || high.visits < low.visits || (high.spend === low.spend && high.visits === low.visits)) return "overlap";
  }

  return null;
}

export interface PolicyValues {
  discount_type: "percentage" | "amount";
  discount_value: string;
  max_discount_amount: string;
  scope: "whole_order" | "matched_categories";
  stackable: boolean;
}

export function policyProblems(values: PolicyValues): Partial<Record<keyof PolicyValues, string>> {
  const problems: Partial<Record<keyof PolicyValues, string>> = {};
  const value = cleanAmount(values.discount_value);

  if (!value) problems.discount_value = "errors.required";
  else if (!WALLET_AMOUNT.test(value) || Number(value) < 0.0001) problems.discount_value = "errors.amount";
  else if (values.discount_type === "percentage" && Number(value) > 100) problems.discount_value = "errors.percent";

  const max = cleanAmount(values.max_discount_amount);

  if (max && !WALLET_AMOUNT.test(max)) problems.max_discount_amount = "errors.amount";

  return problems;
}

export function policyBody(values: PolicyValues) {
  const max = cleanAmount(values.max_discount_amount);

  return {
    discount_type: values.discount_type,
    discount_value: Number(cleanAmount(values.discount_value)),
    max_discount_amount: max ? Number(max) : null,
    scope: values.scope,
    stackable: values.stackable,
  };
}

// ---------- segments (§11) ----------
export interface SegmentRules {
  min_spend?: number;
  max_spend?: number;
  min_visits?: number;
  max_visits?: number;
  branch_id?: string;
  last_order_older_than_days?: number;
  last_order_within_days?: number;
  health?: Health[];
  vip_tier_ids?: string[];
  has_allergy?: boolean;
}

export interface RuleValues {
  min_spend: string;
  max_spend: string;
  min_visits: string;
  max_visits: string;
  branch_id: string;
  last_order_older_than_days: string;
  last_order_within_days: string;
  health: Health[];
  vip_tier_ids: string[];
  has_allergy: "any" | "yes" | "no";
}

export const EMPTY_RULES: RuleValues = {
  min_spend: "",
  max_spend: "",
  min_visits: "",
  max_visits: "",
  branch_id: "",
  last_order_older_than_days: "",
  last_order_within_days: "",
  health: [],
  vip_tier_ids: [],
  has_allergy: "any",
};

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? String(value) : typeof value === "string" && value.trim() ? value.trim() : "");

export function valuesFromRules(rules: SegmentRules | null | undefined): RuleValues {
  const box = rules ?? {};

  return {
    min_spend: num(box.min_spend),
    max_spend: num(box.max_spend),
    min_visits: num(box.min_visits),
    max_visits: num(box.max_visits),
    branch_id: box.branch_id ?? "",
    last_order_older_than_days: num(box.last_order_older_than_days),
    last_order_within_days: num(box.last_order_within_days),
    health: (box.health ?? []).filter((value): value is Health => (HEALTH as readonly string[]).includes(value)),
    vip_tier_ids: [...(box.vip_tier_ids ?? [])],
    has_allergy: box.has_allergy === true ? "yes" : box.has_allergy === false ? "no" : "any",
  };
}

/*
 * Only the rules that were filled; all of them
 * apply together (AND).
 */
export function rulesFromValues(values: RuleValues): SegmentRules {
  const rules: SegmentRules = {};
  const amount = (value: string) => Number(cleanAmount(value));

  if (text(values.min_spend)) rules.min_spend = amount(values.min_spend);
  if (text(values.max_spend)) rules.max_spend = amount(values.max_spend);
  if (text(values.min_visits)) rules.min_visits = Number(values.min_visits);
  if (text(values.max_visits)) rules.max_visits = Number(values.max_visits);
  if (values.branch_id) rules.branch_id = values.branch_id;
  if (text(values.last_order_older_than_days)) rules.last_order_older_than_days = Number(values.last_order_older_than_days);
  if (text(values.last_order_within_days)) rules.last_order_within_days = Number(values.last_order_within_days);
  if (values.health.length) rules.health = [...values.health];
  if (values.vip_tier_ids.length) rules.vip_tier_ids = [...values.vip_tier_ids];
  if (values.has_allergy !== "any") rules.has_allergy = values.has_allergy === "yes";

  return rules;
}

export function rulesProblems(values: RuleValues): Partial<Record<keyof RuleValues, string>> {
  const problems: Partial<Record<keyof RuleValues, string>> = {};

  for (const key of ["min_spend", "max_spend"] as const) {
    const raw = cleanAmount(values[key]);

    if (raw && !WALLET_AMOUNT.test(raw)) problems[key] = "errors.amount";
  }

  for (const key of ["min_visits", "max_visits", "last_order_older_than_days", "last_order_within_days"] as const) {
    const problem = intProblem(values[key], key.startsWith("last") ? 1 : 0, Number.MAX_SAFE_INTEGER, false);

    if (problem) problems[key] = problem;
  }

  if (!problems.min_spend && !problems.max_spend && text(values.min_spend) && text(values.max_spend) && moneyUnits(cleanAmount(values.min_spend)) > moneyUnits(cleanAmount(values.max_spend))) {
    problems.max_spend = "errors.minOverMax";
  }

  if (!problems.min_visits && !problems.max_visits && text(values.min_visits) && text(values.max_visits) && Number(values.min_visits) > Number(values.max_visits)) {
    problems.max_visits = "errors.minOverMax";
  }

  /*
   * "Ordered within 30 days" and "not since 60
   * days" can never both be true.
   */
  if (
    !problems.last_order_within_days &&
    !problems.last_order_older_than_days &&
    text(values.last_order_within_days) &&
    text(values.last_order_older_than_days) &&
    Number(values.last_order_older_than_days) >= Number(values.last_order_within_days)
  ) {
    problems.last_order_older_than_days = "errors.daysClash";
  }

  if (values.health.length > 5) problems.health = "errors.tooMany";
  if (values.vip_tier_ids.length > 20) problems.vip_tier_ids = "errors.tooMany";

  return problems;
}

export const rulesCount = (rules: SegmentRules) => Object.keys(rules).length;

export function segmentProblems(values: { name: string; description: string }): Partial<Record<"name" | "description", string>> {
  const problems: Partial<Record<"name" | "description", string>> = {};
  const name = lengthProblem(values.name, 2, 100);

  if (name) problems.name = name;
  if (text(values.description).length > 300) problems.description = "errors.tooLong";

  return problems;
}

/*
 * PATCH body of a saved segment: only what
 * changed (rules compared as a whole).
 */
export function segmentPatch(
  next: { name: string; description: string; rules: SegmentRules; is_active: boolean },
  before: { name: string; description: string | null; rules: SegmentRules | null; is_active: boolean },
): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (text(next.name) !== text(before.name)) body.name = text(next.name);
  if (text(next.description) !== text(before.description)) body.description = text(next.description);
  if (JSON.stringify(sortKeys(next.rules)) !== JSON.stringify(sortKeys(before.rules ?? {}))) body.rules = next.rules;
  if (next.is_active !== before.is_active) body.is_active = next.is_active;

  return body;
}

function sortKeys(rules: SegmentRules): Record<string, unknown> {
  return Object.fromEntries(Object.entries(rules).sort(([a], [b]) => a.localeCompare(b)));
}

// ---------- merge (§12) ----------
export function mergeProblems(survivorId: string, duplicateId: string, reason: string): Partial<Record<"duplicate" | "reason", string>> {
  const problems: Partial<Record<"duplicate" | "reason", string>> = {};

  if (!duplicateId) problems.duplicate = "errors.duplicate";
  else if (duplicateId === survivorId) problems.duplicate = "errors.sameCustomer";

  const why = lengthProblem(reason, 5, 500);

  if (why) problems.reason = why;

  return problems;
}

// ---------- DSAR (§13) ----------
export type DsarAction = "start" | "complete" | "reject";

/*
 * open → in_progress → completed | rejected.
 * Start only from open; complete / reject while
 * not closed.
 */
export function dsarActions(status: DsarStatus, canManage: boolean): DsarAction[] {
  if (!canManage) return [];
  if (status === "open") return ["start", "complete", "reject"];

  return status === "in_progress" ? ["complete", "reject"] : [];
}

export const isDsarClosed = (status: DsarStatus) => status === "completed" || status === "rejected";

/*
 * 30 days to answer: late, due within 5 days,
 * or fine. Closed requests have no due state.
 */
export function dsarDue(dueAt: string | null | undefined, status: DsarStatus, now: Date): "overdue" | "soon" | "ok" | null {
  if (!dueAt || isDsarClosed(status)) return null;

  const left = new Date(dueAt).getTime() - now.getTime();

  if (Number.isNaN(left)) return null;
  if (left < 0) return "overdue";

  return left <= 5 * 86_400_000 ? "soon" : "ok";
}

export interface RectifyValues {
  name: string;
  email: string;
  dob: string;
}

/*
 * Rectify needs at least one corrected field
 * (422 CRM_DSAR_FIELDS_REQUIRED); the other types
 * send nothing.
 */
export function dsarCompleteBody(type: DsarType, values: RectifyValues): { fields?: Partial<RectifyValues> } | null {
  if (type !== "rectify") return {};

  const fields: Partial<RectifyValues> = {};

  if (text(values.name)) fields.name = text(values.name);
  if (text(values.email)) fields.email = text(values.email);
  if (text(values.dob)) fields.dob = values.dob;

  return Object.keys(fields).length ? { fields } : null;
}

export function rectifyProblems(values: RectifyValues, today: string): Partial<Record<keyof RectifyValues, string>> {
  const problems: Partial<Record<keyof RectifyValues, string>> = {};

  if (text(values.name).length > 150) problems.name = "errors.tooLong";
  if (text(values.email) && !EMAIL.test(text(values.email))) problems.email = "errors.email";
  if (text(values.dob) && (!ISO_DATE.test(values.dob) || values.dob > today)) problems.dob = "errors.dob";

  return problems;
}

/*
 * 409 CRM_ERASE_BLOCKED lists why: an open order
 * or a wallet balance. Unknown strings pass
 * through as "other".
 */
export function eraseBlockers(data: Record<string, unknown> | null | undefined): ("open_order" | "wallet_balance" | "other")[] {
  const raw = data?.blockers;

  if (!Array.isArray(raw)) return [];

  const out = new Set<"open_order" | "wallet_balance" | "other">();

  for (const entry of raw) {
    const code = typeof entry === "string" ? entry : entry && typeof entry === "object" ? String((entry as Record<string, unknown>).code ?? (entry as Record<string, unknown>).type ?? "") : "";

    if (code === "open_order" || code === "open_orders") out.add("open_order");
    else if (/wallet/.test(code)) out.add("wallet_balance");
    else if (code !== "on_account_history") out.add("other");
  }

  return [...out];
}

export function dsarFileName(name: string | null | undefined, type: DsarType, date: string): string {
  const safe = (name ?? "").normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40);

  return `${safe || "customer"}-${type}-${date}.json`;
}

// ---------- settings (§14) ----------
export interface SettingsValues {
  retention_months: string;
  auto_anonymize: boolean;
  consent_version: string;
  consent_text: string;
  health_active_days: string;
  health_regular_days: string;
  health_at_risk_days: string;
}

export function settingsProblems(values: SettingsValues): Partial<Record<keyof SettingsValues, string>> {
  const problems: Partial<Record<keyof SettingsValues, string>> = {};
  const months = intProblem(values.retention_months, 1, 240);

  if (months) problems.retention_months = months;
  if (text(values.consent_version).length > 20) problems.consent_version = "errors.tooLong";
  if (text(values.consent_text)) {
    const consent = lengthProblem(values.consent_text, 20, 4000);

    if (consent) problems.consent_text = consent;
  }

  for (const key of ["health_active_days", "health_regular_days", "health_at_risk_days"] as const) {
    const problem = intProblem(values[key], 1);

    if (problem) problems[key] = problem;
  }

  const order = healthOrderProblem(values.health_active_days, values.health_regular_days, values.health_at_risk_days);

  if (order && !problems.health_regular_days && !problems.health_at_risk_days) problems.health_at_risk_days = order;

  return problems;
}

/*
 * active < regular < at risk (422
 * CRM_HEALTH_THRESHOLDS_INVALID).
 */
export function healthOrderProblem(active: string, regular: string, atRisk: string): "errors.healthOrder" | null {
  const [a, r, k] = [Number(active), Number(regular), Number(atRisk)];

  if (![a, r, k].every(Number.isFinite)) return null;

  return a < r && r < k ? null : "errors.healthOrder";
}

export function settingsBody(values: SettingsValues, before: SettingsValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  for (const key of ["retention_months", "health_active_days", "health_regular_days", "health_at_risk_days"] as const) {
    if (text(values[key]) !== text(before[key])) body[key] = Number(values[key]);
  }

  for (const key of ["consent_version", "consent_text"] as const) {
    if (text(values[key]) !== text(before[key]) && text(values[key])) body[key] = text(values[key]);
  }

  if (values.auto_anonymize !== before.auto_anonymize) body.auto_anonymize = values.auto_anonymize;

  return body;
}

// ---------- retention (§13) ----------
export const RETENTION_BATCH = 200;

export function toggleId(selected: readonly string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id];
}

/*
 * Today in the user's clock, as YYYY-MM-DD.
 */
export function todayIso(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/*
 * <input type="datetime-local"> value → ISO.
 */
export function localToIso(value: string): string | undefined {
  if (!value) return undefined;

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

// ---------- consent text for the cashier (X1 §7) ----------
/*
 * GET /crm/consent — the reply isn't spelled
 * out: read it like the settings' consent
 * fields, or a plain { text, version }.
 */
export function readConsentInfo(data: unknown): { text: string | null; version: string | null } {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = box[key];

      if ((typeof value === "string" && value.trim()) || typeof value === "number") return String(value).trim();
    }

    return null;
  };

  return { text: pick("consent_text", "text", "body"), version: pick("consent_version", "version") };
}

// ---------- audit log (X1 §8) ----------
export interface AuditEntry {
  id: string;
  action: string;
  actor: string | null;
  at: string | null;
  customerId: string | null;
  customerName: string | null;
  fields: string[];
}

const SKIPPED_FIELDS = new Set(["id", "tenant_id", "customer_id", "created_at", "updated_at", "updated_by", "created_by"]);

function keysOf(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((row) => (row && typeof row === "object" ? String((row as Record<string, unknown>).field ?? (row as Record<string, unknown>).name ?? "") : String(row ?? ""))).filter(Boolean);
  }

  return value && typeof value === "object" ? Object.keys(value) : [];
}

/*
 * One audit row, whatever the field names (the
 * shape isn't spelled out): who, when, what and
 * which fields changed — never the raw values.
 */
export function readAuditRow(row: unknown, index: number): AuditEntry {
  const box = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
  const str = (...keys: string[]) => {
    for (const key of keys) {
      const value = box[key];

      if (typeof value === "string" && value.trim()) return value.trim();
    }

    return null;
  };
  const actor = box.actor && typeof box.actor === "object" ? (box.actor as Record<string, unknown>) : null;
  const fields = [...keysOf(box.changes ?? box.diff ?? box.changed_fields), ...keysOf(box.after ?? box.new_values), ...keysOf(box.before ?? box.old_values)];

  return {
    id: str("id") ?? `row-${index}`,
    action: str("action", "event", "operation", "type") ?? "",
    actor: str("actor_name", "user_name", "performed_by_name", "created_by_name") ?? (typeof actor?.name === "string" ? actor.name : null),
    at: str("created_at", "at", "occurred_at", "performed_at"),
    customerId: str("customer_id", "entity_id"),
    customerName: str("customer_name"),
    fields: [...new Set(fields)].filter((field) => !SKIPPED_FIELDS.has(field)),
  };
}

/*
 * "customer.phone_changed" → "Customer phone changed"
 * (the fallback label when no text exists).
 */
export function humanizeCode(code: string): string {
  const words = code.replace(/[._:-]+/g, " ").trim();

  return words ? words.charAt(0).toUpperCase() + words.slice(1) : "";
}

export const auditKey = (code: string) => code.replace(/[^a-zA-Z0-9]+/g, "_");
