import {
  box,
  nameOf,
  num,
  str,
  type Box,
} from "../platform-orders/po-logic";

/*
 * ==========================================
 * SETTLEMENT WITH THE PLATFORMS — pure logic
 * (D1_DLV §6–§7)
 * ==========================================
 *
 * Statements, reconciliation, disputes,
 * cycles, payouts and reports. Only the field
 * names are in the contract; every reader
 * accepts the likely variants.
 */
export function listOf(data: unknown): Box[] {
  if (Array.isArray(data)) return data.map(box);

  const outer = box(data);

  for (const key of ["items", "rows", "data", "lines", "results"]) {
    if (Array.isArray(outer[key])) return (outer[key] as unknown[]).map(box);
  }

  return [];
}

export const totalOf = (data: unknown, fallback: number) => num(box(data).total) ?? num(box(box(data).meta).total) ?? fallback;

const refOf = (row: Box, ...keys: string[]) => {
  for (const key of keys) {
    const value = str(row[key]);

    if (value) return value;
  }

  return null;
};

// ---------- statements ----------
export interface Statement {
  id: string;
  number: string | null;
  providerId: string | null;
  providerName: string | null;
  branchName: string | null;
  periodFrom: string | null;
  periodTo: string | null;
  status: string;
  declaredPayout: string | null;
  computedPayout: string | null;
  linesCount: number | null;
}

export function mapStatement(raw: unknown): Statement {
  const row = box(raw);

  return {
    id: String(row.id ?? ""),
    number: refOf(row, "statement_no", "number", "reference"),
    providerId: str(row.provider_id),
    providerName: nameOf(row, "provider"),
    branchName: nameOf(row, "branch"),
    periodFrom: str(row.period_from),
    periodTo: str(row.period_to),
    status: str(row.status) ?? "imported",
    declaredPayout: str(row.declared_payout),
    computedPayout: refOf(row, "computed_payout", "net_payout", "total_net", "lines_net_total"),
    linesCount: num(row.lines_count) ?? num(row.line_count),
  };
}

export const canVoidStatement = (statement: Statement) => statement.status !== "void" && statement.status !== "voided" && statement.status !== "reconciled";
export const canReconcileStatement = (statement: Statement) => statement.status !== "void" && statement.status !== "voided";

export interface StatementLine {
  key: string;
  orderRef: string | null;
  date: string | null;
  gross: string | null;
  commission: string | null;
  tax: string | null;
  net: string | null;
  status: string | null;
}

export function mapStatementLine(raw: unknown, index: number): StatementLine {
  const row = box(raw);

  return {
    key: String(row.id ?? index),
    orderRef: refOf(row, "provider_order_id", "external_order_id", "order_ref"),
    date: refOf(row, "order_date", "placed_at", "date"),
    gross: refOf(row, "gross_amount", "gross", "order_total"),
    commission: refOf(row, "commission_amount", "commission"),
    tax: refOf(row, "commission_tax", "tax_amount", "tax"),
    net: refOf(row, "net_amount", "net_payout", "net"),
    status: refOf(row, "match_status", "status"),
  };
}

/*
 * The CSV goes inside the JSON body: 1 MB at
 * most (D1 §9).
 */
export const CSV_LIMIT_BYTES = 1024 * 1024;

export const csvTooLarge = (text: string) => new TextEncoder().encode(text).length > CSV_LIMIT_BYTES;

// ---------- statement templates ----------
/*
 * The statement's columns the importer knows
 * (assumed: the contract only says
 * `column_map`).
 */
export const TEMPLATE_FIELDS = ["provider_order_id", "order_date", "gross_amount", "commission_amount", "commission_tax", "promo_share", "net_amount", "status"] as const;

export interface Template {
  id: string;
  providerId: string | null;
  providerName: string | null;
  name: string;
  isDefault: boolean;
  columnMap: Record<string, string>;
}

export function mapTemplate(raw: unknown): Template {
  const row = box(raw);
  const map = box(row.column_map);

  return {
    id: String(row.id ?? ""),
    providerId: str(row.provider_id),
    providerName: nameOf(row, "provider"),
    name: str(row.name) ?? "—",
    isDefault: row.is_default === true,
    columnMap: Object.fromEntries(Object.entries(map).map(([key, value]) => [key, String(value ?? "")])),
  };
}

