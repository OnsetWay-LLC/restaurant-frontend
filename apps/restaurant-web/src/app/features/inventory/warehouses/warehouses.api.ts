import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapSupplyLink,
  mapWarehouse,
} from "./warehouse-logic";

import type {
  CreateSupplyLinkRequestDto,
  CreateWarehouseRequestDto,
  SupplyLink,
  SupplyLinkDto,
  UpdateWarehouseRequestDto,
  Warehouse,
  WarehouseDto,
} from "./warehouses.types";

/*
 * ==========================================
 * WAREHOUSES API (Warehouse-contract.md)
 * ==========================================
 *
 *   GET   /inventory/warehouses              inv.warehouse.view    §3
 *   GET   /inventory/warehouses/:id          inv.warehouse.view    §4
 *   POST  /inventory/warehouses              inv.warehouse.create  §2
 *   PATCH /inventory/warehouses/:id          inv.warehouse.update  §5
 *   POST  /inventory/warehouses/:id/freeze   inv.warehouse.freeze  §6
 *   POST  /inventory/warehouses/:id/unfreeze inv.warehouse.freeze  §7
 *   GET   /inventory/warehouse-supply-links  inv.warehouse_supply_link.view    §10
 *   POST  /inventory/warehouse-supply-links  inv.warehouse_supply_link.create  §9
 *
 * Not used: GET /warehouse-supply-links/:id
 * (§11) — the list already has every link.
 * The Backend returns only what the user may
 * see (RBAC scope).
 */
export async function listWarehouses(): Promise<Warehouse[]> {
  const { data } = await getApiClient().get<WarehouseDto[]>("/inventory/warehouses");

  return data.map(mapWarehouse);
}

export async function getWarehouse(warehouseId: string): Promise<Warehouse> {
  const { data } = await getApiClient().get<WarehouseDto>(
    `/inventory/warehouses/${warehouseId}`,
  );

  return mapWarehouse(data);
}

export async function createWarehouse(body: CreateWarehouseRequestDto): Promise<Warehouse> {
  const { data } = await getApiClient().post<WarehouseDto>("/inventory/warehouses", body);

  return mapWarehouse(data);
}

export async function updateWarehouse(
  warehouseId: string,
  body: UpdateWarehouseRequestDto,
): Promise<Warehouse> {
  const { data } = await getApiClient().patch<WarehouseDto>(
    `/inventory/warehouses/${warehouseId}`,
    body,
  );

  return mapWarehouse(data);
}

export async function freezeWarehouse(warehouseId: string, reason: string): Promise<void> {
  await getApiClient().post(`/inventory/warehouses/${warehouseId}/freeze`, { reason });
}

export async function unfreezeWarehouse(warehouseId: string): Promise<void> {
  await getApiClient().post(`/inventory/warehouses/${warehouseId}/unfreeze`);
}

export async function listSupplyLinks(): Promise<SupplyLink[]> {
  const { data } = await getApiClient().get<SupplyLinkDto[]>(
    "/inventory/warehouse-supply-links",
  );

  return data.map(mapSupplyLink);
}

export async function createSupplyLink(body: CreateSupplyLinkRequestDto): Promise<SupplyLink> {
  const { data } = await getApiClient().post<SupplyLinkDto>(
    "/inventory/warehouse-supply-links",
    body,
  );

  return mapSupplyLink(data);
}
