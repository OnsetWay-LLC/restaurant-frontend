import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createSupplyLink,
  createWarehouse,
  freezeWarehouse,
  getWarehouse,
  listSupplyLinks,
  listWarehouses,
  unfreezeWarehouse,
  updateWarehouse,
} from "./warehouses.api";

import type {
  CreateSupplyLinkRequestDto,
  CreateWarehouseRequestDto,
  UpdateWarehouseRequestDto,
} from "./warehouses.types";

/*
 * ["inventory", "warehouses"] covers the
 * list and every detail: one invalidate
 * refreshes both (and the frozen state used
 * by the movement form).
 */
export const warehousesKeys = {
  all: ["inventory", "warehouses"] as const,
  list: ["inventory", "warehouses", "list"] as const,
  detail: (id: string) => ["inventory", "warehouses", "detail", id] as const,
  links: ["inventory", "supply-links"] as const,
};

export function useWarehouses(enabled = true) {
  return useQuery({
    queryKey: warehousesKeys.list,
    queryFn: listWarehouses,
    enabled,
  });
}

export function useWarehouse(warehouseId: string) {
  return useQuery({
    queryKey: warehousesKeys.detail(warehouseId),
    queryFn: () => getWarehouse(warehouseId),
  });
}

export function useSupplyLinks(enabled: boolean) {
  return useQuery({
    queryKey: warehousesKeys.links,
    queryFn: listSupplyLinks,
    enabled,
  });
}

function useRefreshWarehouses() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: warehousesKeys.all });
}

export function useCreateWarehouse() {
  const refresh = useRefreshWarehouses();

  return useMutation({
    mutationFn: (body: CreateWarehouseRequestDto) => createWarehouse(body),
    onSuccess: refresh,
  });
}

export function useUpdateWarehouse(warehouseId: string) {
  const refresh = useRefreshWarehouses();

  return useMutation({
    mutationFn: (body: UpdateWarehouseRequestDto) => updateWarehouse(warehouseId, body),
    onSuccess: refresh,
  });
}

export function useFreezeWarehouse(warehouseId: string) {
  const refresh = useRefreshWarehouses();

  return useMutation({
    mutationFn: (reason: string) => freezeWarehouse(warehouseId, reason),
    onSettled: refresh,
  });
}

export function useUnfreezeWarehouse(warehouseId: string) {
  const refresh = useRefreshWarehouses();

  return useMutation({
    mutationFn: () => unfreezeWarehouse(warehouseId),
    onSettled: refresh,
  });
}

export function useCreateSupplyLink() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateSupplyLinkRequestDto) => createSupplyLink(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehousesKeys.links }),
  });
}
