import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createMovement,
  getItemBalance,
  listAllBalances,
  listBalances,
  listMovements,
} from "./stock.api";

import type {
  BalanceListParams,
  CreateMovementRequestDto,
  MovementListParams,
} from "./stock.types";

/*
 * ["inventory", "stock"] covers movements,
 * balances and item balances: a new or
 * reversed movement refreshes all of them.
 */
export const stockKeys = {
  all: ["inventory", "stock"] as const,
  movements: (params: MovementListParams) => ["inventory", "stock", "movements", params] as const,
  balances: (params: BalanceListParams) => ["inventory", "stock", "balances", params] as const,
  allBalances: ["inventory", "stock", "balances", "all"] as const,
  item: (itemId: string) => ["inventory", "stock", "item", itemId] as const,
};

export function useMovements(params: MovementListParams, enabled = true) {
  return useQuery({
    queryKey: stockKeys.movements(params),
    queryFn: () => listMovements(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useBalances(params: BalanceListParams, enabled = true) {
  return useQuery({
    queryKey: stockKeys.balances(params),
    queryFn: () => listBalances(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * All rows the user can see: item names for
 * the ledger, the item picker and on-hand
 * previews.
 */
export function useAllBalances(enabled = true) {
  return useQuery({
    queryKey: stockKeys.allBalances,
    queryFn: listAllBalances,
    enabled,
    staleTime: 30_000,
  });
}

export function useItemBalance(itemId: string | null) {
  return useQuery({
    queryKey: stockKeys.item(itemId ?? ""),
    queryFn: () => getItemBalance(itemId ?? ""),
    enabled: Boolean(itemId),
  });
}

export function useCreateMovement() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      body,
      idempotencyKey,
    }: {
      body: CreateMovementRequestDto;
      idempotencyKey: string;
    }) => createMovement(body, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: stockKeys.all }),
  });
}
