import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  mapPosition,
  mapSettlement,
  rowsOf,
  type DriverPosition,
  type Settlement,
} from "./driver-cash-logic";

/*
 * ==========================================
 * DRIVER CASH API (D1_DLV §4)
 * ==========================================
 */
const api = () => getApiClient();

const BASE = "/delivery/driver-cash";

const clean = (params: Record<string, unknown>) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== ""));

export interface SettlementListParams {
  branchId?: string;
  driverId?: string;
  page: number;
  limit: number;
}

export async function listSettlements(params: SettlementListParams): Promise<{ items: Settlement[]; total: number }> {
  const { data } = await api().get<unknown>(`${BASE}/settlements`, { params: clean({ branch_id: params.branchId, driver_id: params.driverId, page: params.page, limit: params.limit }) });
  const items = rowsOf(data).map(mapSettlement);
  const total = Number((data as { total?: unknown } | null)?.total ?? items.length);

  return { items, total: Number.isFinite(total) ? total : items.length };
}

export async function getSettlement(id: string): Promise<Settlement> {
  const { data } = await api().get<unknown>(`${BASE}/settlements/${id}`);

  return mapSettlement(data);
}

export async function createSettlement(body: { driver_id: string; branch_id: string; handed_over: string; reason?: string }, key: string): Promise<Settlement> {
  const { data } = await api().post<unknown>(`${BASE}/settlements`, body, { headers: { [IDEMPOTENCY_HEADER]: key } });

  return mapSettlement(data);
}

export async function reverseSettlement(id: string, reason: string): Promise<void> {
  await api().post(`${BASE}/settlements/${id}/actions/reverse`, { reason });
}

export async function getPosition(driverId: string, branchId: string): Promise<DriverPosition> {
  const { data } = await api().get<unknown>(`${BASE}/drivers/${driverId}/position`, { params: { branch_id: branchId } });

  return mapPosition(data);
}

export async function issueFloat(body: { driver_id: string; branch_id: string; amount: string }): Promise<void> {
  await api().post(`${BASE}/float`, body);
}

/*
 * The handover body isn't spelled out in the
 * contract: same shape as the float.
 */
export async function handover(body: { driver_id: string; branch_id: string; amount: string }): Promise<void> {
  await api().post(`${BASE}/handover`, body);
}

// ---------- queries ----------
const ROOT = ["delivery", "driver-cash"] as const;

export function useSettlements(params: SettlementListParams) {
  return useQuery({ queryKey: [...ROOT, "settlements", params], queryFn: () => listSettlements(params), placeholderData: keepPreviousData });
}

export function useSettlement(id: string) {
  return useQuery({ queryKey: [...ROOT, "settlement", id], queryFn: () => getSettlement(id) });
}

export function usePosition(driverId: string, branchId: string) {
  return useQuery({ queryKey: [...ROOT, "position", driverId, branchId], queryFn: () => getPosition(driverId, branchId), enabled: Boolean(driverId && branchId) });
}

function useCashMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: ROOT }) });
}

export function useCreateSettlement() {
  return useCashMutation(({ body, key }: { body: Parameters<typeof createSettlement>[0]; key: string }) => createSettlement(body, key));
}

export function useReverseSettlement() {
  return useCashMutation(({ id, reason }: { id: string; reason: string }) => reverseSettlement(id, reason));
}

export function useIssueFloat() {
  return useCashMutation(issueFloat);
}

export function useHandover() {
  return useCashMutation(handover);
}
