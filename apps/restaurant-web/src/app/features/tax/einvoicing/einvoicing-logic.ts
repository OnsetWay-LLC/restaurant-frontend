/*
 * ==========================================
 * E-INVOICING — PURE LOGIC (W6 §1)
 * ==========================================
 */
export const EIN = {
  settingsView: "ein.settings.view",
  settingsConfigure: "ein.settings.configure",
  documentView: "ein.document.view",
  catalogManage: "ein.rejection_catalog.manage",
  archiveView: "ein.archive.view",
  archiveExport: "ein.archive.export",
  archiveManage: "ein.archive.manage",
} as const;

// ---------- §1.1 retry and retention policy ----------
export interface EinPolicy {
  backoff_base_seconds: number;
  backoff_max_seconds: number;
  retention_years: number;
  retention_by_country: Record<string, number | null>;
  updated_at: string | null;
  updated_by: string | null;
  srs_defaults?: Record<string, unknown> | null;
}

export interface PolicyValues {
  base: string;
  max: string;
  years: string;
  countries: { code: string; years: string }[];
}

export function policyValues(policy: EinPolicy): PolicyValues {
  return {
    base: String(policy.backoff_base_seconds),
    max: String(policy.backoff_max_seconds),
    years: String(policy.retention_years),
    countries: Object.entries(policy.retention_by_country ?? {})
      .filter(([, years]) => years !== null && years !== undefined)
      .map(([code, years]) => ({ code, years: String(years) })),
  };
}

const int = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : Number.NaN);

export type PolicyProblems = Partial<Record<"base" | "max" | "years", string>> & { countries?: Record<number, string> };

export function policyProblems(values: PolicyValues): PolicyProblems {
  const problems: PolicyProblems = {};
  const base = int(values.base);
  const max = int(values.max);
  const years = int(values.years);

  if (!(base >= 5 && base <= 3600)) problems.base = "einvoicing.policy.errors.base";
  if (!(max >= 5 && max <= 86400)) problems.max = "einvoicing.policy.errors.max";
  else if (base >= 5 && max < base) problems.max = "einvoicing.policy.errors.maxBelowBase";
  if (!(years >= 1 && years <= 50)) problems.years = "einvoicing.policy.errors.years";

  const seen = new Set<string>();
  const countries: Record<number, string> = {};

  values.countries.forEach((row, index) => {
    const code = row.code.trim().toUpperCase();
    const rowYears = int(row.years);

    if (!/^[A-Z]{2}$/.test(code)) countries[index] = "einvoicing.policy.errors.country";
    else if (seen.has(code)) countries[index] = "einvoicing.policy.errors.countryTwice";
    else if (!(rowYears >= 1 && rowYears <= 50)) countries[index] = "einvoicing.policy.errors.years";

    seen.add(code);
  });

  if (Object.keys(countries).length) problems.countries = countries;

  return problems;
}

export function hasPolicyProblems(problems: PolicyProblems): boolean {
  return Boolean(problems.base || problems.max || problems.years || problems.countries);
}

/*
 * Only what changed. A country taken off the
 * list is sent as null (the server drops it).
 */
export function policyBody(before: EinPolicy, values: PolicyValues) {
  const body: {
    backoff_base_seconds?: number;
    backoff_max_seconds?: number;
    retention_years?: number;
    retention_by_country?: Record<string, number | null>;
  } = {};

  if (Number(values.base) !== before.backoff_base_seconds) body.backoff_base_seconds = Number(values.base);
  if (Number(values.max) !== before.backoff_max_seconds) body.backoff_max_seconds = Number(values.max);
  if (Number(values.years) !== before.retention_years) body.retention_years = Number(values.years);

  const next: Record<string, number> = {};

  for (const row of values.countries) next[row.code.trim().toUpperCase()] = Number(row.years);

  const map: Record<string, number | null> = {};

  for (const [code, years] of Object.entries(before.retention_by_country ?? {})) {
    if (years !== null && !(code in next)) map[code] = null;
  }

  for (const [code, years] of Object.entries(next)) {
    if ((before.retention_by_country ?? {})[code] !== years) map[code] = years;
  }

  if (Object.keys(map).length) body.retention_by_country = map;

  return body;
}

