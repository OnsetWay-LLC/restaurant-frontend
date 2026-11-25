/*
 * ==========================================
 * ACCOUNTING INTEGRITY CHECK — LOGIC
 * ==========================================
 *
 * GET /accounting/integrity-check (read-only,
 * acc.general-ledger.view). The overall ok is
 * every check ok; each check has ok, count
 * (the total), items (the first 50 only) and
 * a note, or an error when the check itself
 * failed (the others still run).
 */
export const CHECK_KEYS = [
  "unbalanced_entries",
  "unposted_values",
  "stock_value_vs_ledger",
  "party_balances",
  "grni",
  "goods_in_transit",
  "trial_balance",
] as const;

export type CheckKey = (typeof CHECK_KEYS)[number];

/*
 * disabled = GRNI (not enabled yet: always ok).
 * failed = the check itself couldn't run.
 */
export type CheckState = "ok" | "problem" | "failed" | "disabled";

export type CheckItem = Record<string, unknown>;

export interface IntegrityCheck {
  key: CheckKey;
  state: CheckState;
  count: number;
  items: CheckItem[];
  note: string | null;
  error: string | null;
  /*
   * count > items shown (the server sends the
   * first 50 only).
   */
  truncated: boolean;
}

export interface IntegrityReport {
  ok: boolean;
  checkedAt: string | null;
  checks: IntegrityCheck[];
  /*
   * Checks with a problem or that failed.
   */
  attention: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/*
 * Amounts come as strings ("12.5000") or
 * numbers: always a string for display.
 */
export function amountOf(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  return text(value);
}

function checkOf(key: CheckKey, raw: unknown): IntegrityCheck | null {
  if (!isRecord(raw)) return null;

  const items = Array.isArray(raw.items) ? raw.items.filter(isRecord) : [];
  const count = typeof raw.count === "number" && raw.count >= 0 ? raw.count : items.length;
  const error = text(raw.error);
  const ok = raw.ok === true;
  const state: CheckState = error ? "failed" : key === "grni" ? "disabled" : ok ? "ok" : "problem";

  return {
    key,
    state,
    count,
    items,
    note: text(raw.note),
    error,
    truncated: count > items.length && items.length > 0,
  };
}

/*
 * Known checks in the contract's order. A
 * key the screen doesn't know yet is left out
 * (it can't be explained); it still counts in
 * the server's overall ok.
 */
export function normalizeIntegrityReport(raw: unknown): IntegrityReport {
  const body = isRecord(raw) ? raw : {};
  const source = isRecord(body.checks) ? body.checks : {};
  const checks = CHECK_KEYS.map((key) => checkOf(key, source[key])).filter((check): check is IntegrityCheck => check !== null);
  const attention = checks.filter((check) => check.state === "problem" || check.state === "failed").length;
  const ok = typeof body.ok === "boolean" ? body.ok : attention === 0;

  return {
    ok,
    checkedAt: text(body.checked_at),
    checks,
    attention,
  };
}

/*
 * a − b, kept as text (4 decimals) so no
 * float error shows in a difference.
 */
export function differenceOf(a: unknown, b: unknown): string | null {
  const left = amountOf(a);
  const right = amountOf(b);

  if (left === null || right === null) return null;

  const value = Number(left) - Number(right);

  if (!Number.isFinite(value)) return null;

  return value.toFixed(4);
}

/*
 * accounts[] of the stock / transit checks:
 * "1301 — Inventory", a plain string, or an
 * object with code / name.
 */
export function accountLabels(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((entry) => {
      if (typeof entry === "string") return entry.trim();

      if (!isRecord(entry)) return "";

      return [text(entry.code) ?? text(entry.account_code), text(entry.name) ?? text(entry.account_name)].filter(Boolean).join(" — ");
    })
    .filter(Boolean);
}

export const UNPOSTED_KINDS = ["stock_movement", "sales_invoice"] as const;

export const MOVEMENT_TYPES = ["receive", "issue", "waste", "adjustment", "transfer", "count", "production", "supplier_return"] as const;

export function kindKey(value: unknown): (typeof UNPOSTED_KINDS)[number] | "other" {
  return UNPOSTED_KINDS.find((kind) => kind === value) ?? "other";
}

export function movementTypeKey(value: unknown): (typeof MOVEMENT_TYPES)[number] | "other" | null {
  if (!text(value)) return null;

  return MOVEMENT_TYPES.find((type) => type === value) ?? "other";
}

/*
 * Where an unposted value is opened — never
 * by showing its ID:
 * - a sales invoice → its page
 * - a stock movement → the stock ledger on
 *   that day (and type)
 */
export function unpostedHref(item: CheckItem): string | null {
  const kind = kindKey(item.kind);
  const id = text(item.ref_id);
  const date = text(item.date)?.slice(0, 10) ?? null;

  if (kind === "sales_invoice") return id ? `/sales/invoices/${id}` : null;

  if (kind === "stock_movement") {
    const params = new URLSearchParams();
    const type = movementTypeKey(item.movement_type);

    if (date) {
      params.set("from", date);
      params.set("to", date);
    }

    if (type && type !== "other") params.set("type", type);

    const query = params.toString();

    return `/inventory/ledger${query ? `?${query}` : ""}`;
  }

  return null;
}

export const stringOf = text;
