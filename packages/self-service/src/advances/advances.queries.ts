import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  cancelAdvance,
  checkEligibility,
  getMyAdvanceSummary,
  createAdvance,
  disburseAdvance,
  getAdvance,
  hrApproveAdvance,
  listAdvances,
  listMyAdvances,
  managerApproveAdvance,
  recordRepayment,
  rejectAdvance,
  type AdvanceParams,
} from "./advances.api";

import type {
  AdvanceStatus,
  CreateAdvanceDto,
  DisburseDto,
  HrApproveDto,
  RepaymentDto,
} from "./advances.types";

export const advanceKeys = {
  all: ["advances"] as const,
  list: (params: AdvanceParams) => ["advances", "list", params] as const,
  mine: (params: { status?: AdvanceStatus; page: number; limit: number }) => ["advances", "me", params] as const,
  detail: (id: string) => ["advances", "detail", id] as const,
  eligibility: (employeeId: string, amount: number) => ["advances", "eligibility", employeeId, amount] as const,
  mySummary: ["advances", "me", "summary"] as const,
};

/*
 * W3 §1: checked as the amount is typed (the
 * caller debounces); never retried.
 */
export function useEligibilityCheck(params: { employeeId?: string; amount: number }, enabled = true) {
  return useQuery({
    queryKey: advanceKeys.eligibility(params.employeeId ?? "", params.amount),
    queryFn: () => checkEligibility(params.employeeId ? { employee_id: params.employeeId, amount: params.amount } : { amount: params.amount }),
    enabled: enabled && params.amount > 0,
    retry: false,
    staleTime: 30_000,
  });
}

export function useMyAdvanceSummary(enabled = true) {
  return useQuery({
    queryKey: advanceKeys.mySummary,
    queryFn: getMyAdvanceSummary,
    enabled,
    retry: false,
  });
}

export function useAdvances(params: AdvanceParams, enabled = true) {
  return useQuery({
    queryKey: advanceKeys.list(params),
    queryFn: () => listAdvances(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMyAdvances(params: { status?: AdvanceStatus; page: number; limit: number }, enabled = true) {
  return useQuery({
    queryKey: advanceKeys.mine(params),
    queryFn: () => listMyAdvances(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAdvance(id: string | undefined) {
  return useQuery({
    queryKey: advanceKeys.detail(id ?? ""),
    queryFn: () => getAdvance(id as string),
    enabled: Boolean(id),
  });
}

/*
 * Any change refreshes every advance list and
 * page («My account», the HR list, the file).
 * Paying out or a repayment also makes a
 * journal entry.
 */
function useRefresh(alsoAccounting = false) {
  const client = useQueryClient();

  return async () => {
    await client.invalidateQueries({ queryKey: advanceKeys.all });

    if (alsoAccounting) await client.invalidateQueries({ queryKey: ["accounting"] });
  };
}

export function useCreateAdvance() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: CreateAdvanceDto) => createAdvance(body),
    onSuccess: refresh,
  });
}

export type AdvanceDecision =
  | { id: string; action: "manager"; note?: string }
  | { id: string; action: "hr"; body: HrApproveDto }
  | { id: string; action: "reject"; reason: string }
  | { id: string; action: "cancel" };

export function useDecideAdvance() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (decision: AdvanceDecision) => {
      if (decision.action === "manager") return managerApproveAdvance(decision.id, decision.note);
      if (decision.action === "hr") return hrApproveAdvance(decision.id, decision.body);
      if (decision.action === "reject") return rejectAdvance(decision.id, decision.reason);

      return cancelAdvance(decision.id);
    },
    onSuccess: refresh,
  });
}

export function useDisburseAdvance() {
  const refresh = useRefresh(true);

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DisburseDto }) => disburseAdvance(id, body),
    onSuccess: refresh,
  });
}

export function useRecordRepayment() {
  const refresh = useRefresh(true);

  return useMutation({
    mutationFn: ({ id, body, idempotencyKey }: { id: string; body: RepaymentDto; idempotencyKey: string }) =>
      recordRepayment(id, body, idempotencyKey),
    onSuccess: refresh,
  });
}