/*
 * 30 → "30 s", 1800 → "30 min", 7200 → "2 h"
 * (unit keys for i18n).
 */
export function durationParts(seconds: number): { value: number; unit: "seconds" | "minutes" | "hours" } {
  if (seconds >= 3600 && seconds % 3600 === 0) return { value: seconds / 3600, unit: "hours" };
  if (seconds >= 60 && seconds % 60 === 0) return { value: seconds / 60, unit: "minutes" };

  return { value: seconds, unit: "seconds" };
}

/*
 * The waits between tries: base, ×2, ×2 … up
 * to the max (first `count` tries).
 */
export function retrySchedule(base: number, max: number, count = 6): number[] {
  if (!(base > 0) || !(max > 0)) return [];

  const out: number[] = [];
  let wait = base;

  for (let index = 0; index < count; index += 1) {
    out.push(Math.min(wait, max));
    wait *= 2;
  }

  return out;
}

// ---------- §1.2 rejection reasons ----------
export const REJECTION_CATEGORIES = ["data_error", "credential_error", "sequence_error", "schema_error", "duplicate", "rate_limit", "provider_outage", "unknown"] as const;

export type RejectionCategory = (typeof REJECTION_CATEGORIES)[number];

export interface RejectionReason {
  id: string;
  country_code: string;
  error_code: string;
  category: RejectionCategory;
  message_ar: string;
  message_en: string | null;
  suggested_action_ar: string;
  suggested_action_en: string | null;
  is_retryable: boolean;
  is_active: boolean;
}

export interface UnmappedCode {
  country_code: string;
  error_code: string;
  documents: number;
  last_seen_at: string | null;
}

export interface ReasonValues {
  countryCode: string;
  errorCode: string;
  category: RejectionCategory;
  messageAr: string;
  messageEn: string;
  actionAr: string;
  actionEn: string;
  retryable: boolean;
  active: boolean;
}

export function reasonValues(reason?: Partial<RejectionReason> | null): ReasonValues {
  return {
    countryCode: reason?.country_code ?? "",
    errorCode: reason?.error_code ?? "",
    category: reason?.category ?? "data_error",
    messageAr: reason?.message_ar ?? "",
    messageEn: reason?.message_en ?? "",
    actionAr: reason?.suggested_action_ar ?? "",
    actionEn: reason?.suggested_action_en ?? "",
    retryable: reason?.is_retryable ?? false,
    active: reason?.is_active ?? true,
  };
}

export function reasonProblems(values: ReasonValues): Partial<Record<keyof ReasonValues, string>> {
  const problems: Partial<Record<keyof ReasonValues, string>> = {};

  if (!/^[A-Z]{2}$/.test(values.countryCode.trim().toUpperCase())) problems.countryCode = "einvoicing.reasons.errors.country";
  if (!values.errorCode.trim()) problems.errorCode = "einvoicing.reasons.errors.code";
  if (!values.messageAr.trim()) problems.messageAr = "einvoicing.reasons.errors.required";
  if (!values.actionAr.trim()) problems.actionAr = "einvoicing.reasons.errors.required";

  return problems;
}

export function createReasonBody(values: ReasonValues) {
  return {
    country_code: values.countryCode.trim().toUpperCase(),
    error_code: values.errorCode.trim(),
    category: values.category,
    message_ar: values.messageAr.trim(),
    suggested_action_ar: values.actionAr.trim(),
    ...(values.messageEn.trim() ? { message_en: values.messageEn.trim() } : {}),
    ...(values.actionEn.trim() ? { suggested_action_en: values.actionEn.trim() } : {}),
    is_retryable: values.retryable,
  };
}

