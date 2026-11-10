import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  advanceKeys,
} from "@onsetway/self-service";

import {
  deferInstallment,
  getAdvanceDashboard,
  listAdvancePolicies,
  listOverdueInstallments,
  listPlanChanges,
  rescheduleAdvance,
  saveAdvancePolicy,
  type DashboardParams,
  type OverdueParams,
} from "./advance-admin.api";

import type {
  AdvancePolicyRequestDto,
  DeferDto,
  RescheduleDto,
} from "./advance-admin.types";

/*
 * Under ["advances"], so any advance change
 * (approve, pay out, repay) refreshes the
 * follow-up too.
 */
export const advanceAdminKeys = {
  policies: [...advanceKeys.all, "policies"] as const,
  dashboard: (params: DashboardParams) => [...advanceKeys.all, "dashboard", params] as const,
  overdue: (params: OverdueParams) => [...advanceKeys.all, "overdue", params] as const,
  planChanges: (id: string) => [...advanceKeys.all, "plan-changes", id] as const,
};

export function useAdvancePolicies(enabled = true) {
  return useQuery({
    queryKey: advanceAdminKeys.policies,
    queryFn: listAdvancePolicies,
    enabled,
  });
}

export function useSaveAdvancePolicy() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: AdvancePolicyRequestDto) => saveAdvancePolicy(body),
    onSuccess: () => client.invalidateQueries({ queryKey: advanceAdminKeys.policies }),
  });
}

export function useAdvanceDashboard(params: DashboardParams, enabled = true) {
  return useQuery({
    queryKey: advanceAdminKeys.dashboard(params),
    queryFn: () => getAdvanceDashboard(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useOverdueInstallments(params: OverdueParams, enabled = true) {
  return useQuery({
    queryKey: advanceAdminKeys.overdue(params),
    queryFn: () => listOverdueInstallments(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function usePlanChanges(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: advanceAdminKeys.planChanges(id ?? ""),
    queryFn: () => listPlanChanges(id as string),
    enabled: enabled && Boolean(id),
  });
}

/*
 * A new plan or a deferral changes the
 * schedule, the follow-up and the history.
 */
function useRefreshAdvances() {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: advanceKeys.all });
}

export function useRescheduleAdvance() {
  const refresh = useRefreshAdvances();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: RescheduleDto }) => rescheduleAdvance(id, body),
    onSuccess: refresh,
  });
}

export function useDeferInstallment() {
  const refresh = useRefreshAdvances();

  return useMutation({
    mutationFn: ({ id, lineId, body }: { id: string; lineId: string; body: DeferDto }) => deferInstallment(id, lineId, body),
    onSuccess: refresh,
  });
}
