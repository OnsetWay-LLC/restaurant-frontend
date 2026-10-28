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
  loadErrorOf,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useTenantPermissions,
} from "../../lib/use-head-office-can";

import {
  INV,
  UOM,
} from "./inventory-permissions";

import {
  formatQty,
  isolate,
} from "./inventory-format";

import {
  useAllItems,
} from "./items/items.queries";

import {
  knownItemsFromBalances,
} from "./stock/stock-logic";

import {
  useAllBalances,
} from "./stock/stock.queries";

import type {
  KnownItem,
} from "./stock/stock.types";

import {
  categoryLabel,
  unitLabel,
  type UnitLabel,
} from "./uom/uom-logic";

import {
  useAllCategories,
  useAllUnits,
} from "./uom/uom.queries";

import {
  selectableWarehouses,
} from "./warehouses/warehouse-logic";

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
 * - items: GET /inventory/items
 *   (inv.item.configure), else the balances
 *   list (every item that moved is there)
 * - units: GET /units-of-measure/units
 *   (uom.unit.view) → "40 kg"; without it
 *   quantities say "base unit"
 *
 * Each source loads only with its permission.
 */
export function useInventoryLookups({
  withItems = true,
  withUnits = true,
}: {
  withItems?: boolean;
  withUnits?: boolean;
} = {}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tUom,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canViewWarehouses =
    useCan(INV.warehouseView);

  const canViewBalances =
    useCan(INV.balanceView);

  /*
   * The item catalogue and the units are
   * shared by the whole restaurant: the server
   * answers them only for a role given there
   * (on a branch → 403). Without it, items come
   * from the balances and quantities say
   * "base unit".
   */
  const tenantPermissions =
    useTenantPermissions();

  const canListItems =
    tenantPermissions.has(INV.itemConfigure);

  const canViewUnits =
    tenantPermissions.has(UOM.unitView);

  const canViewCategories =
    tenantPermissions.has(UOM.categoryView);

  const warehousesQuery =
    useWarehouses(
      canViewWarehouses,
    );

  const balancesQuery =
    useAllBalances(
      withItems &&
        canViewBalances,
    );

  const itemsQuery =
    useAllItems(
      withItems &&
        canListItems,
    );

  const unitsQuery =
    useAllUnits(
      withUnits &&
        canViewUnits,
    );

  const categoriesQuery =
    useAllCategories(
      withUnits &&
        canViewCategories,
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

  /*
   * For pickers where people move stock: no
   * system warehouses (in transit, scrap).
   */
  const pickableWarehouses =
    useMemo(
      () => selectableWarehouses(warehouses),
      [warehouses],
    );

  /*
   * Items API first; balances fill in when
   * it isn't allowed (or hasn't loaded).
   */
  const items =
    useMemo<KnownItem[]>(
      () => {
        const byId =
          new Map<string, KnownItem>();

        for (const item of knownItemsFromBalances(
          balancesQuery.data ?? [],
          locale,
        )) {
          byId.set(item.id, item);
        }

        for (const item of itemsQuery.data ?? []) {
          byId.set(item.id, {
            id: item.id,
            name: item.name,
            sku: item.sku,
            baseUomId: item.baseUomId,
            status: item.status,
          });
        }

        return [...byId.values()].sort((a, b) =>
          a.name.localeCompare(b.name, locale),
        );
      },
      [balancesQuery.data, itemsQuery.data, locale],
    );

  const units =
    useMemo(
      () => unitsQuery.data ?? [],
      [unitsQuery.data],
    );

  const categories =
    useMemo(
      () => categoriesQuery.data ?? [],
      [categoriesQuery.data],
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

  const unitById =
    useMemo(
      () => new Map(units.map((unit) => [unit.id, unit])),
      [units],
    );

  const categoryById =
    useMemo(
      () => new Map(categories.map((category) => [category.id, category])),
      [categories],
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

  /*
   * Name + symbol of a unit, in the user's
   * language for well-known system units.
   * Unknown / not allowed → "base unit".
   */
  const unitOf =
    useCallback(
      (unitId: string | null | undefined): UnitLabel | null => {
        const unit = unitId ? unitById.get(unitId) : undefined;

        return unit ? unitLabel(unit, tUom) : null;
      },
      [unitById, tUom],
    );

  const unitShort =
    useCallback(
      (unitId: string | null | undefined) =>
        unitOf(unitId)?.short ??
        t("balances.baseUnit"),
      [unitOf, t],
    );

  const unitName =
    useCallback(
      (unitId: string | null | undefined) =>
        unitOf(unitId)?.name ??
        t("balances.baseUnit"),
      [unitOf, t],
    );

  /*
   * "40 kg", "−2.5 L", "12 pcs" — kept whole
   * inside right-to-left sentences.
   */
  const qtyWithUnit =
    useCallback(
      (
        qty: string | number,
        unitId: string | null | undefined,
        options?: { signed?: boolean },
      ) =>
        isolate(
          `${formatQty(qty, locale, options)} ${unitShort(unitId)}`,
        ),
      [locale, unitShort],
    );

  const categoryName =
    useCallback(
      (categoryId: string | null | undefined) => {
        const category = categoryId ? categoryById.get(categoryId) : undefined;

        return category ? categoryLabel(category, tUom) : "";
      },
      [categoryById, tUom],
    );

  return {
    locale,
    warehouses,
    pickableWarehouses,
    items,
    units,
    categories,
    balanceRows:
      balancesQuery.data ?? [],
    warehouseById,
    itemById,
    unitById,
    categoryById,
    branchName,
    warehouseName,
    itemName,
    unitOf,
    unitName,
    unitShort,
    qtyWithUnit,
    categoryName,
    canListItems,
    canViewUnits,
    /*
     * The warehouse list was refused (403):
     * pickers say so instead of looking empty.
     */
    warehousesBlocked:
      loadErrorOf(warehousesQuery.error).forbidden,
    isLoading:
      warehousesQuery.isPending ||
      (withItems &&
        canViewBalances &&
        balancesQuery.isPending),
  };
}
