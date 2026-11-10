/*
 * ==========================================
 * CERTIFIED REPORTS — PURE LOGIC (W5 §4)
 * ==========================================
 */
export const RPT = {
  issue: "report.certified.issue",
  view: "report.issued.view",
  template: "report.template.manage",
  revoke: "report.issued.revoke",
} as const;

export const CERTIFIABLE = ["trial-balance", "income-statement", "balance-sheet", "cash-flow", "equity-changes"] as const;

export type CertifiableKey = (typeof CERTIFIABLE)[number];

/*
 * i18n keys can't hold "-".
 */
export function reportLabelKey(key: string): string {
  return `reports.keys.${key.replace(/-/g, "_")}`;
}

/*
 * Which dates each report asks for (same as
 * the report screens): the balance sheet is
 * one day; cash flow and equity changes need
 * both ends.
 */
export function reportDates(key: string): "as-of" | "range" | "required-range" {
  if (key === "balance-sheet") return "as-of";

  return key === "cash-flow" || key === "equity-changes" ? "required-range" : "range";
}

export interface IssueValues {
  key: string;
  format: "xlsx" | "csv";
  lang: "ar" | "en";
  from: string;
  to: string;
  asOf: string;
  branchId: string;
}

export function issueProblem(values: IssueValues): string | null {
  if (!values.key) return "issue.errors.report";

  const dates = reportDates(values.key);

  if (dates === "required-range" && (!values.from || !values.to)) return "issue.errors.range";
  if (dates !== "as-of" && values.from && values.to && values.from > values.to) return "issue.errors.order";

  return null;
}

export function issueParams(values: IssueValues): Record<string, string | boolean> {
  const dates = reportDates(values.key);
  const params: Record<string, string | boolean> = { certify: true, format: values.format, lang: values.lang };

  if (values.branchId) params.branch_id = values.branchId;

  if (dates === "as-of") {
    if (values.asOf) params.as_of = values.asOf;
  } else {
    if (values.from) params.from = values.from;
    if (values.to) params.to = values.to;
  }

  return params;
}

export interface CertifiedStamp {
  serial: string | null;
  verifyCode: string | null;
  verifyUrl: string | null;
  qrPayload: string | null;
  sha256: string | null;
}

/*
 * The exposed X-Report-* headers (lower case,
 * as the browser gives them).
 */
export function stampFromHeaders(headers: Record<string, string>): CertifiedStamp {
  const get = (name: string) => headers[name]?.trim() || null;

  return {
    serial: get("x-report-serial"),
    verifyCode: get("x-report-verify-code"),
    verifyUrl: get("x-report-verify-url"),
    qrPayload: get("x-report-qr-payload") ?? get("x-report-verify-url"),
    sha256: get("x-report-sha256"),
  };
}

/*
 * A long hash shown short: "ab12cd…9f0e".
 */
export function shortHash(hash: string | null | undefined, keep = 8): string {
  if (!hash) return "—";

  return hash.length <= keep * 2 + 1 ? hash : `${hash.slice(0, keep)}…${hash.slice(-keep)}`;
}

// ---------- §4.2 template ----------
export const TEMPLATE_FIELDS = [
  "org_name",
  "org_name_ar",
  "legal_name",
  "tax_number",
  "address",
  "phone",
  "header_note",
  "footer_text",
  "certification_phrase",
  "certification_phrase_ar",
  "verify_base_url",
] as const;

export type TemplateField = (typeof TEMPLATE_FIELDS)[number];

export type ReportTemplate = Record<TemplateField, string | null>;

export function templateValues(template: Partial<ReportTemplate> | undefined): Record<TemplateField, string> {
  return Object.fromEntries(TEMPLATE_FIELDS.map((field) => [field, template?.[field] ?? ""])) as Record<TemplateField, string>;
}

/*
 * Only what changed (PUT is partial).
 */
export function templateBody(before: Record<TemplateField, string>, after: Record<TemplateField, string>): Partial<Record<TemplateField, string | null>> {
  const body: Partial<Record<TemplateField, string | null>> = {};

  for (const field of TEMPLATE_FIELDS) {
    const next = after[field].trim();

    if (next !== before[field].trim()) body[field] = next || null;
  }

  return body;
}

export function verifyUrlProblem(value: string): string | null {
  const text = value.trim();

  if (!text) return null;

  try {
    const url = new URL(text);

    return url.protocol === "https:" || url.protocol === "http:" ? null : "template.errors.url";
  } catch {
    return "template.errors.url";
  }
}

// ---------- §4.2 log ----------
export interface IssuedReport {
  id: string;
  serial_no: string;
  report_key: string;
  title?: string | null;
  title_ar?: string | null;
  format?: string | null;
  status: "valid" | "revoked" | string;
  issued_at: string;
  issued_by_name?: string | null;
  row_count?: number | null;
  content_sha256?: string | null;
  verify_code?: string | null;
  verify_url?: string | null;
  revoked_at?: string | null;
  revoke_reason?: string | null;
  params?: Record<string, unknown> | null;
  stamp?: Record<string, unknown> | null;
}

export function reportTitle(report: { title?: string | null; title_ar?: string | null }, language: string): string | null {
  return (language.startsWith("ar") ? report.title_ar || report.title : report.title || report.title_ar) || null;
}

/*
 * The filters a report was issued with, as
 * label → value (dates and branch only — never
 * internal ids).
 */
export function paramEntries(params: Record<string, unknown> | null | undefined): [string, string][] {
  if (!params) return [];

  return Object.entries(params)
    .filter(([key, value]) => ["from", "to", "as_of", "lang", "format"].includes(key) && (typeof value === "string" || typeof value === "number"))
    .map(([key, value]) => [key, String(value)]);
}