export function columnMapBody(values: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
}

// ---------- reconciliation ----------
export const DIFF_TYPES = [
  "commission_variance",
  "missing_in_statement",
  "missing_in_system",
  "amount_mismatch",
  "tax_variance",
  "promo_variance",
  "post_delivery_cancel",
] as const;

export const RECON_STATUSES = ["open", "escalated", "resolved"] as const;

export const RESOLUTIONS = ["accept_platform", "accept_system", "write_off", "corrected", "disputed"] as const;

export interface ReconItem {
  id: string;
  type: string;
  status: string;
  orderRef: string | null;
  statementRef: string | null;
  providerName: string | null;
  expected: string | null;
  actual: string | null;
  difference: string | null;
  note: string | null;
  createdAt: string | null;
}

export function mapReconItem(raw: unknown): ReconItem {
  const row = box(raw);

  return {
    id: String(row.id ?? ""),
    type: refOf(row, "type", "diff_type") ?? "other",
    status: str(row.status) ?? "open",
    orderRef: refOf(row, "provider_order_id", "external_order_id", "order_ref"),
    statementRef: refOf(row, "statement_no", "statement_ref"),
    providerName: nameOf(row, "provider"),
    expected: refOf(row, "expected_amount", "system_amount", "expected"),
    actual: refOf(row, "actual_amount", "statement_amount", "actual"),
    difference: refOf(row, "difference", "variance", "diff_amount"),
    note: refOf(row, "resolution_note", "note"),
    createdAt: str(row.created_at),
  };
}

export const reconOpen = (item: ReconItem) => item.status === "open" || item.status === "escalated";

/*
 * `recon/summary`: counts and amounts per
 * type, as an array or an object keyed by
 * type.
 */
export function reconSummaryRows(data: unknown): { type: string; count: number; amount: string | null }[] {
  const outer = box(data);
  const raw = outer.by_type ?? outer.types ?? outer.items ?? data;

  if (Array.isArray(raw)) {
    return raw.map((entry) => {
      const row = box(entry);

      return { type: refOf(row, "type", "diff_type") ?? "other", count: num(row.count) ?? num(row.open_count) ?? 0, amount: refOf(row, "amount", "total", "difference") };
    });
  }

  return Object.entries(box(raw))
    .filter(([, value]) => value && typeof value === "object")
    .map(([type, value]) => ({ type, count: num(box(value).count) ?? 0, amount: refOf(box(value), "amount", "total") }));
}

// ---------- disputes ----------
export const DISPUTE_FLOW = ["open", "submitted", "under_review"] as const;
export const DISPUTE_DECISIONS = ["won", "partially_won", "lost"] as const;

export interface Dispute {
  id: string;
  number: string | null;
  providerName: string | null;
  orderRef: string | null;
  amount: string | null;
  reason: string | null;
  status: string;
  decision: string | null;
  decidedBySelf: boolean;
  createdAt: string | null;
}

export function mapDispute(raw: unknown): Dispute {
  const row = box(raw);

  return {
    id: String(row.id ?? ""),
    number: refOf(row, "dispute_no", "number", "reference"),
    providerName: nameOf(row, "provider"),
    orderRef: refOf(row, "provider_order_id", "external_order_id", "order_ref"),
    amount: refOf(row, "amount", "claimed_amount"),
    reason: str(row.reason),
    status: str(row.status) ?? "open",
    decision: str(row.decision),
    decidedBySelf: row.requested_by_me === true,
    createdAt: str(row.created_at),
  };
}

export function disputeNext(dispute: Dispute): string[] {
  const at = DISPUTE_FLOW.indexOf(dispute.status as (typeof DISPUTE_FLOW)[number]);

  return at < 0 ? [] : DISPUTE_FLOW.slice(at + 1);
}

export const disputeDecidable = (dispute: Dispute) => dispute.status === "submitted" || dispute.status === "under_review" || dispute.status === "pending_approval";

