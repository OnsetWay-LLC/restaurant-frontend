import {
  fromUnits,
  toUnits,
} from "../../../lib/money";

/*
 * ==========================================
 * DRIVER CASH — pure logic (D1_DLV §4)
 * ==========================================
 *
 * The float a driver takes out, the cash he
 * collects, and the end-of-day settlement
 * (one journal entry each). Amounts are text
 * with 4 decimals; sums never go through
 * floats.
 */
type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});

const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));

export function rowsOf(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;

  const root = box(data);

  for (const key of ["items", "data", "rows"]) {
    if (Array.isArray(root[key])) return root[key] as unknown[];
  }

  return [];
}

export interface DriverPosition {
  float: string | null;
  collected: string | null;
  handedOver: string | null;
  expected: string | null;
  openOrders: number | null;
}

export function mapPosition(data: unknown): DriverPosition {
  const row = box(data);
  const orders = row.open_orders ?? row.orders_count ?? row.undelivered_orders;

  return {
    float: text(row.float_balance ?? row.float_issued ?? row.float ?? row.float_amount),
    collected: text(row.cash_collected ?? row.collected),
    handedOver: text(row.handed_over ?? row.handovers ?? row.handed_over_total),
    expected: text(row.expected_cash ?? row.expected ?? row.expected_amount ?? row.balance ?? row.outstanding),
    openOrders: orders === undefined || orders === null ? null : Number(orders),
  };
}

export type SettlementStatus = "posted" | "reversed" | "pending" | "other";

export interface Settlement {
  id: string;
  number: string | null;
  driverName: string;
  branchName: string | null;
  expected: string | null;
  handedOver: string | null;
  variance: string | null;
  status: SettlementStatus;
  reason: string | null;
  posted: boolean;
  createdAt: string | null;
  createdBy: string | null;
  reversalReason: string | null;
}

function statusOf(row: Box): SettlementStatus {
  const raw = String(row.status ?? "").toLowerCase();

  if (raw === "reversed" || row.reversed_at) return "reversed";
  if (raw === "posted" || raw === "settled" || raw === "completed" || raw === "closed") return "posted";
  if (raw === "pending" || raw === "draft") return "pending";

  return row.journal_entry_id ? "posted" : "other";
}

export function mapSettlement(raw: unknown): Settlement {
  const row = box(raw);
  const driver = box(row.driver);
  const branch = box(row.branch);
  const expected = text(row.expected_amount ?? row.expected ?? row.expected_cash);
  const handed = text(row.handed_over ?? row.handed_over_amount);
  const variance = text(row.variance ?? row.variance_amount) ?? varianceOf(expected, handed);

  return {
    id: String(row.id ?? ""),
    number: text(row.settlement_no ?? row.number ?? row.reference),
    driverName: String(row.driver_name ?? driver.name ?? ""),
    branchName: text(row.branch_name ?? branch.name),
    expected,
    handedOver: handed,
    variance,
    status: statusOf(row),
    reason: text(row.reason ?? row.variance_reason),
    posted: Boolean(row.journal_entry_id ?? row.journal_entry),
    createdAt: text(row.created_at ?? row.settled_at),
    createdBy: text(row.created_by_name ?? row.settled_by_name),
    reversalReason: text(row.reversal_reason ?? row.reverse_reason),
  };
}

/*
 * handed over − expected (positive = more
 * cash than expected). null when either is
 * missing.
 */
export function varianceOf(expected: string | null | undefined, handedOver: string | null | undefined): string | null {
  const a = toUnits(expected ?? null);
  const b = toUnits(handedOver ?? null);

  if (a === null || b === null) return null;

  return fromUnits(b - a);
}

export function varianceTone(variance: string | null): "none" | "short" | "over" {
  const units = toUnits(variance ?? null);

  if (units === null || units === 0n) return "none";

  return units < 0n ? "short" : "over";
}

const AMOUNT = /^\d+([.,]\d{1,4})?$/;

export const validAmount = (value: string) => AMOUNT.test(value.trim());

export const positiveAmount = (value: string) => validAmount(value) && (toUnits(value.trim()) ?? 0n) > 0n;

export const cleanAmount = (value: string) => value.trim().replace(",", ".");

/*
 * A settlement that doesn't match needs a
 * reason (the server may also refuse it above
 * the tolerance: DLV_VARIANCE_EXCEEDS_TOLERANCE).
 */
export function settlementProblems(values: { driverId: string; branchId: string; handedOver: string; reason: string }, expected: string | null): Partial<Record<"driverId" | "branchId" | "handedOver" | "reason", string>> {
  const problems: Partial<Record<"driverId" | "branchId" | "handedOver" | "reason", string>> = {};

  if (!values.driverId) problems.driverId = "driver";
  if (!values.branchId) problems.branchId = "branch";
  if (!validAmount(values.handedOver)) problems.handedOver = "amount";
  else if (varianceTone(varianceOf(expected, cleanAmount(values.handedOver))) !== "none" && !values.reason.trim()) problems.reason = "reason";

  return problems;
}
