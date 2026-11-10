/*
 * ==========================================
 * CERTIFIED REPORT CHECK — PURE LOGIC
 * ==========================================
 *
 * W5 §4.3: GET /reports/verify/:code?h=<16..64
 * hex of the fingerprint> — public, no sign-in.
 * No issuer and no money figures are returned.
 */
export interface VerifyResult {
  valid: boolean;
  status: "valid" | "revoked" | string;
  serial_no: string | null;
  report_key: string | null;
  title: string | null;
  title_ar: string | null;
  format: string | null;
  issued_at: string | null;
  params: Record<string, unknown> | null;
  branch_id: string | null;
  row_count: number | null;
  content_sha256: string | null;
  hash_match: boolean | null;
  org_name: string | null;
  revoked_at: string | null;
}

/*
 * authentic   valid and the file's fingerprint
 *             matches (or none was given)
 * mismatch    the report exists, but this file
 *             was changed
 * revoked     withdrawn by the issuer
 * notFound    no report with this code
 */
export type Verdict = "authentic" | "unchecked" | "mismatch" | "revoked" | "notFound";

export function verdictOf(result: VerifyResult | null): Verdict {
  if (!result) return "notFound";
  if (result.status === "revoked") return "revoked";
  if (!result.valid) return "notFound";
  if (result.hash_match === false) return "mismatch";
  if (result.hash_match === true) return "authentic";

  return "unchecked";
}

export function verdictTone(verdict: Verdict): "success" | "warning" | "danger" {
  if (verdict === "authentic" || verdict === "unchecked") return "success";
  if (verdict === "mismatch") return "warning";

  return "danger";
}

/*
 * Only a plausible code goes to the server; the
 * hash part is kept only when it is 16..64 hex.
 */
export function cleanCode(code: string | undefined): string | null {
  const text = (code ?? "").trim();

  return /^[A-Za-z0-9_-]{4,128}$/.test(text) ? text : null;
}

export function cleanHash(hash: string | null): string | null {
  const text = (hash ?? "").trim().toLowerCase();

  return /^[0-9a-f]{16,64}$/.test(text) ? text : null;
}

export function titleOf(result: VerifyResult, language: string): string | null {
  return (language.startsWith("ar") ? result.title_ar || result.title : result.title || result.title_ar) || null;
}

/*
 * The period the report covers (from / to /
 * as of), nothing else from `params`.
 */
export function periodOf(params: Record<string, unknown> | null): { from?: string; to?: string; asOf?: string } {
  const text = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : undefined);

  return { from: text(params?.from), to: text(params?.to), asOf: text(params?.as_of) };
}
