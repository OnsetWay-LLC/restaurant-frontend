/*
 * ==========================================
 * QUALITY — PAGE RULES (no requests) — K4_QLT
 * ==========================================
 */
export type Tone = "success" | "warning" | "danger" | "info" | "neutral";

export type Severity = "info" | "warning" | "critical";

export function severityTone(severity: string | null | undefined): Tone {
  if (severity === "critical") return "danger";
  if (severity === "warning") return "warning";

  return "info";
}

/*
 * critical > warning > info, then the newest.
 */
export function bySeverity<T extends { severity?: string | null; created_at?: string | null }>(rows: readonly T[]): T[] {
  const rank = (value: string | null | undefined) => (value === "critical" ? 0 : value === "warning" ? 1 : 2);

  return [...rows].sort((a, b) => rank(a.severity) - rank(b.severity) || String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
}

/*
 * Waste logs and staff meals share the cycle:
 * pending_approval → approved | rejected;
 * approved → voided (a reversing movement).
 */
export function approvalTone(status: string | null | undefined): Tone {
  if (status === "approved") return "success";
  if (status === "pending_approval") return "warning";
  if (status === "rejected" || status === "voided") return "danger";

  return "neutral";
}

export type ApprovalAction = "approve" | "reject" | "void";

export function approvalActions(status: string, perms: { approve: boolean; void: boolean }): ApprovalAction[] {
  if (status === "pending_approval") return perms.approve ? ["approve", "reject"] : [];
  if (status === "approved") return perms.void ? ["void"] : [];

  return [];
}

// ---------- holds & recalls (§5) ----------
export type HoldAction = "release" | "escalate" | "close";

/*
 * A hold can be released, escalated to a
 * recall or closed; a recall is only closed
 * (the batch stays blocked).
 */
export function holdActions(hold: { kind: string; status: string }, perms: { release: boolean; escalate: boolean; close: boolean }): HoldAction[] {
  if (hold.status !== "active" && hold.status !== "open") return [];

  const out: HoldAction[] = [];

  if (hold.kind === "hold") {
    if (perms.release) out.push("release");
    if (perms.escalate) out.push("escalate");
  }

  if (perms.close) out.push("close");

  return out;
}

// ---------- complaints (§7) ----------
export type ComplaintAction = "investigate" | "close";

export function complaintActions(status: string, canResolve: boolean): ComplaintAction[] {
  if (!canResolve) return [];
  if (status === "open") return ["investigate", "close"];
  if (status === "investigating") return ["close"];

  return [];
}

/*
 * A critical complaint is closed only with the
 * corrective action written down.
 */
export function closeNoteRequired(severity: string | null | undefined): boolean {
  return severity === "critical";
}

// ---------- recipe compliance (§8) ----------
export interface ComplianceLine {
  itemId: string;
  actual: string;
  expected: string;
  tolerance: string;
}

export function complianceProblem(lines: readonly ComplianceLine[], appearance: string, steps: string): "nothing" | "line" | null {
  const filled = lines.filter((line) => line.itemId || line.actual.trim());

  if (filled.some((line) => !line.itemId || !/^\d+([.,]\d+)?$/.test(line.actual.trim()))) return "line";
  if (!filled.length && !appearance && !steps) return "nothing";

  return null;
}

export function complianceLines(lines: readonly ComplianceLine[]): Record<string, unknown>[] {
  const num = (text: string) => Number(text.trim().replace(",", "."));

  return lines
    .filter((line) => line.itemId && line.actual.trim())
    .map((line) => ({
      inventory_item_id: line.itemId,
      actual_qty: num(line.actual),
      ...(line.expected.trim() ? { expected_qty: num(line.expected) } : {}),
      ...(line.tolerance.trim() ? { tolerance_qty: num(line.tolerance) } : {}),
    }));
}

export function scoreTone(score: number | string | null | undefined, threshold = 80): Tone {
  const value = Number(score);

  if (!Number.isFinite(value)) return "neutral";

  return value >= threshold ? "success" : value >= threshold - 15 ? "warning" : "danger";
}

// ---------- segregation of duties (§10) ----------
/*
 * A reason is required when a rule is turned
 * off or a branch exemption is added.
 */
export function segregationReasonNeeded(before: { is_enabled: boolean; exempt_branch_ids: readonly string[] }, next: { is_enabled: boolean; exempt_branch_ids: readonly string[] }): boolean {
  if (before.is_enabled && !next.is_enabled) return true;

  return next.exempt_branch_ids.some((id) => !before.exempt_branch_ids.includes(id));
}

// ---------- cost allocation (§9) ----------
export const ALLOCATION_KEYS = ["waste", "unexplained_variance", "staff_meals", "hospitality", "complimentary", "production_loss"] as const;

/*
 * The range is limited to 93 days.
 */
export function rangeProblem(from: string, to: string): "order" | "tooLong" | null {
  if (!from || !to) return null;
  if (to < from) return "order";

  const days = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000;

  return days > 93 ? "tooLong" : null;
}

/*
 * The screen a drilldown opens for a cost
 * category (same branch and dates).
 */
export function drilldownTab(key: string): { path: string; tab?: string } | null {
  if (key === "waste") return { path: "/quality/waste" };
  if (key === "unexplained_variance") return { path: "/quality/variance" };
  if (key === "staff_meals" || key === "hospitality" || key === "complimentary") return { path: "/quality/staff-meals" };
  if (key === "production_loss") return { path: "/production/orders" };

  return null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/*
 * The link a cost category opens: its screen
 * with the same branch and dates in the query
 * (and the meal kind for meals).
 */
export function drilldownHref(key: string, filters: { branch: string; from: string; to: string }): string | null {
  const target = drilldownTab(key);

  if (!target) return null;

  const params = new URLSearchParams();

  if (filters.branch) params.set("branch", filters.branch);
  if (DAY.test(filters.from)) params.set("from", filters.from);
  if (DAY.test(filters.to)) params.set("to", filters.to);
  if (key === "staff_meals") params.set("kind", "staff_meal");
  if (key === "hospitality" || key === "complimentary") params.set("kind", key);

  const query = params.toString();

  return query ? `${target.path}?${query}` : target.path;
}

/*
 * What a drilldown link put in the URL:
 * `branch`, `from`, `to` (and `kind`). Bad
 * dates are dropped.
 */
export function drilldownFilters(params: URLSearchParams): { branch_id?: string; from?: string; to?: string; kind?: string } {
  const out: { branch_id?: string; from?: string; to?: string; kind?: string } = {};
  const branch = params.get("branch")?.trim();
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const kind = params.get("kind") ?? "";

  if (branch) out.branch_id = branch;
  if (DAY.test(from)) out.from = from;
  if (DAY.test(to)) out.to = to;
  if (kind === "staff_meal" || kind === "hospitality" || kind === "complimentary") out.kind = kind;

  return out;
}

// ---------- HACCP (§3) ----------
export function limitsProblem(min: string, max: string): "none" | "order" | null {
  if (!min.trim() && !max.trim()) return "none";
  if (min.trim() && max.trim() && Number(min.replace(",", ".")) > Number(max.replace(",", "."))) return "order";

  return null;
}

/*
 * A reading outside the point's limits (the
 * server decides; this is the hint while
 * typing).
 */
export function readingBreach(reading: string, point: { min_temp?: string | number | null; max_temp?: string | number | null }): boolean {
  const value = Number(reading.replace(",", "."));

  if (!reading.trim() || !Number.isFinite(value)) return false;
  if (point.min_temp !== null && point.min_temp !== undefined && point.min_temp !== "" && value < Number(point.min_temp)) return true;

  return point.max_temp !== null && point.max_temp !== undefined && point.max_temp !== "" && value > Number(point.max_temp);
}

/*
 * A name the server may send as text or per
 * language ({ ar, en, … }): the reader's
 * language, then Arabic, then English, then any.
 * Never an object (React can't show one).
 */
export function nameText(value: unknown, language: string): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number") return String(value);

  if (value && typeof value === "object" && !Array.isArray(value)) {
    const names = value as Record<string, unknown>;
    const pick = [language, language.split("-")[0], "ar", "en", ...Object.keys(names)].map((key) => (key ? names[key] : undefined)).find((entry) => typeof entry === "string" && entry.trim());

    return typeof pick === "string" ? pick.trim() : null;
  }

  return null;
}

