import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createSwap,
  listMySwaps,
  listSwapCandidates,
  listSwaps,
  swapAction,
  type SwapAction,
  type SwapListParams,
} from "./swaps.api";

import type {
  CreateSwapRequestDto,
} from "./swaps.types";

export const swapKeys = {
  all: ["hr", "swaps"] as const,
  mine: (params: SwapListParams) => ["hr", "swaps", "mine", params] as const,
  list: (params: SwapListParams) => ["hr", "swaps", "list", params] as const,
  candidates: (shiftId: string) => ["hr", "swaps", "candidates", shiftId] as const,
};

export function useMySwaps(params: SwapListParams, enabled = true) {
  return useQuery({
    queryKey: swapKeys.mine(params),
    queryFn: () => listMySwaps(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useSwapCandidates(shiftId: string, enabled = true) {
  return useQuery({
    queryKey: swapKeys.candidates(shiftId),
    queryFn: () => listSwapCandidates(shiftId),
    enabled: enabled && Boolean(shiftId),
  });
}

export function useSwaps(params: SwapListParams, enabled = true) {
  return useQuery({
    queryKey: swapKeys.list(params),
    queryFn: () => listSwaps(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * An approved swap moves shifts: refresh the
 * schedule and "my shifts" too.
 */
function useRefresh() {
  const queryClient = useQueryClient();

  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: swapKeys.all }),
      queryClient.invalidateQueries({ queryKey: ["attendance"] }),
    ]);
}

export function useCreateSwap() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (body: CreateSwapRequestDto) => createSwap(body),
    onSuccess: refresh,
  });
}

export function useSwapAction() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, action, reason }: { id: string; action: SwapAction; reason?: string }) => swapAction(id, action, reason),
    onSettled: refresh,
  });
}
