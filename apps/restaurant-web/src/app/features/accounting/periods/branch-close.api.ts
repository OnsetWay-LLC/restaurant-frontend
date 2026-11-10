import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../../menu/menu-common";

import {
  treeOf,
  type PeriodClosure,
} from "./branch-close.logic";

/*
 * ==========================================
 * HIERARCHICAL PERIOD CLOSE — REQUESTS (Z2 §4)
 * ==========================================
 *
 *   GET  /organization/accounting-periods/tree?period_id      org.period.view
 *   GET  /organization/accounting-periods/:id/adjustments     org.period.view
 *   POST …/:id/actions/close  {note?, override_pending?}      org.period.close
 *   POST …/:id/actions/reopen {reason, expected_close_date, cascade?}  org.period.reopen
 *   GET  /organization/settings (period_reopen_max_days)
 */
export const ORG_PERIOD = {
  view: "org.period.view",
  close: "org.period.close",
  reopen: "org.period.reopen",
} as const;

export interface ClosureAdjustments {
  closure_id: string;
  windows: { window_no: number; from: string; to: string | null; entries: { id: string; entry_number?: string; entry_date?: string; total?: string }[]; total: string }[];
  open_window_entries: { id: string; entry_number?: string; entry_date?: string }[];
}

const BASE = "/organization/accounting-periods";

export const useClosureTree = (periodId: string | undefined) =>
  useQuery({
    queryKey: ["accounting", "branch-close", "tree", periodId],
    queryFn: async () => treeOf(await menuGet<unknown>(`${BASE}/tree`, { period_id: periodId })),
    enabled: Boolean(periodId),
  });

export const useClosureAdjustments = (id: string | undefined) =>
  useQuery({
    queryKey: ["accounting", "branch-close", "adjustments", id],
    queryFn: () => menuGet<ClosureAdjustments>(`${BASE}/${id}/adjustments`),
    enabled: Boolean(id),
  });

export const useReopenMaxDays = () =>
  useQuery({
    queryKey: ["accounting", "branch-close", "settings"],
    queryFn: async () => {
      const data = await menuGet<{ period_reopen_max_days?: number }>("/organization/settings");

      return Number(data?.period_reopen_max_days ?? 14) || 14;
    },
    retry: false,
  });

function useClosureMutation<T>(fn: (vars: T) => Promise<PeriodClosure>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: () => client.invalidateQueries({ queryKey: ["accounting"] }),
  });
}

export const useCloseBranchPeriod = () =>
  useClosureMutation(({ id, note, override }: { id: string; note?: string; override?: boolean }) =>
    menuSend<PeriodClosure>("post", `${BASE}/${id}/actions/close`, { ...(note ? { note } : {}), ...(override ? { override_pending: true } : {}) }));

export const useReopenBranchPeriod = () =>
  useClosureMutation(({ id, reason, expected, cascade }: { id: string; reason: string; expected: string; cascade?: boolean }) =>
    menuSend<PeriodClosure>("post", `${BASE}/${id}/actions/reopen`, { reason, expected_close_date: expected, ...(cascade ? { cascade: true } : {}) }));
