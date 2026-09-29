import {
  useCallback,
  useMemo,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  INV,
} from "./inventory-permissions";

import {
  knownItemsFromBalances,
} from "./stock/stock-logic";

import {
  useAllBalances,
} from "./stock/stock.queries";

import {
  useWarehouses,
} from "./warehouses/warehouses.queries";

/*
 * ==========================================
 * NAMES FOR IDS
 * ==========================================
 *
 * Movements and balances carry IDs; people
 * read names. This hook resolves:
 * - warehouses: GET /inventory/warehouses
 * - branches: the header's branch list
 *   (/organization/branches/accessible)
 * - items: the balances list (the items API
 *   has no contract yet — every item that
 *   moved is there, with its name)
 *
 * Each source loads only with its permission.
 */
export function useInventoryLookups({
  withItems = true,
}: {
  withItems?: boolean;
} = {}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canViewWarehouses =
    useCan(INV.warehouseView);

  const canViewBalances =
    useCan(INV.balanceView);

  const warehousesQuery =
    useWarehouses(
      canViewWarehouses,
    );

  const balancesQuery =
    useAllBalances(
      withItems &&
        canViewBalances,
    );

  const {
    branches,
  } =
    useBranchContext();

  const warehouses =
    useMemo(
      () => warehousesQuery.data ?? [],
      [warehousesQuery.data],
    );

  const items =
    useMemo(
      () =>
        knownItemsFromBalances(
          balancesQuery.data ?? [],
          locale,
        ),
      [balancesQuery.data, locale],
    );

  const warehouseById =
    useMemo(
      () => new Map(warehouses.map((warehouse) => [warehouse.id, warehouse])),
      [warehouses],
    );

  const itemById =
    useMemo(
      () => new Map(items.map((item) => [item.id, item])),
      [items],
    );

  const branchName =
    useCallback(
      (branchId: string | null) =>
        branchId
          ? (branches.find((branch) => branch.id === branchId)?.name ??
            t("common.unknownBranch"))
          : t("common.wholeRestaurant"),
      [branches, t],
    );

  const warehouseName =
    useCallback(
      (warehouseId: string) =>
        warehouseById.get(warehouseId)?.name ??
        t("common.unknownWarehouse"),
      [warehouseById, t],
    );

  const itemName =
    useCallback(
      (itemId: string) =>
        itemById.get(itemId)?.name ??
        t("common.unknownItem"),
      [itemById, t],
    );

  return {
    locale,
    warehouses,
    items,
    balanceRows:
      balancesQuery.data ?? [],
    warehouseById,
    itemById,
    branchName,
    warehouseName,
    itemName,
    isLoading:
      warehousesQuery.isPending ||
      (withItems &&
        canViewBalances &&
        balancesQuery.isPending),
  };
}
