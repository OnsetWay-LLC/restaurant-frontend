import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapAllowedItems,
  mapGrant,
  mapOccupancy,
  mapRules,
} from "./warehouse-rules-logic";

import type {
  AccessGrant,
  AccessGrantDto,
  AllowedItem,
  AllowedItemDto,
  CreateAccessGrantDto,
  Occupancy,
  OccupancyDto,
  WarehouseRules,
  WarehouseRulesDto,
  WarehouseRulesPatchDto,
} from "./warehouse-rules.types";

/*
 * ==========================================
 * WAREHOUSE RULES API (W4 §8)
 * ==========================================
 *
 *   GET    /inventory/warehouses/:id/rules                   inv.warehouse.view
 *   PATCH  /inventory/warehouses/:id/rules                   inv.warehouse.rules.manage
 *   GET    /inventory/warehouses/:id/allowed-items           inv.warehouse.view
 *   PUT    /inventory/warehouses/:id/allowed-items           inv.warehouse.rules.manage (replaces)
 *   DELETE /inventory/warehouses/:id/allowed-items/:itemId   inv.warehouse.rules.manage
 *   GET    /inventory/warehouses/:id/occupancy               inv.warehouse.view
 *   GET    /inventory/warehouses/:id/access-grants           inv.warehouse.access.view
 *   POST   /inventory/warehouses/:id/access-grants           inv.warehouse.access.manage (answers the list)
 *   DELETE /inventory/warehouses/:id/access-grants/:grantId  inv.warehouse.access.manage
 */
const base = (warehouseId: string) => `/inventory/warehouses/${warehouseId}`;

type AllowedItemsAnswer = AllowedItemDto[] | { items: AllowedItemDto[] } | { item_ids: string[] };

const listOf = <T>(data: T[] | { items: T[] }): T[] => (Array.isArray(data) ? data : (data.items ?? []));

export async function getWarehouseRules(warehouseId: string): Promise<WarehouseRules> {
  const { data } = await getApiClient().get<WarehouseRulesDto>(`${base(warehouseId)}/rules`);

  return mapRules(data);
}

export async function updateWarehouseRules(warehouseId: string, body: WarehouseRulesPatchDto): Promise<WarehouseRules> {
  const { data } = await getApiClient().patch<WarehouseRulesDto>(`${base(warehouseId)}/rules`, body);

  return mapRules(data);
}

export async function listAllowedItems(warehouseId: string): Promise<AllowedItem[]> {
  const { data } = await getApiClient().get<AllowedItemsAnswer>(`${base(warehouseId)}/allowed-items`);

  return mapAllowedItems(data);
}

export async function replaceAllowedItems(warehouseId: string, itemIds: string[]): Promise<void> {
  await getApiClient().put(`${base(warehouseId)}/allowed-items`, { item_ids: itemIds });
}

export async function removeAllowedItem(warehouseId: string, itemId: string): Promise<void> {
  await getApiClient().delete(`${base(warehouseId)}/allowed-items/${itemId}`);
}

export async function getOccupancy(warehouseId: string): Promise<Occupancy> {
  const { data } = await getApiClient().get<OccupancyDto>(`${base(warehouseId)}/occupancy`);

  return mapOccupancy(data);
}

export async function listAccessGrants(warehouseId: string): Promise<AccessGrant[]> {
  const { data } = await getApiClient().get<AccessGrantDto[] | { items: AccessGrantDto[] }>(
    `${base(warehouseId)}/access-grants`,
  );

  return listOf(data).map(mapGrant);
}

export async function addAccessGrant(warehouseId: string, body: CreateAccessGrantDto): Promise<AccessGrant[]> {
  const { data } = await getApiClient().post<AccessGrantDto[] | { items: AccessGrantDto[] }>(
    `${base(warehouseId)}/access-grants`,
    body,
  );

  return listOf(data ?? []).map(mapGrant);
}

export async function removeAccessGrant(warehouseId: string, grantId: string): Promise<void> {
  await getApiClient().delete(`${base(warehouseId)}/access-grants/${grantId}`);
}
