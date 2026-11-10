/*
 * ==========================================
 * KPI DASHBOARD — PURE LOGIC (W5 §2)
 * ==========================================
 *
 * Amounts are per currency (branches may use
 * different ones) and never added across
 * currencies.
 */
export const DSH = {
  view: "dashboard.view",
  operations: "dashboard.operations.view",
} as const;

export const RANGE_PRESETS = ["today", "7d", "30d", "month"] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number];

export interface SalesTotal {
  currency_code: string;
  invoices: number;
  subtotal: string;
  discount_total: string;
  service_charge: string;
  sales_tax: string;
  tip_total: string;
  gross_sales: string;
  refunds_total: string;
  refunds_count: number;
  net_sales: string;
  avg_ticket: string;
}

export interface SalesDay {
  currency_code: string;
  business_date: string;
  invoices: number;
  gross_sales: string;
}

export interface Sales {
  totals: SalesTotal[];
  by_day: SalesDay[];
}

export interface Orders {
  total: number;
  by_status: Record<string, number>;
  by_type: Record<string, number>;
  open_now: number;
}

export interface TopItem {
  item_id: string;
  name: string;
  currency_code: string;
  quantity: number | string;
  revenue: string;
}

export interface PaymentMix {
  currency_code: string;
  method: string;
  payments: number;
  amount: string;
  share_percent: number | string;
}

export interface BranchRow {
  branch_id: string;
  code: string;
  name: string;
  currency_code: string;
  invoices: number;
  gross_sales: string;
  avg_ticket: string;
  refunds_total: string;
  net_sales: string;
}

export interface CashVariance {
  totals: { currency_code: string; sessions: number; flagged: number; net_variance: string; shortage: string; overage: string }[];
  flagged_sessions: unknown[];
}

export interface LowStock {
  total: number;
  items: { item_id: string; sku: string; name: string; branch_id: string; branch_name: string; current_qty: string | number; reorder_level: string | number; triggered_at: string }[];
}

export interface PendingApprovals {
  total: number;
  items: { type: "cash_movement" | "stock_transfer" | "payroll_run" | "journal_entry" | string; count: number }[];
}

export interface DashboardSummary {
  sales: Sales;
  orders: Orders;
  topItems: TopItem[];
  paymentsMix: PaymentMix[];
  branchComparison: BranchRow[];
  cashVariance: CashVariance | null;
  lowStock: LowStock | null;
  pendingApprovals: PendingApprovals | null;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function dayOf(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/*
 * Query for a preset. "today" sends nothing:
 * the server then uses today in each branch's
 * own time zone.
 */
export function rangeParams(preset: RangePreset, now: Date): { from?: string; to?: string } {
  if (preset === "today") return {};

  const to = dayOf(now);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (preset === "month") start.setDate(1);
  else start.setDate(start.getDate() - (preset === "7d" ? 6 : 29));

  return { from: dayOf(start), to };
}

function arr<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function obj(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function pick(box: Record<string, unknown>, ...keys: string[]): unknown {
  for (const key of keys) if (box[key] !== undefined) return box[key];

  return undefined;
}

/*
 * /dashboard/summary carries every section in
 * one reply; operations sections are null for
 * someone without dashboard.operations.view.
 * Section names follow the separate routes
 * (snake or camel case both read).
 */
export function toSummary(data: unknown): DashboardSummary {
  const box = obj(data) ?? {};
  const sales = obj(pick(box, "sales")) ?? {};
  const orders = obj(pick(box, "orders")) ?? {};
  const optional = <T>(value: unknown, fallback: (raw: Record<string, unknown>) => T): T | null => {
    const raw = obj(value);

    return raw ? fallback(raw) : null;
  };

  return {
    sales: { totals: arr(sales.totals), by_day: arr(sales.by_day) },
    orders: {
      total: Number(orders.total ?? 0) || 0,
      by_status: (obj(orders.by_status) ?? {}) as Record<string, number>,
      by_type: (obj(orders.by_type) ?? {}) as Record<string, number>,
      open_now: Number(orders.open_now ?? 0) || 0,
    },
    topItems: arr(pick(box, "top_items", "topItems")),
    paymentsMix: arr(pick(box, "payments_mix", "paymentsMix")),
    branchComparison: arr(pick(box, "branch_comparison", "branchComparison")),
    cashVariance: optional(pick(box, "cash_variance", "cashVariance"), (raw) => ({ totals: arr(raw.totals), flagged_sessions: arr(raw.flagged_sessions) })),
    lowStock: optional(pick(box, "low_stock", "lowStock"), (raw) => ({ total: Number(raw.total ?? 0) || 0, items: arr(raw.items) })),
    pendingApprovals: optional(pick(box, "pending_approvals", "pendingApprovals"), (raw) => ({ total: Number(raw.total ?? 0) || 0, items: arr(raw.items) })),
  };
}

export function num(value: unknown): number {
  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : 0;
}

/*
 * Rows of one currency, with each value as a
 * share of the biggest (for the bars).
 */
export function withShare<T>(rows: readonly T[], value: (row: T) => unknown): { row: T; share: number }[] {
  const max = Math.max(0, ...rows.map((row) => num(value(row))));

  return rows.map((row) => ({ row, share: max > 0 ? Math.max(0, num(value(row))) / max : 0 }));
}

export function currencies<T extends { currency_code: string }>(rows: readonly T[]): string[] {
  return Array.from(new Set(rows.map((row) => row.currency_code).filter(Boolean)));
}

export function byCurrency<T extends { currency_code: string }>(rows: readonly T[], currency: string): T[] {
  return rows.filter((row) => row.currency_code === currency);
}

/*
 * Status → count, biggest first, no zeros.
 */
export function countEntries(map: Record<string, number>): [string, number][] {
  return Object.entries(map)
    .map(([key, value]): [string, number] => [key, num(value)])
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1]);
}