// ---------- cycles ----------
export interface Cycle {
  id: string;
  label: string | null;
  providerName: string | null;
  periodFrom: string | null;
  periodTo: string | null;
  status: string;
  expected: string | null;
  received: string | null;
  residual: string | null;
}

export function mapCycle(raw: unknown): Cycle {
  const row = box(raw);

  return {
    id: String(row.id ?? ""),
    label: refOf(row, "cycle_no", "number", "name", "label"),
    providerName: nameOf(row, "provider"),
    periodFrom: refOf(row, "period_from", "starts_on", "from"),
    periodTo: refOf(row, "period_to", "ends_on", "to"),
    status: str(row.status) ?? "open",
    expected: refOf(row, "expected_net", "expected_amount", "expected_net_payout"),
    received: refOf(row, "received_amount", "allocated_amount", "paid_amount"),
    residual: refOf(row, "residual", "residual_amount", "variance"),
  };
}

export function cycleActions(cycle: Cycle, can: { post: boolean; close: boolean }) {
  const residual = Number(cycle.residual ?? 0);

  return {
    post: can.post && (cycle.status === "open" || cycle.status === "ready"),
    reverse: can.post && cycle.status === "posted",
    classify: can.post && cycle.status === "posted" && Number.isFinite(residual) && residual !== 0,
    close: can.close && cycle.status === "posted",
  };
}

export interface CheckItem {
  key: string;
  ok: boolean;
  count: number | null;
}

/*
 * `checklist`: [{key, ok, count}] or
 * {key: bool | {ok, count}}.
 */
export function checklistOf(data: unknown): CheckItem[] {
  const outer = box(data);
  const raw = outer.items ?? outer.checks ?? data;

  if (Array.isArray(raw)) {
    return raw.map((entry, index) => {
      const row = box(entry);

      return { key: refOf(row, "key", "code", "check") ?? String(index), ok: row.ok === true || row.passed === true || row.done === true, count: num(row.count) };
    });
  }

  return Object.entries(box(raw))
    .filter(([key]) => key !== "ready" && key !== "can_close")
    .map(([key, value]) => (typeof value === "boolean" ? { key, ok: value, count: null } : { key, ok: box(value).ok === true, count: num(box(value).count) }));
}

// ---------- payouts ----------
export interface Allocation {
  id: string;
  cycleLabel: string | null;
  amount: string | null;
  voided: boolean;
}

export interface Payout {
  id: string;
  providerName: string | null;
  amount: string | null;
  allocated: string | null;
  remaining: string | null;
  receivedAt: string | null;
  allocations: Allocation[];
}

export function mapPayout(raw: unknown): Payout {
  const row = box(raw);
  const allocations = Array.isArray(row.allocations) ? row.allocations : [];

  return {
    id: String(row.id ?? ""),
    providerName: nameOf(row, "provider"),
    amount: str(row.amount),
    allocated: refOf(row, "allocated_amount", "allocated"),
    remaining: refOf(row, "unallocated_amount", "remaining", "unallocated"),
    receivedAt: refOf(row, "received_at", "paid_at", "created_at"),
    allocations: allocations.map((entry) => {
      const allocation = box(entry);

      return {
        id: String(allocation.id ?? ""),
        cycleLabel: refOf(allocation, "cycle_no", "cycle_label", "cycle_name") ?? nameOf(allocation, "cycle"),
        amount: str(allocation.amount),
        voided: Boolean(allocation.voided_at ?? allocation.voided) || allocation.status === "void",
      };
    }),
  };
}

const AMOUNT = /^\d+(\.\d{1,4})?$/;

export const amountOk = (value: string) => AMOUNT.test(value.trim()) && Number(value) > 0;

// ---------- generic tables (reports, previews) ----------
/*
 * Columns for a free-shape table: every
 * scalar key of the rows, without ids.
 */
export function columnsOf(rows: Box[]): string[] {
  const keys: string[] = [];

  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (keys.includes(key) || key === "id" || key.endsWith("_id") || key.endsWith("_ids")) continue;
      if (value !== null && typeof value === "object") continue;

      keys.push(key);
    }
  }

  return keys;
}

export type CellKind = "money" | "count" | "date" | "bool" | "text";

