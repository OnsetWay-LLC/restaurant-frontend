import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  stockKeys,
} from "../stock/stock.queries";

import {
  warehousesKeys,
} from "../warehouses/warehouses.queries";

import {
  addCountLine,
  approveCount,
  cancelCount,
  createCount,
  getCount,
  listCounts,
  reverseCount,
  saveCountLines,
} from "./counts.api";

import type {
  AddCountLineRequestDto,
  Count,
  CountListParams,
  CreateCountRequestDto,
} from "./counts.types";

export const countKeys = {
  all: ["inventory", "counts"] as const,
  list: (params: CountListParams) => ["inventory", "counts", "list", params] as const,
  detail: (countId: string) => ["inventory", "counts", "detail", countId] as const,
};

export function useCounts(params: CountListParams, enabled = true) {
  return useQuery({
    queryKey: countKeys.list(params),
    queryFn: () => listCounts(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * The open count of a warehouse (one at most,
 * §2.2) — for the warehouse page banner.
 */
export function useOpenCount(warehouseId: string, enabled = true) {
  const params: CountListParams = {
    page: 1,
    limit: 1,
    warehouseId,
    status: "open",
  };

  return useQuery({
    queryKey: countKeys.list(params),
    queryFn: () => listCounts(params),
    select: (data) => data.items[0] ?? null,
    enabled: enabled && Boolean(warehouseId),
  });
}

export function useCount(countId: string) {
  return useQuery({
    queryKey: countKeys.detail(countId),
    queryFn: () => getCount(countId),
    enabled: Boolean(countId),
  });
}

/*
 * The answer is the whole count: put it in
 * the cache, refresh the lists.
 */
function useStoreCount() {
  const queryClient = useQueryClient();

  return (count: Count) => {
    queryClient.setQueryData(countKeys.detail(count.id), count);

    return queryClient.invalidateQueries({
      queryKey: [...countKeys.all, "list"],
    });
  };
}

/*
 * Opening or closing a full count freezes /
 * unfreezes the warehouse.
 */
function useRefreshWarehouses() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: warehousesKeys.all });
}

export function useCreateCount() {
  const store = useStoreCount();
  const refreshWarehouses = useRefreshWarehouses();

  return useMutation({
    mutationFn: (body: CreateCountRequestDto) => createCount(body),
    onSuccess: (count) => Promise.all([store(count), refreshWarehouses()]),
  });
}

export function useSaveCountLines(countId: string) {
  const store = useStoreCount();

  return useMutation({
    mutationFn: (lines: { line_id: string; counted_qty: number }[]) =>
      saveCountLines(countId, lines),
    onSuccess: store,
  });
}

export function useAddCountLine(countId: string) {
  const store = useStoreCount();

  return useMutation({
    mutationFn: (body: AddCountLineRequestDto) => addCountLine(countId, body),
    onSuccess: store,
  });
}

/*
 * Approving posts the differences as
 * adjustments (+ journal entries): every
 * stock screen refreshes.
 */
export function useCountAction(countId: string) {
  const queryClient = useQueryClient();
  const store = useStoreCount();
  const refreshWarehouses = useRefreshWarehouses();

  return useMutation({
    mutationFn: ({ action, reason }: { action: "approve" | "cancel" | "reverse"; reason?: string }) =>
      action === "approve"
        ? approveCount(countId)
        : action === "reverse"
          ? reverseCount(countId, reason ?? "")
          : cancelCount(countId, reason ?? ""),
    onSuccess: (count) =>
      Promise.all([
        store(count),
        refreshWarehouses(),
        queryClient.invalidateQueries({ queryKey: stockKeys.all }),
      ]),
  });
}
