import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  leaveKeys,
} from "@onsetway/self-service";

import {
  mapCarryOvers,
  mapRolloverResult,
  type CarryOver,
  type CarryOverDto,
  type CarryOverPolicyDto,
  type RolloverResult,
  type RolloverResultDto,
} from "./carry-over-logic";

/*
 * ==========================================
 * LEAVE CARRY-OVER API (W3 HR §6)
 * ==========================================
 *
 * PUT  /attendance/leave-types/:id/carry-over-policy   att.leave_type.configure
 * GET  /attendance/leave-rollover/carry-overs          att.leave_ledger.view
 * POST /attendance/leave-rollover/run                  att.leave_entitlement.configure
 *
 * Unused: GET /attendance/leave-carry-over-policies
 * (GET /attendance/leave-types already carries
 * each type's carry-over fields).
 */
const client = () => getApiClient();

export async function saveCarryOverPolicy(typeId: string, body: CarryOverPolicyDto): Promise<void> {
  await client().put(`/attendance/leave-types/${typeId}/carry-over-policy`, body);
}

export async function listCarryOvers(p: { year: number; employeeId?: string }): Promise<CarryOver[]> {
  const { data } = await client().get<CarryOverDto[] | { items?: CarryOverDto[] }>("/attendance/leave-rollover/carry-overs", {
    params: { year: p.year, employee_id: p.employeeId },
  });

  return mapCarryOvers(data);
}

export async function runRollover(body: { year?: number }): Promise<RolloverResult> {
  const { data } = await client().post<RolloverResultDto>("/attendance/leave-rollover/run", body);

  return mapRolloverResult(data);
}

// ---------- hooks (under ["leaves"]: balances and the ledger move too) ----------
export const carryOverKeys = {
  list: (year: number, employeeId?: string) => [...leaveKeys.all, "carry-overs", year, employeeId ?? ""] as const,
};

export function useCarryOvers(year: number, employeeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: carryOverKeys.list(year, employeeId),
    queryFn: () => listCarryOvers({ year, employeeId }),
    enabled,
  });
}

export function useSaveCarryOverPolicy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ typeId, body }: { typeId: string; body: CarryOverPolicyDto }) => saveCarryOverPolicy(typeId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leaveKeys.all }),
  });
}

export function useRunRollover() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: runRollover,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leaveKeys.all }),
  });
}
