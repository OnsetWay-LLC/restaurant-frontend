import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapItem,
} from "./item-logic";

import type {
  CreateItemRequestDto,
  Item,
  ItemDto,
  ItemListParams,
  ItemPage,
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
 *
 * Lists are sorted by name on the server.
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
 * Every item, active and archived (100 per
 * page, at most 10 pages): names for the
 * ledger, the balances and filters.
 */
export async function listAllItems(): Promise<Item[]> {
  const rows: Item[] = [];

  for (let page = 1; page <= 10; page += 1) {
    const { items, total } = await listItems({ page, limit: 100 });

    rows.push(...items);

    if (rows.length >= total || items.length === 0) {
      break;
    }
  }

  return rows;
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
