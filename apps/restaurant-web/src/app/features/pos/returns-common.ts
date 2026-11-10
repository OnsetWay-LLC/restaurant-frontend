import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

/*
 * ==========================================
 * RETURNS — management (N4 RET)
 * ==========================================
 *
 * What a return did to stock and the drawer,
 * a retry when the stock part failed, the
 * returns report and the branch's return
 * rules. Queries live under ["pos", "ret", …].
 */
export const RET = {
  settingsManage: "ret.settings.manage",
  reportView: "ret.report.view",
  effectRetry: "ret.effect.retry",
} as const;

export type Disposition = "restock" | "waste" | "none";

export const DISPOSITIONS: readonly Disposition[] = ["restock", "waste", "none"];

export type StockStatus = "processing" | "done" | "partial" | "none" | "failed";

export interface ReturnEffects {
  refundNo: string | null;
  stockStatus: StockStatus;
  stockError: string | null;
  restockedCost: string;
  wasteCost: string;
  drawerCashOut: string;
  drawerExpectedAfter: string | null;
  drawerShortfall: boolean;
  lines: { lineId: string; name: string; quantity: string; disposition: Disposition; source: string; stockCost: string; note: string | null }[];
}

const box = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

const text = (value: unknown, fallback = ""): string => (typeof value === "string" ? value : typeof value === "number" ? String(value) : fallback);

const optional = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : typeof value === "number" ? String(value) : null);

const STOCK: readonly StockStatus[] = ["processing", "done", "partial", "none", "failed"];

export const readDisposition = (value: unknown): Disposition => (value === "waste" || value === "none" ? value : "restock");

export function effectsOf(data: unknown): ReturnEffects | null {
  const root = box(data);

  if (!root.effects && !root.lines) return null;

  const effects = box(root.effects);
  const status = text(effects.stock_status) as StockStatus;

  return {
    refundNo: optional(root.refund_no),
    stockStatus: STOCK.includes(status) ? status : "none",
    stockError: optional(effects.stock_error),
    restockedCost: text(effects.restocked_cost, "0"),
    wasteCost: text(effects.waste_cost, "0"),
    drawerCashOut: text(effects.drawer_cash_out, "0"),
    drawerExpectedAfter: optional(effects.drawer_expected_after),
    drawerShortfall: effects.drawer_shortfall === true,
    lines: (Array.isArray(root.lines) ? root.lines : []).map((raw) => {
      const line = box(raw);

      return {
        lineId: text(line.order_line_id),
        name: text(line.item_name),
        quantity: text(line.quantity, "0"),
        disposition: readDisposition(line.disposition),
        source: text(line.disposition_source, "default"),
        stockCost: text(line.stock_cost, "0"),
        note: optional(line.note),
      };
    }),
  };
}

/*
 * The retry is offered while stock didn't
 * fully come back.
 */
export const canRetryEffects = (effects: Pick<ReturnEffects, "stockStatus"> | null) => effects !== null && (effects.stockStatus === "failed" || effects.stockStatus === "partial");

// ---------- report ----------
export interface ReturnsReport {
  totals: { refunds: number; amount: string; cashOut: string; restockedCost: string; wasteCost: string; shortfalls: number };
  byMethod: { key: string; count: number; amount: string }[];
  byReason: { key: string; count: number; amount: string }[];
  byDisposition: { key: string; count: number; amount: string }[];
  topItems: { key: string; name: string; quantity: string; amount: string }[];
  stockStatus: { key: string; count: number }[];
}

function groups(value: unknown, keys: string[]): { key: string; count: number; amount: string }[] {
  return (Array.isArray(value) ? value : []).map((raw) => {
    const row = box(raw);
    const key = keys.map((name) => optional(row[name])).find(Boolean) ?? "other";

    return { key, count: Number(row.count ?? row.refunds ?? 0) || 0, amount: text(row.amount ?? row.total ?? row.cost, "0") };
  });
}

