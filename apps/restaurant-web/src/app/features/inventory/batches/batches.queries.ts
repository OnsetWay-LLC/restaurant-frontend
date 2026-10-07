import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  blockBatch,
  getBatch,
  getInventorySettings,
  listAllBatchNumbers,
  listBatches,
  unblockBatch,
  updateInventorySettings,
} from "./batches.api";

import type {
  BatchListParams,
  UpdateInventorySettingsDto,
} from "./batches.types";

/*
 * Batches live under ["inventory", "stock"]:
 * a new movement changes their quantities,
 * so the same refresh covers both.
 */
export const batchKeys = {
  all: ["inventory", "stock", "batches"] as const,
  list: (params: BatchListParams) => ["inventory", "stock", "batches", "list", params] as const,
  detail: (batchId: string) => ["inventory", "stock", "batches", "detail", batchId] as const,
  settings: ["inventory", "settings"] as const,
};

export function useBatches(params: BatchListParams, enabled = true) {
  return useQuery({
    queryKey: batchKeys.list(params),
    queryFn: () => listBatches(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * The batches of one item in one warehouse,
 * soonest expiry first: what the movement
 * form offers (and what FEFO would take).
 */
export function useBatchesFor(
  itemId: string | null,
  warehouseId: string | null,
  enabled = true,
) {
  const params: BatchListParams = {
    page: 1,
    limit: 100,
    itemId: itemId ?? undefined,
    warehouseId: warehouseId ?? undefined,
  };

  return useQuery({
    queryKey: batchKeys.list(params),
    queryFn: () => listBatches(params),
    enabled: enabled && Boolean(itemId) && Boolean(warehouseId),
  });
}

/*
 * batch id → number, for lists of
 * movements.
 */
export function useBatchNumbers(enabled = true) {
  return useQuery({
    queryKey: ["inventory", "stock", "batches", "numbers"] as const,
    queryFn: listAllBatchNumbers,
    enabled,
    staleTime: 30_000,
  });
}

export function useBatch(batchId: string) {
  return useQuery({
    queryKey: batchKeys.detail(batchId),
    queryFn: () => getBatch(batchId),
    enabled: Boolean(batchId),
  });
}

function useRefreshBatches() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: batchKeys.all });
}

export function useBlockBatch(batchId: string) {
  const refresh = useRefreshBatches();

  return useMutation({
    mutationFn: (reason: string) => blockBatch(batchId, reason),
    onSuccess: refresh,
  });
}

export function useUnblockBatch(batchId: string) {
  const refresh = useRefreshBatches();

  return useMutation({
    mutationFn: () => unblockBatch(batchId),
    onSuccess: refresh,
  });
}

export function useInventorySettings(enabled = true) {
  return useQuery({
    queryKey: batchKeys.settings,
    queryFn: getInventorySettings,
    enabled,
  });
}

export function useUpdateInventorySettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateInventorySettingsDto) => updateInventorySettings(body),
    onSuccess: (settings) => {
      queryClient.setQueryData(batchKeys.settings, settings);

      /*
       * The alert window changes which
       * batches are "near expiry".
       */
      return queryClient.invalidateQueries({ queryKey: batchKeys.all });
    },
  });
}
