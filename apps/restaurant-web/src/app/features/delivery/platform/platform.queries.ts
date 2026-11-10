import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  addRating,
  getAdapter,
  getAdapterDefaults,
  getQueueItem,
  getQueueStats,
  getRatingSummary,
  installCommissionRule,
  installStatementTemplate,
  listQueue,
  listRatings,
  menuSyncPreview,
  menuSyncState,
  previewNormalize,
  queueAction,
  runMenuSync,
  saveAdapter,
  setAdapterEnabled,
  syncPendingRatings,
  testConnection,
} from "./platform.api";

import type {
  AdapterCode,
  QueueParams,
  RatingParams,
  SaveAdapterDto,
  SaveRatingDto,
} from "./platform.types";

export const platformKeys = {
  all: ["delivery", "platform"] as const,
  adapter: (providerId: string) => ["delivery", "platform", "adapter", providerId] as const,
  defaults: (adapter: string) => ["delivery", "platform", "defaults", adapter] as const,
  queue: ["delivery", "platform", "queue"] as const,
  queueList: (params: QueueParams) => ["delivery", "platform", "queue", "list", params] as const,
  queueStats: ["delivery", "platform", "queue", "stats"] as const,
  queueItem: (id: string) => ["delivery", "platform", "queue", "one", id] as const,
  sync: ["delivery", "platform", "sync"] as const,
  syncPreview: (providerId: string, branchId: string) => ["delivery", "platform", "sync", "preview", providerId, branchId] as const,
  syncState: (providerId: string, branchId: string) => ["delivery", "platform", "sync", "state", providerId, branchId] as const,
  ratings: ["delivery", "platform", "ratings"] as const,
  ratingList: (params: RatingParams) => ["delivery", "platform", "ratings", "list", params] as const,
  ratingSummary: (params: Omit<RatingParams, "page" | "limit">) => ["delivery", "platform", "ratings", "summary", params] as const,
};

const QUEUE_POLL_MS = 15_000;

function usePlatformMutation<TArgs, TResult>(key: readonly string[], mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
}

// ---------- §2 adapters ----------
/*
 * null = this provider has no adapter yet
 * (404 DLV_PLAT_CONFIG_NOT_FOUND).
 */
export function useAdapter(providerId: string) {
  return useQuery({
    queryKey: platformKeys.adapter(providerId),
    queryFn: async () => {
      try {
        return await getAdapter(providerId);
      } catch (error) {
        const failure = toApiError(error);

        if (failure.code === "DLV_PLAT_CONFIG_NOT_FOUND") return null;

        throw error;
      }
    },
    enabled: Boolean(providerId),
  });
}

export function useAdapterDefaults(adapter: AdapterCode | "") {
  return useQuery({ queryKey: platformKeys.defaults(adapter), queryFn: () => getAdapterDefaults(adapter as AdapterCode), enabled: Boolean(adapter), staleTime: 5 * 60_000 });
}

export function useSaveAdapter(providerId: string) {
  return usePlatformMutation(platformKeys.adapter(providerId), (body: SaveAdapterDto) => saveAdapter(providerId, body));
}

export function useSetAdapterEnabled(providerId: string) {
  return usePlatformMutation(platformKeys.adapter(providerId), (enabled: boolean) => setAdapterEnabled(providerId, enabled));
}

export function useTestConnection(providerId: string) {
  return usePlatformMutation(platformKeys.adapter(providerId), (path?: string) => testConnection(providerId, path));
}

export function usePreviewNormalize(providerId: string) {
  return useMutation({ mutationFn: (payload: unknown) => previewNormalize(providerId, payload) });
}

export function useInstallStatementTemplate(providerId: string) {
  return useMutation({ mutationFn: () => installStatementTemplate(providerId) });
}

export function useInstallCommissionRule(providerId: string) {
  return usePlatformMutation(["delivery", "providers"], (body: { rate_percent: number; commission_base?: string; effective_from: string }) => installCommissionRule(providerId, body));
}

// ---------- §4 queue ----------
export function useQueue(params: QueueParams) {
  return useQuery({ queryKey: platformKeys.queueList(params), queryFn: () => listQueue(params), placeholderData: keepPreviousData, refetchInterval: QUEUE_POLL_MS });
}

export function useQueueStats(enabled = true) {
  return useQuery({ queryKey: platformKeys.queueStats, queryFn: getQueueStats, refetchInterval: QUEUE_POLL_MS, enabled });
}

export function useQueueItem(id: string | null) {
  return useQuery({ queryKey: platformKeys.queueItem(id ?? ""), queryFn: () => getQueueItem(id ?? ""), enabled: Boolean(id) });
}

export function useQueueAction() {
  return usePlatformMutation(platformKeys.queue, ({ id, action }: { id: string; action: "retry" | "discard" }) => queueAction(id, action));
}

// ---------- §5 menu sync ----------
export function useMenuSyncPreview(providerId: string, branchId: string) {
  return useQuery({ queryKey: platformKeys.syncPreview(providerId, branchId), queryFn: () => menuSyncPreview(providerId, branchId), enabled: Boolean(providerId) });
}

export function useMenuSyncState(providerId: string, branchId: string) {
  return useQuery({ queryKey: platformKeys.syncState(providerId, branchId), queryFn: () => menuSyncState(providerId, branchId), enabled: Boolean(providerId) });
}

export function useRunMenuSync() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: runMenuSync,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: platformKeys.sync });
      await client.invalidateQueries({ queryKey: platformKeys.queue });
    },
  });
}

// ---------- §7 ratings ----------
export function useRatings(params: RatingParams, enabled = true) {
  return useQuery({ queryKey: platformKeys.ratingList(params), queryFn: () => listRatings(params), placeholderData: keepPreviousData, enabled });
}

export function useRatingSummary(params: Omit<RatingParams, "page" | "limit">, enabled = true) {
  return useQuery({ queryKey: platformKeys.ratingSummary(params), queryFn: () => getRatingSummary(params), enabled });
}

export function useAddRating() {
  return usePlatformMutation(platformKeys.ratings, (body: SaveRatingDto) => addRating(body));
}

export function useSyncPendingRatings() {
  return usePlatformMutation(platformKeys.ratings, () => syncPendingRatings());
}
