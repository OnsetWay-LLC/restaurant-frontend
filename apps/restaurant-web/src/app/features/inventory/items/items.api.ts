import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  mapItem,
  mapItemValuation,
} from "./item-logic";

import type {
  CreateItemRequestDto,
  Item,
  ItemDto,
  ItemListParams,
  ItemPage,
  ItemValuation,
  ItemValuationDto,
  CostingMethod,
  UpdateItemRequestDto,
} from "./items.types";

/*
 * ==========================================
 * ITEMS API (Inventory — Items.md v1.0)
 * ==========================================
 *
 *   GET   /inventory/items       inv.item.configure  §3
 *   GET   /inventory/items/:id   inv.item.configure  §4
 *   POST  /inventory/items       inv.item.configure  §2
 *   PATCH /inventory/items/:id   inv.item.configure  §5 (edit, archive, restore)
 *   PATCH /inventory/items/:id/costing-method  inv.item.configure  Costing v1.3 §4
 *   GET   /inventory/items/:id/valuation       inv.valuation.view  Costing v1.3 §3
 *   GET   /inventory/items/:id/warehouses      inv.movement.view   after-test §E1
 *         (warehouses holding it, qty > 0, in my scope)
 *
 * Lists are sorted by name on the server.
 * After-test §A: without `status` the list
 * returns ACTIVE items only.
 */
export async function listItems(params: ItemListParams): Promise<{
  items: Item[];
  total: number;
}> {
  const { data } = await getApiClient().get<ItemPage>("/inventory/items", {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search?.trim() || undefined,
      status: params.status,
      branch_id: params.branchId,
    },
  });

  return { items: data.items.map(mapItem), total: data.total };
}

/*
 * Every item, active AND archived (100 per
 * page, at most 10 pages each): names for the
 * ledger, the balances and filters — an
 * archived item still has history. The list
 * returns active ones by default, so both
 * are asked for.
 */
async function listEveryPage(status: "active" | "archived"): Promise<Item[]> {
  const rows: Item[] = [];

  for (let page = 1; page <= 10; page += 1) {
    const { items, total } = await listItems({ page, limit: 100, status });

    rows.push(...items);

    if (rows.length >= total || items.length === 0) {
      break;
    }
  }

  return rows;
}

export async function listAllItems(): Promise<Item[]> {
  const [active, archived] = await Promise.all([
    listEveryPage("active"),
    listEveryPage("archived"),
  ]);

  return [...active, ...archived].sort((a, b) => a.name.localeCompare(b.name));
}

/*
 * Where this item is (qty on hand > 0), in
 * the item's base unit.
 */
export interface ItemWarehouseDto {
  warehouse_id: string;
  code: string;
  name: string;
  warehouse_type: "parent" | "child" | "store";
  branch_id: string | null;
  branch_name: string | null;
  status: string;
  qty_on_hand: string;
}

export interface ItemWarehouse {
  warehouseId: string;
  name: string;
  warehouseType: "parent" | "child" | "store";
  branchId: string | null;
  branchName: string | null;
  frozen: boolean;
  qtyOnHand: number;
}

export async function listItemWarehouses(itemId: string): Promise<ItemWarehouse[]> {
  const { data } = await getApiClient().get<ItemWarehouseDto[]>(
    `/inventory/items/${itemId}/warehouses`,
  );

  return data.map((row) => ({
    warehouseId: row.warehouse_id,
    name: row.name,
    warehouseType: row.warehouse_type,
    branchId: row.branch_id,
    branchName: row.branch_name,
    frozen: row.status === "frozen",
    qtyOnHand: Number(row.qty_on_hand) || 0,
  }));
}

export async function getItem(itemId: string): Promise<Item> {
  const { data } = await getApiClient().get<ItemDto>(`/inventory/items/${itemId}`);

  return mapItem(data);
}

export async function createItem(body: CreateItemRequestDto): Promise<Item> {
  const { data } = await getApiClient().post<ItemDto>("/inventory/items", body);

  return mapItem(data);
}

export async function updateItem(itemId: string, body: UpdateItemRequestDto): Promise<Item> {
  const { data } = await getApiClient().patch<ItemDto>(`/inventory/items/${itemId}`, body);

  return mapItem(data);
}

/*
 * Applies to the movements from now on;
 * past costs never change.
 */
export async function changeCostingMethod(itemId: string, costingMethod: CostingMethod): Promise<Item> {
  const { data } = await getApiClient().patch<ItemDto>(`/inventory/items/${itemId}/costing-method`, {
    costing_method: costingMethod,
  });

  return mapItem(data);
}

export async function getItemValuation(itemId: string): Promise<ItemValuation> {
  const { data } = await getApiClient().get<ItemValuationDto>(`/inventory/items/${itemId}/valuation`);

  return mapItemValuation(data);
}

/*
 * DELETE (after-test contract §A): never used
 * → { deleted }; has history → { archived }.
 * inv.item.configure — stock left → 409 ITEM_HAS_STOCK
 */
export async function deleteItem(id: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/inventory/items/${id}`);

  return data ?? {};
}