export function reportOf(data: unknown): ReturnsReport {
  const root = box(data);
  const totals = box(root.totals);

  return {
    totals: {
      refunds: Number(totals.refunds ?? 0) || 0,
      amount: text(totals.amount, "0"),
      cashOut: text(totals.cash_out, "0"),
      restockedCost: text(totals.restocked_cost, "0"),
      wasteCost: text(totals.waste_cost, "0"),
      shortfalls: Number(totals.shortfalls ?? 0) || 0,
    },
    byMethod: groups(root.by_method, ["method", "refund_method", "key"]),
    byReason: groups(root.by_reason, ["reason_code", "reason", "key"]),
    byDisposition: groups(root.by_disposition, ["disposition", "key"]),
    topItems: (Array.isArray(root.top_items) ? root.top_items : []).map((raw, index) => {
      const row = box(raw);

      return { key: optional(row.item_id) ?? `i${index}`, name: text(row.item_name ?? row.name), quantity: text(row.quantity ?? row.qty, "0"), amount: text(row.amount ?? row.total, "0") };
    }),
    stockStatus: (Array.isArray(root.stock_status) ? root.stock_status : []).map((raw) => {
      const row = box(raw);

      return { key: text(row.stock_status ?? row.status, "none"), count: Number(row.count ?? 0) || 0 };
    }),
  };
}

// ---------- settings ----------
export interface ReturnSettings {
  autoRestock: boolean;
  defaultDisposition: Disposition;
  wasteReasonCodes: string[];
  noneReasonCodes: string[];
  blockCashOverDrawer: boolean;
  isDefault: boolean;
}

const codes = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0) : []);

export function settingsOf(data: unknown): ReturnSettings {
  const root = box(data);

  return {
    autoRestock: root.auto_restock !== false,
    defaultDisposition: readDisposition(root.default_disposition),
    wasteReasonCodes: codes(root.waste_reason_codes),
    noneReasonCodes: codes(root.none_reason_codes),
    blockCashOverDrawer: root.block_cash_over_drawer === true,
    isDefault: root.is_default === true,
  };
}

/*
 * Only the fields that changed (all are
 * optional on PUT). A reason can't be both
 * "waste" and "no stock change".
 */
export function settingsBody(before: ReturnSettings, after: ReturnSettings): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, index) => value === b[index]);

  if (before.autoRestock !== after.autoRestock) body.auto_restock = after.autoRestock;
  if (before.defaultDisposition !== after.defaultDisposition) body.default_disposition = after.defaultDisposition;
  if (!same(before.wasteReasonCodes, after.wasteReasonCodes)) body.waste_reason_codes = after.wasteReasonCodes;
  if (!same(before.noneReasonCodes, after.noneReasonCodes)) body.none_reason_codes = after.noneReasonCodes;
  if (before.blockCashOverDrawer !== after.blockCashOverDrawer) body.block_cash_over_drawer = after.blockCashOverDrawer;

  return body;
}

export const overlappingReasons = (settings: Pick<ReturnSettings, "wasteReasonCodes" | "noneReasonCodes">) => settings.wasteReasonCodes.filter((code) => settings.noneReasonCodes.includes(code));

/*
 * The reason codes the POS offers (POS §11.7).
 */
export const RETURN_REASONS = ["customer_complaint", "wrong_order", "quality_issue", "overcharge", "other"] as const;

// ---------- queries ----------
function useRetQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["pos", "ret", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData });
}

function useRetMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({ mutationFn: fn, onSuccess: async () => client.invalidateQueries({ queryKey: ["pos"] }) });
}

export const useRefundEffects = (refundId: string | undefined) => useRetQuery(["effects", refundId], async () => effectsOf(await menuGet<unknown>(`/pos/refunds/${refundId}/effects`)), Boolean(refundId));

export const useRetryEffects = () => useRetMutation(async (refundId: string) => effectsOf(await menuSend<unknown>("post", `/pos/refunds/${refundId}/effects/retry`)));

export const useReturnsReport = (params: { branch_id: string; from?: string; to?: string }) =>
  useRetQuery(["report", params], async () => reportOf(await menuGet<unknown>("/pos/returns/report", params)), Boolean(params.branch_id));

export const useDrawerReturns = (cashSessionId: string | undefined, enabled = true) =>
  useRetQuery(["drawer", cashSessionId], () => menuGet<{ expected_cash?: string; cash_refunds_total?: string; refunds?: { id: string; refund_no: string; amount: string; created_at: string }[] }>(`/pos/returns/drawer/${cashSessionId}`), Boolean(cashSessionId) && enabled);

export const useReturnSettings = (branchId: string, enabled = true) => useRetQuery(["settings", branchId], async () => settingsOf(await menuGet<unknown>(`/pos/returns/settings/${branchId}`)), Boolean(branchId) && enabled);

export const useSaveReturnSettings = () =>
  useRetMutation(async ({ branchId, body }: { branchId: string; body: Record<string, unknown> }) => settingsOf(await menuSend<unknown>("put", `/pos/returns/settings/${branchId}`, body)));