export function patchReasonBody(before: ReasonValues, after: ReasonValues): Record<string, unknown> {
  const create = createReasonBody(after);
  const body: Record<string, unknown> = {};
  const pairs: [keyof ReasonValues, string, unknown][] = [
    ["countryCode", "country_code", create.country_code],
    ["errorCode", "error_code", create.error_code],
    ["category", "category", after.category],
    ["messageAr", "message_ar", create.message_ar],
    ["messageEn", "message_en", after.messageEn.trim() || null],
    ["actionAr", "suggested_action_ar", create.suggested_action_ar],
    ["actionEn", "suggested_action_en", after.actionEn.trim() || null],
    ["retryable", "is_retryable", after.retryable],
    ["active", "is_active", after.active],
  ];

  for (const [field, key, value] of pairs) {
    const was = before[field];
    const now = after[field];

    if ((typeof was === "string" && typeof now === "string" ? was.trim() !== now.trim() : was !== now)) body[key] = value;
  }

  return body;
}

/*
 * The document's `rejection` (additive on the
 * documents replies): known → the catalogue
 * message and what to do; unknown → the raw
 * code and message with an "unclassified" mark.
 */
export interface DocumentRejection {
  raw_code: string | null;
  raw_message: string | null;
  known: boolean;
  category: RejectionCategory | string;
  message_ar: string | null;
  message_en: string | null;
  suggested_action_ar: string | null;
  suggested_action_en: string | null;
  is_retryable: boolean;
  reason_id: string | null;
}

export function rejectionText(rejection: DocumentRejection, language: string): { message: string | null; action: string | null; raw: string | null } {
  const ar = language.startsWith("ar");

  if (!rejection.known) {
    return { message: rejection.raw_message, action: null, raw: rejection.raw_code };
  }

  return {
    message: (ar ? rejection.message_ar || rejection.message_en : rejection.message_en || rejection.message_ar) ?? null,
    action: (ar ? rejection.suggested_action_ar || rejection.suggested_action_en : rejection.suggested_action_en || rejection.suggested_action_ar) ?? null,
    raw: null,
  };
}

// ---------- §1.3 archive ----------
export interface ArchiveItem {
  document_id: string;
  branch_id: string | null;
  country_code: string | null;
  local_number: string | null;
  uuid: string | null;
  source_type: string | null;
  document_kind: string | null;
  status: string | null;
  currency_code: string | null;
  total_amount: string | null;
  authority_reference: string | null;
  accepted_at: string | null;
  archived_at: string | null;
  archived_by: string | null;
  retention_until: string | null;
  content_sha256: string | null;
  retention_elapsed: boolean;
}

export interface ArchiveExportLog {
  id?: string;
  occurred_at?: string | null;
  created_at?: string | null;
  actor_name?: string | null;
  details?: Record<string, unknown> | null;
}

export interface ExportValues {
  from: string;
  to: string;
  branchId: string;
  countryCode: string;
  format: "csv" | "json";
  includePayloads: boolean;
}

export function exportProblem(values: ExportValues): string | null {
  if (!values.from || !values.to) return "einvoicing.archive.errors.range";
  if (values.from > values.to) return "einvoicing.archive.errors.order";
  if (values.countryCode && !/^[A-Z]{2}$/.test(values.countryCode.toUpperCase())) return "einvoicing.archive.errors.country";

  return null;
}

export function exportParams(values: ExportValues): Record<string, string> {
  return {
    from: values.from,
    to: values.to,
    format: values.format,
    ...(values.branchId ? { branch_id: values.branchId } : {}),
    ...(values.countryCode ? { country_code: values.countryCode.toUpperCase() } : {}),
    ...(values.format === "json" ? { include_payloads: String(values.includePayloads) } : {}),
  };
}

/*
 * What an export log line says (the server's
 * `details`: period, branch, count).
 */
export function exportDetails(details: Record<string, unknown> | null | undefined): { from: string | null; to: string | null; count: number | null; format: string | null; branchId: string | null } {
  const box = details ?? {};
  const text = (value: unknown) => (typeof value === "string" && value ? value : null);
  const count = Number(box.count ?? box.documents ?? box.document_count);

  return {
    from: text(box.from),
    to: text(box.to),
    count: Number.isFinite(count) ? count : null,
    format: text(box.format),
    branchId: text(box.branch_id),
  };
}
