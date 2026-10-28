import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  changeCostingMethod,
  createItem,
  getItem,
  getItemValuation,
  listAllItems,
  listItems,
  updateItem,
  listItemWarehouses,
  deleteItem,
} from "./items.api";

import type {
  CostingMethod,
  CreateItemRequestDto,
  ItemListParams,
  UpdateItemRequestDto,
} from "./items.types";

/*
 * ["inventory", "items"] covers lists, the
 * name lookup and every item page.
 */
export const itemsKeys = {
  all: ["inventory", "items"] as const,
  list: (params: ItemListParams) => ["inventory", "items", "list", params] as const,
  everything: ["inventory", "items", "all"] as const,
  detail: (itemId: string) => ["inventory", "items", "detail", itemId] as const,
  /*
   * Under "stock": every movement changes it.
   */
  valuation: (itemId: string) => ["inventory", "stock", "valuation", itemId] as const,
  /*
   * Under "stock" too: every movement
   * changes where it is.
   */
  warehouses: (itemId: string) => ["inventory", "stock", "item-warehouses", itemId] as const,
};

export function useItems(params: ItemListParams, enabled = true) {
  return useQuery({
    queryKey: itemsKeys.list(params),
    queryFn: () => listItems(params),
    placeholderData: keepPreviousData,
    enabled,
  });
}

/*
 * Only the total (limit 1): summary tiles and
 * tab counts.
 */
export function useItemCount(params: Omit<ItemListParams, "page" | "limit">, enabled = true) {
  return useQuery({
    queryKey: itemsKeys.list({ ...params, page: 1, limit: 1 }),
    queryFn: () => listItems({ ...params, page: 1, limit: 1 }),
    select: (data) => data.total,
    enabled,
  });
}

export function useAllItems(enabled = true) {
  return useQuery({
    queryKey: itemsKeys.everything,
    queryFn: listAllItems,
    enabled,
    staleTime: 30_000,
  });
}

export function useItem(itemId: string | null, enabled = true) {
  return useQuery({
    queryKey: itemsKeys.detail(itemId ?? ""),
    queryFn: () => getItem(itemId ?? ""),
    enabled: Boolean(itemId) && enabled,
  });
}

function useRefreshItems() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: itemsKeys.all });
}

export function useCreateItem() {
  const refresh = useRefreshItems();

  return useMutation({
    mutationFn: (body: CreateItemRequestDto) => createItem(body),
    onSuccess: refresh,
  });
}

export function useUpdateItem(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateItemRequestDto) => updateItem(itemId, body),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: itemsKeys.all }),
        /*
         * Names / status show in balances too.
         */
        queryClient.invalidateQueries({ queryKey: ["inventory", "stock"] }),
      ]),
  });
}

export function useItemValuation(itemId: string, enabled = true) {
  return useQuery({
    queryKey: itemsKeys.valuation(itemId),
    queryFn: () => getItemValuation(itemId),
    enabled: Boolean(itemId) && enabled,
  });
}

export function useChangeCostingMethod(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (costingMethod: CostingMethod) => changeCostingMethod(itemId, costingMethod),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: itemsKeys.all }),
        queryClient.invalidateQueries({ queryKey: itemsKeys.valuation(itemId) }),
      ]),
  });
}
/*
 * Warehouses that hold this item (after-test
 * §E1) — for issue / waste.
 */
export function useItemWarehouses(itemId: string, enabled = true) {
  return useQuery({
    queryKey: itemsKeys.warehouses(itemId),
    queryFn: () => listItemWarehouses(itemId),
    enabled: enabled && Boolean(itemId),
  });
}

export function useDeleteItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: itemsKeys.all }),
      ]),
  });
}
