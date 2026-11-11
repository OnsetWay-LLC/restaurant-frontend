/*
 * ==========================================
 * AUDIT LOG — PURE LOGIC (W5 §1)
 * ==========================================
 */
export const AUDIT_MODULES = ["SEC", "ACC", "INV", "HR", "POS", "APR", "SYS", "RPT", "CRM", "PUR", "ORG", "UOM", "NUM", "GLU", "NTF", "SAL", "DLV", "PAY", "MKT", "DIR", "GEO", "MAP"] as const;

export const AUDIT_SEVERITIES = ["info", "warning", "critical"] as const;

export type AuditSeverity = (typeof AUDIT_SEVERITIES)[number];

export const REDACTED = "[redacted]";

export const SEC_AUDIT = {
  view: "sec.audit.view",
  configure: "sec.audit.configure",
} as const;

export interface AuditEvent {
  id: string;
  occurred_at: string;
  module: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  actor_user_id: string | null;
  actor_name: string | null;
  branch_id: string | null;
  severity: AuditSeverity | string;
  source: string | null;
  before_data: unknown;
  after_data: unknown;
  details: Record<string, unknown> | null;
  ip: string | null;
}

export interface AuditPage {
  items: AuditEvent[];
  total: number;
  page: number;
  limit: number;
}

export interface RetentionPolicy {
  retention_days: number;
  log_sensitive_reads: boolean;
  extra_redact_keys: string[];
  last_purge_at: string | null;
}

/*
 * "security.roles.permissions.update" →
 * area "security", things ["roles",
 * "permissions"], verb "update". Words, never
 * ids (the server already strips them).
 */
export function describeAction(action: string): { area: string; things: string[]; verb: string } {
  const parts = action.split(".").filter(Boolean);

  if (parts.length === 0) return { area: "", things: [], verb: "" };
  if (parts.length === 1) return { area: parts[0] ?? "", things: [], verb: "" };

  const verb = parts[parts.length - 1] ?? "";
  const area = parts[0] ?? "";

  return { area, things: parts.slice(1, -1), verb };
}

/*
 * P3 §2: `from` / `to` must be real dates or
 * the server answers 422 INVALID_DATE. They
 * come from the URL, so a hand-typed value is
 * dropped instead of sent.
 */
export function auditDate(value: string | null | undefined): string | undefined {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;

  const [year, month, day] = value.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? value : undefined;
}

export function humanize(segment: string): string {
  const text = segment.replace(/[-_]+/g, " ").trim();

  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "";
}

export function severityTone(severity: string): "info" | "warning" | "error" {
  if (severity === "critical") return "error";
  if (severity === "warning") return "warning";

  return "info";
}

/*
 * One field before → after. Only the fields
 * that changed; a whole new / removed record
 * lists every field on its side.
 */
export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

export function changesOf(before: unknown, after: unknown): FieldChange[] {
  const a = asRecord(before);
  const b = asRecord(after);

  if (!a && !b) return [];

  const keys = Array.from(new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]));

  return keys
    .filter((key) => JSON.stringify(a?.[key] ?? null) !== JSON.stringify(b?.[key] ?? null))
    .map((key) => ({ field: key, before: a?.[key] ?? null, after: b?.[key] ?? null }));
}

/*
 * A value as text: hidden values say so, lists
 * are joined, objects are summarised.
 */
export type ValueKind = "empty" | "redacted" | "yes" | "no" | "text";

export function valueKind(value: unknown): { kind: ValueKind; text: string } {
  if (value === null || value === undefined || value === "") return { kind: "empty", text: "" };
  if (value === REDACTED) return { kind: "redacted", text: "" };
  if (value === true) return { kind: "yes", text: "" };
  if (value === false) return { kind: "no", text: "" };

  if (Array.isArray(value)) {
    if (value.length === 0) return { kind: "empty", text: "" };

    return { kind: "text", text: value.map((entry) => (typeof entry === "object" && entry !== null ? summarise(entry) : String(entry))).join("، ") };
  }

  if (typeof value === "object") return { kind: "text", text: summarise(value) };

  return { kind: "text", text: String(value) };
}

function summarise(value: object): string {
  const record = value as Record<string, unknown>;
  const label = record.name ?? record.code ?? record.title;

  if (typeof label === "string") return record.effect ? `${label} (${String(record.effect)})` : label;

  return Object.entries(record)
    .filter(([, entry]) => entry === null || typeof entry !== "object")
    .map(([key, entry]) => `${humanize(key)}: ${entry === REDACTED ? "•••" : String(entry)}`)
    .join(" · ");
}

/*
 * Permission changes on a role ("code:effect").
 */
export function permissionDeltas(details: Record<string, unknown> | null): { added: string[]; removed: string[] } {
  const list = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []);

  return { added: list(details?.permissions_added), removed: list(details?.permissions_removed) };
}

export function splitGrant(entry: string): { code: string; effect: string | null } {
  const at = entry.lastIndexOf(":");

  return at > 0 ? { code: entry.slice(0, at), effect: entry.slice(at + 1) } : { code: entry, effect: null };
}

// ---------- retention policy form ----------
export interface RetentionValues {
  days: string;
  logSensitiveReads: boolean;
  extraKeys: string;
}

export function retentionValues(policy: RetentionPolicy): RetentionValues {
  return {
    days: String(policy.retention_days),
    logSensitiveReads: policy.log_sensitive_reads,
    extraKeys: (policy.extra_redact_keys ?? []).join(", "),
  };
}

export function parseKeys(text: string): string[] {
  return Array.from(new Set(text.split(/[\s,،]+/).map((key) => key.trim()).filter(Boolean)));
}

export function retentionProblem(values: RetentionValues): string | null {
  const days = Number(values.days);

  if (!/^\d+$/.test(values.days.trim()) || days < 90 || days > 3650) return "audit.retention.daysRange";

  return null;
}

export function retentionBody(values: RetentionValues) {
  return {
    retention_days: Number(values.days),
    log_sensitive_reads: values.logSensitiveReads,
    extra_redact_keys: parseKeys(values.extraKeys),
  };
}