const MONEY_KEY = /(amount|total|net|gross|commission|tax|fee|payout|balance|variance|difference|residual|share|value|due|paid|received)/;
const DATE_KEY = /(_at|_on|date|from|to)$/;

export function cellKind(key: string, value: unknown): CellKind {
  if (typeof value === "boolean") return "bool";
  if (DATE_KEY.test(key) && typeof value === "string" && !Number.isNaN(Date.parse(value))) return "date";
  if (MONEY_KEY.test(key) && value !== null && value !== "" && Number.isFinite(Number(value))) return "money";
  if (typeof value === "number" || (typeof value === "string" && /^-?\d+$/.test(value))) return "count";

  return "text";
}

/*
 * "on_time_rate" → "On time rate": the
 * fallback label when no text exists.
 */
export function humanize(key: string): string {
  const words = key.replace(/[_.-]+/g, " ").trim();

  return words ? words[0]!.toUpperCase() + words.slice(1) : key;
}

/*
 * Report replies: a table (`rows`/`items` or
 * an array) plus scalar totals.
 */
export function reportOf(data: unknown): { rows: Box[]; totals: [string, unknown][] } {
  const rows = listOf(data);
  const outer = Array.isArray(data) ? {} : box(data);
  const totalsBox = box(outer.totals ?? outer.summary);
  const scalars = Object.entries(Object.keys(totalsBox).length ? totalsBox : outer).filter(
    ([key, value]) => (value === null || typeof value !== "object") && key !== "id" && !key.endsWith("_id") && key !== "total" && key !== "page" && key !== "limit",
  );

  return { rows, totals: scalars };
}

// ---------- ops settings ----------
export type SettingValue = string | number | boolean | null;

/*
 * Only the scalar settings are editable here;
 * anything nested is kept as is.
 */
export function editableSettings(data: unknown): [string, SettingValue][] {
  return Object.entries(box(data)).filter(
    ([key, value]) => key !== "id" && !key.endsWith("_id") && key !== "updated_at" && key !== "created_at" && (value === null || ["string", "number", "boolean"].includes(typeof value)),
  ) as [string, SettingValue][];
}

/*
 * Only what changed, with numbers kept as
 * numbers.
 */
export function settingsPatch(before: [string, SettingValue][], edited: Record<string, string | boolean>): Record<string, SettingValue> {
  const patch: Record<string, SettingValue> = {};

  for (const [key, original] of before) {
    if (!(key in edited)) continue;

    const next = edited[key]!;

    if (typeof original === "boolean") {
      if (next !== original) patch[key] = Boolean(next);
      continue;
    }

    const text = String(next).trim();

    if (typeof original === "number") {
      if (text !== "" && Number(text) !== original && Number.isFinite(Number(text))) patch[key] = Number(text);
      continue;
    }

    if (text !== String(original ?? "")) patch[key] = text === "" ? null : text;
  }

  return patch;
}

// ---------- holidays / tax ----------
export interface Holiday {
  date: string;
  name: string;
}

export function holidaysOf(data: unknown): Holiday[] {
  return listOf(Array.isArray(box(data).holidays) ? box(data).holidays : data)
    .map((row) => ({ date: str(row.date) ?? str(row.holiday_date) ?? "", name: str(row.name) ?? str(row.label) ?? "" }))
    .filter((row) => row.date);
}

export const TAX_ROLES = ["agent", "principal"] as const;

export interface TaxInvoice {
  id: string;
  number: string | null;
  providerName: string | null;
  orderRef: string | null;
  amount: string | null;
  status: string;
  issuedAt: string | null;
}

export function mapTaxInvoice(raw: unknown): TaxInvoice {
  const row = box(raw);

  return {
    id: String(row.id ?? ""),
    number: refOf(row, "invoice_no", "number", "reference"),
    providerName: nameOf(row, "provider"),
    orderRef: refOf(row, "provider_order_id", "external_order_id"),
    amount: refOf(row, "total", "amount", "tax_amount"),
    status: str(row.status) ?? "pending",
    issuedAt: refOf(row, "issued_at", "created_at"),
  };
}

export const TAX_RESULTS = ["accepted", "rejected"] as const;
