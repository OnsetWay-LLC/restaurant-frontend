import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createWarehouse,
  freezeWarehouse,
  restoreWarehouse,
  getWarehouse,
  listWarehouses,
  unfreezeWarehouse,
  updateWarehouse,
  deleteWarehouse,
} from "./warehouses.api";

import {
  useCallback,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  autoStoreBranch,
} from "./warehouse-logic";

import type {
  CreateWarehouseRequestDto,
  UpdateWarehouseRequestDto,
  Warehouse,
} from "./warehouses.types";

/*
 * The server names each branch store in
 * Arabic ("ستور <branch>"): shown in the
 * reader's language ("Store — <branch>").
 * A store the owner renamed keeps its name.
 */
function useStoreNaming() {
  const { branches } = useBranchContext();
  const { t } = useTranslation("restaurant/inventory");

  return useCallback(
    (warehouse: Warehouse): Warehouse => {
      const branchName = branches.find((branch) => branch.id === warehouse.branchId)?.name ?? null;
      const branch = autoStoreBranch(warehouse, branchName);

      return branch ? { ...warehouse, name: t("warehouses.storeOf", { branch }) } : warehouse;
    },
    [branches, t],
  );
}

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
  archived: ["inventory", "warehouses", "archived"] as const,
};

export function useWarehouses(enabled = true) {
  const name = useStoreNaming();

  return useQuery({
    queryKey: warehousesKeys.list,
    queryFn: () => listWarehouses(),
    select: (list) => list.map(name),
    enabled,
  });
}

/*
 * The archived ones, only when asked for
 * ("Show archived").
 */
export function useArchivedWarehouses(enabled: boolean) {
  const name = useStoreNaming();

  return useQuery({
    queryKey: warehousesKeys.archived,
    queryFn: () => listWarehouses("archived"),
    select: (list) => list.map(name),
    enabled,
  });
}

export function useWarehouse(warehouseId: string) {
  const name = useStoreNaming();

  return useQuery({
    queryKey: warehousesKeys.detail(warehouseId),
    queryFn: () => getWarehouse(warehouseId),
    select: name,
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

export function useDeleteWarehouse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteWarehouse(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: warehousesKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["inventory", "supply-links"] as const }),
      ]),
  });
}

/*
 * Restore: shelves archived with it and (in
 * automatic mode) its supply links come back.
 */
export function useRestoreWarehouse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (warehouseId: string) => restoreWarehouse(warehouseId),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: warehousesKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["inventory", "supply-links"] }),
        queryClient.invalidateQueries({ queryKey: ["inventory", "locations"] }),
      ]),
  });
}
