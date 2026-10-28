import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  mapWarehouse,
} from "./warehouse-logic";

import type {
  CreateWarehouseRequestDto,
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
 *
 * Supply links moved to ../supply-links
 * (after-test contract §D).
 */
/*
 * Archive contract (2026-10-21):
 *   ?status=active (default) | archived | all
 *   POST /inventory/warehouses/:id/restore  inv.warehouse.update
 */
export async function listWarehouses(
  status?: "active" | "archived" | "all",
): Promise<Warehouse[]> {
  const { data } = await getApiClient().get<WarehouseDto[]>("/inventory/warehouses", {
    params: { status },
  });

  return data.map(mapWarehouse);
}

export async function restoreWarehouse(warehouseId: string): Promise<Warehouse> {
  const { data } = await getApiClient().post<WarehouseDto>(
    `/inventory/warehouses/${warehouseId}/restore`,
  );

  return mapWarehouse(data);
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

/*
 * DELETE (after-test contract §A): never used
 * → { deleted }; has history → { archived }.
 * inv.warehouse.update — system / stock / open transfers / open count → 409
 */
export async function deleteWarehouse(id: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/inventory/warehouses/${id}`);

  return data ?? {};
}
