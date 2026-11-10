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
  menuSend,
} from "../../menu/menu-common";

import {
  cleanParams,
} from "../../purchasing/pur-api";

import {
  mapPlatformOrder,
  mapWebhookEvent,
  pagedOf,
  type CancelParty,
  type ManualValues,
  type PlatformOrder,
  type ReturnDisposition,
  type WebhookEvent,
  manualBody,
} from "./po-logic";

/*
 * ==========================================
 * PLATFORM ORDERS API (D1_DLV §5, N5 §6)
 * ==========================================
 */
const api = () => getApiClient();

export interface PoListParams {
  status?: string;
  providerId?: string;
  branchId?: string;
  from?: string;
  to?: string;
  search?: string;
  page: number;
  limit: number;
}

export async function listPlatformOrders(params: PoListParams): Promise<{ items: PlatformOrder[]; total: number }> {
  const { data } = await api().get<unknown>("/delivery/platform-orders", {
    params: cleanParams({
      status: params.status,
      provider_id: params.providerId,
      branch_id: params.branchId,
      from: params.from,
      to: params.to,
      search: params.search?.trim(),
      page: params.page,
      limit: params.limit,
    }),
  });
  const paged = pagedOf(data);

  return { items: paged.items.map(mapPlatformOrder), total: paged.total };
}

export async function getPlatformOrder(id: string): Promise<PlatformOrder> {
  const { data } = await api().get<unknown>(`/delivery/platform-orders/${id}`);

  return mapPlatformOrder(data);
}

const action = (id: string, name: string, body: object = {}) => menuSend<unknown>("post", `/delivery/platform-orders/${id}/actions/${name}`, body);

export type PoAction =
  | { kind: "accept"; prepMinutes?: number; forceUnmapped?: boolean }
  | { kind: "reject"; reason: string; note?: string }
  | { kind: "status"; to: string }
  | { kind: "cancel"; party: CancelParty; reason: string }
  | { kind: "post-revenue" }
  | { kind: "return-stock"; disposition: ReturnDisposition; reason: string };

export function runPoAction(id: string, input: PoAction): Promise<unknown> {
  switch (input.kind) {
    case "accept":
      return action(id, "accept", { ...(input.prepMinutes ? { prep_minutes: input.prepMinutes } : {}), ...(input.forceUnmapped ? { force_unmapped: true } : {}) });
    case "reject":
      return action(id, "reject", { reason: input.reason, ...(input.note ? { note: input.note } : {}) });
    case "status":
      return action(id, "status", { to: input.to });
    case "cancel":
      return action(id, "cancel", { party: input.party, reason: input.reason });
    case "post-revenue":
      return action(id, "post-revenue");
    case "return-stock":
      // N5 §6 — under /delivery/platform.
      return menuSend<unknown>("post", `/delivery/platform/orders/${id}/actions/return-stock`, { disposition: input.disposition, reason: input.reason });
  }
}

export async function createPlatformOrder(values: ManualValues): Promise<PlatformOrder> {
  return mapPlatformOrder(await menuSend<unknown>("post", "/delivery/platform-orders", manualBody(values)));
}

export interface EventListParams {
  status?: string;
  providerId?: string;
  page: number;
  limit: number;
}

export async function listWebhookEvents(params: EventListParams): Promise<{ items: WebhookEvent[]; total: number }> {
  const { data } = await api().get<unknown>("/delivery/webhook-events", {
    params: cleanParams({ status: params.status, provider_id: params.providerId, page: params.page, limit: params.limit }),
  });
  const paged = pagedOf(data);

  return { items: paged.items.map(mapWebhookEvent), total: paged.total };
}

export function retryWebhookEvent(id: string): Promise<unknown> {
  return menuSend<unknown>("post", `/delivery/webhook-events/${id}/actions/retry`);
}

// ---------- queries ----------
const KEY = ["delivery", "platform-orders"] as const;

export function usePlatformOrders(params: PoListParams) {
  return useQuery({ queryKey: [...KEY, "list", params], queryFn: () => listPlatformOrders(params), placeholderData: keepPreviousData });
}

export function usePlatformOrder(id: string | null) {
  return useQuery({ queryKey: [...KEY, "one", id], queryFn: () => getPlatformOrder(id ?? ""), enabled: Boolean(id) });
}

export function useWebhookEvents(params: EventListParams) {
  return useQuery({ queryKey: [...KEY, "events", params], queryFn: () => listWebhookEvents(params), placeholderData: keepPreviousData });
}

function usePoMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: KEY }) });
}

export const usePoAction = () => usePoMutation(({ id, input }: { id: string; input: PoAction }) => runPoAction(id, input));

export const useCreatePlatformOrder = () => usePoMutation((values: ManualValues) => createPlatformOrder(values));

export const useRetryWebhookEvent = () => usePoMutation((id: string) => retryWebhookEvent(id));
