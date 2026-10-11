import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  adjustEntitlement,
  allocateEntitlement,
  bulkAllocate,
  cancelLeave,
  createLeaveRequest,
  createLeaveType,
  createShortLeave,
  decideLeave,
  evaluateLateness,
  getBalances,
  getLatenessPolicy,
  getLeaveRequest,
  getLedger,
  getMyBalances,
  getMyLedger,
  listAbsences,
  listLeaveRequests,
  listLeaveTypes,
  listMyLeaveRequests,
  listMyShortLeaves,
  listShortLeaves,
  runAbsences,
  runConversion,
  saveLatenessPolicy,
  updateLeaveType,
  voidAbsence,
  type AbsenceParams,
  type LedgerParams,
  type LeaveKind,
  type LeaveListParams,
} from "./leaves.api";

import type {
  CreateLeaveRequestDto,
  CreateShortLeaveDto,
  DecisionDto,
  LatenessTierDto,
  LeaveTypeRequestDto,
} from "./leaves.types";

export const leaveKeys = {
  all: ["leaves"] as const,
  types: (includeInactive: boolean) => ["leaves", "types", includeInactive] as const,
  balances: (employeeId: string, year: number) => ["leaves", "balances", employeeId, year] as const,
  myBalances: (year: number) => ["leaves", "me", "balances", year] as const,
  ledger: (params: LedgerParams) => ["leaves", "ledger", params] as const,
  myLedger: (params: Omit<LedgerParams, "employeeId">) => ["leaves", "me", "ledger", params] as const,
  requests: (kind: LeaveKind, params: LeaveListParams) => ["leaves", kind, "list", params] as const,
  myRequests: (kind: LeaveKind, params: LeaveListParams) => ["leaves", "me", kind, params] as const,
  request: (id: string) => ["leaves", "leave", "detail", id] as const,
  absences: (params: AbsenceParams) => ["leaves", "absences", params] as const,
  lateness: ["leaves", "lateness-policy"] as const,
};

/*
 * Any change can move balances, lists and
 * counters together: refresh the whole area.
 */
function useRefresh() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: leaveKeys.all });
}

// ---------- §2 ----------
export function useLeaveTypes(includeInactive = false, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.types(includeInactive),
    queryFn: () => listLeaveTypes(includeInactive),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function useSaveLeaveType() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, body }: { id: string | null; body: LeaveTypeRequestDto }) =>
      id ? updateLeaveType(id, body) : createLeaveType(body),
    onSuccess: refresh,
  });
}

// ---------- §3 ----------
export function useBalances(employeeId: string, year: number, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.balances(employeeId, year),
    queryFn: () => getBalances(employeeId, year),
    enabled: enabled && Boolean(employeeId),
  });
}

export function useMyBalances(year: number, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.myBalances(year),
    queryFn: () => getMyBalances(year),
    enabled,
  });
}

export function useLedger(params: LedgerParams, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.ledger(params),
    queryFn: () => getLedger(params),
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(params.employeeId),
  });
}

export function useMyLedger(params: Omit<LedgerParams, "employeeId">, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.myLedger(params),
    queryFn: () => getMyLedger(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useAllocate() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: allocateEntitlement, onSuccess: refresh });
}

export function useBulkAllocate() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: bulkAllocate, onSuccess: refresh });
}

export function useAdjustEntitlement() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { allocated_days: number; reason: string } }) => adjustEntitlement(id, body),
    onSuccess: refresh,
  });
}

// ---------- §4 / §5 ----------
export function useLeaveRequests(params: LeaveListParams, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.requests("leave", params),
    queryFn: () => listLeaveRequests(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMyLeaveRequests(params: LeaveListParams, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.myRequests("leave", params),
    queryFn: () => listMyLeaveRequests(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useLeaveRequest(id: string | null) {
  return useQuery({
    queryKey: leaveKeys.request(id ?? ""),
    queryFn: () => getLeaveRequest(id as string),
    enabled: Boolean(id),
  });
}

export function useShortLeaves(params: LeaveListParams, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.requests("short", params),
    queryFn: () => listShortLeaves(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useMyShortLeaves(params: LeaveListParams, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.myRequests("short", params),
    queryFn: () => listMyShortLeaves(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCreateLeaveRequest() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: (body: CreateLeaveRequestDto) => createLeaveRequest(body), onSuccess: refresh });
}

export function useCreateShortLeave() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: (body: CreateShortLeaveDto) => createShortLeave(body), onSuccess: refresh });
}

export function useDecideLeave() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ kind, id, stage, body }: { kind: LeaveKind; id: string; stage: "hr" | "manager"; body: DecisionDto }) =>
      decideLeave(kind, id, stage, body),
    onSettled: refresh,
  });
}

export function useCancelLeave() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ kind, id }: { kind: LeaveKind; id: string }) => cancelLeave(kind, id),
    onSettled: refresh,
  });
}

export function useRunConversion() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: runConversion, onSuccess: refresh });
}

// ---------- §6 ----------
export function useAbsences(params: AbsenceParams, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.absences(params),
    queryFn: () => listAbsences(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useRunAbsences() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: runAbsences, onSuccess: refresh });
}

export function useVoidAbsence() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => voidAbsence(id, reason),
    onSettled: refresh,
  });
}

// ---------- §7 ----------
export function useLatenessPolicy(enabled = true) {
  return useQuery({
    queryKey: leaveKeys.lateness,
    queryFn: getLatenessPolicy,
    enabled,
  });
}

export function useSaveLatenessPolicy() {
  const refresh = useRefresh();

  return useMutation({ mutationFn: (body: { tiers: LatenessTierDto[] }) => saveLatenessPolicy(body), onSuccess: refresh });
}

/*
 * New lateness penalties wait in Penalties &
 * incentives: refresh those lists too.
 */
export function useEvaluateLateness() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: evaluateLateness,
    onSuccess: () => client.invalidateQueries({ queryKey: ["discipline"] }),
  });
}
