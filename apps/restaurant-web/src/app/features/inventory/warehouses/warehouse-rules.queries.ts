import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  addAccessGrant,
  getOccupancy,
  getWarehouseRules,
  listAccessGrants,
  listAllowedItems,
  removeAccessGrant,
  removeAllowedItem,
  replaceAllowedItems,
  updateWarehouseRules,
} from "./warehouse-rules.api";

import type {
  CreateAccessGrantDto,
  WarehouseRulesPatchDto,
} from "./warehouse-rules.types";

/*
 * Under the warehouse's detail key, so the
 * warehouse's own refresh covers them.
 */
export const warehouseRulesKeys = {
  rules: (id: string) => ["inventory", "warehouses", "detail", id, "rules"] as const,
  allowed: (id: string) => ["inventory", "warehouses", "detail", id, "allowed-items"] as const,
  occupancy: (id: string) => ["inventory", "warehouses", "detail", id, "occupancy"] as const,
  grants: (id: string) => ["inventory", "warehouses", "detail", id, "access-grants"] as const,
};

export function useWarehouseRules(warehouseId: string, enabled = true) {
  return useQuery({
    queryKey: warehouseRulesKeys.rules(warehouseId),
    queryFn: () => getWarehouseRules(warehouseId),
    enabled: enabled && Boolean(warehouseId),
  });
}

export function useUpdateWarehouseRules(warehouseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: WarehouseRulesPatchDto) => updateWarehouseRules(warehouseId, body),
    onSuccess: (rules) => {
      queryClient.setQueryData(warehouseRulesKeys.rules(warehouseId), rules);

      return queryClient.invalidateQueries({ queryKey: warehouseRulesKeys.occupancy(warehouseId) });
    },
  });
}

export function useAllowedItems(warehouseId: string, enabled = true) {
  return useQuery({
    queryKey: warehouseRulesKeys.allowed(warehouseId),
    queryFn: () => listAllowedItems(warehouseId),
    enabled: enabled && Boolean(warehouseId),
  });
}

export function useReplaceAllowedItems(warehouseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (itemIds: string[]) => replaceAllowedItems(warehouseId, itemIds),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseRulesKeys.allowed(warehouseId) }),
  });
}

export function useRemoveAllowedItem(warehouseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (itemId: string) => removeAllowedItem(warehouseId, itemId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseRulesKeys.allowed(warehouseId) }),
  });
}

export function useOccupancy(warehouseId: string, enabled = true) {
  return useQuery({
    queryKey: warehouseRulesKeys.occupancy(warehouseId),
    queryFn: () => getOccupancy(warehouseId),
    enabled: enabled && Boolean(warehouseId),
  });
}

export function useAccessGrants(warehouseId: string, enabled = true) {
  return useQuery({
    queryKey: warehouseRulesKeys.grants(warehouseId),
    queryFn: () => listAccessGrants(warehouseId),
    enabled: enabled && Boolean(warehouseId),
  });
}

/*
 * POST answers the whole list.
 */
export function useAddAccessGrant(warehouseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: CreateAccessGrantDto) => addAccessGrant(warehouseId, body),
    onSuccess: (grants) => {
      if (grants.length > 0) {
        queryClient.setQueryData(warehouseRulesKeys.grants(warehouseId), grants);
      }

      return queryClient.invalidateQueries({ queryKey: warehouseRulesKeys.grants(warehouseId) });
    },
  });
}

export function useRemoveAccessGrant(warehouseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (grantId: string) => removeAccessGrant(warehouseId, grantId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseRulesKeys.grants(warehouseId) }),
  });
}
