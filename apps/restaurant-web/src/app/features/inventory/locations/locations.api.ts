import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  DeleteResultDto,
} from "@onsetway/app-kit";

import {
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  mapMovementGroup,
} from "../stock/stock-logic";

import type {
  MovementDto,
  MovementGroup,
  MovementGroupDto,
} from "../stock/stock.types";

import {
  mapDefaultLocation,
  mapLocation,
  mapLocationBalance,
} from "./locations-logic";

import type {
  CreateLocationRequestDto,
  DefaultLocation,
  DefaultLocationDto,
  Location,
  LocationBalance,
  LocationBalanceDto,
  LocationBalanceParams,
  LocationDto,
  RelocationRequestDto,
  UpdateLocationRequestDto,
} from "./locations.types";

/*
 * ==========================================
 * SHELVES API (Inventory Completion v1.5 §1)
 * ==========================================
 *
 *   GET    /inventory/warehouses/:id/locations       inv.warehouse.view   §1.2
 *   POST   /inventory/warehouses/:id/locations       inv.warehouse.update §1.2
 *   PATCH  /inventory/locations/:id                  inv.warehouse.update §1.2
 *   GET    /inventory/items/:id/default-locations    inv.warehouse.view   §1.3
 *   PUT    /inventory/items/:id/default-locations    inv.item.configure   §1.3
 *   DELETE /inventory/items/:id/default-locations/:warehouseId           §1.3
 *   GET    /inventory/location-balances              inv.balance.view     §1.4
 *   POST   /inventory/relocations                    inv.movement.create  §1.6 (Idempotency-Key)
 */
export async function listLocations(
  warehouseId: string,
  includeInactive = false,
): Promise<Location[]> {
  const { data } = await getApiClient().get<LocationDto[]>(
    `/inventory/warehouses/${warehouseId}/locations`,
    {
      params: { include_inactive: includeInactive },
    },
  );

  return data.map(mapLocation);
}

export async function createLocation(
  warehouseId: string,
  body: CreateLocationRequestDto,
): Promise<Location> {
  const { data } = await getApiClient().post<LocationDto>(
    `/inventory/warehouses/${warehouseId}/locations`,
    body,
  );

  return mapLocation(data);
}

export async function updateLocation(
  locationId: string,
  body: UpdateLocationRequestDto,
): Promise<Location> {
  const { data } = await getApiClient().patch<LocationDto>(
    `/inventory/locations/${locationId}`,
    body,
  );

  return mapLocation(data);
}

export async function listLocationBalances(
  params: LocationBalanceParams,
): Promise<LocationBalance[]> {
  const { data } = await getApiClient().get<LocationBalanceDto[]>(
    "/inventory/location-balances",
    {
      params: {
        warehouse_id: params.warehouseId,
        location_id: params.locationId,
        unassigned: params.unassigned || undefined,
        item_id: params.itemId,
        include_zero: params.includeZero || undefined,
      },
    },
  );

  return data.map(mapLocationBalance);
}

export async function listDefaultLocations(itemId: string): Promise<DefaultLocation[]> {
  const { data } = await getApiClient().get<DefaultLocationDto[]>(
    `/inventory/items/${itemId}/default-locations`,
  );

  return data.map(mapDefaultLocation);
}

/*
 * Replaces the default shelf of this item in
 * that warehouse.
 */
export async function setDefaultLocation(
  itemId: string,
  body: { warehouse_id: string; location_id: string },
): Promise<void> {
  await getApiClient().put(`/inventory/items/${itemId}/default-locations`, body);
}

export async function removeDefaultLocation(itemId: string, warehouseId: string): Promise<void> {
  await getApiClient().delete(`/inventory/items/${itemId}/default-locations/${warehouseId}`);
}

/*
 * Answers like a movement (type "transfer",
 * two rows per batch) — no journal entry.
 */
export async function createRelocation(
  body: RelocationRequestDto,
  idempotencyKey: string,
): Promise<MovementGroup> {
  const { data } = await getApiClient().post<MovementGroupDto | MovementDto>(
    "/inventory/relocations",
    body,
    {
      headers: { [IDEMPOTENCY_HEADER]: idempotencyKey },
    },
  );

  return mapMovementGroup(data);
}

/*
 * DELETE (after-test contract §A): never used
 * → { deleted }; has history → { archived }.
 * inv.warehouse.update — stock on it → 409 LOCATION_HAS_STOCK
 */
export async function deleteLocation(id: string): Promise<DeleteResultDto> {
  const { data } = await getApiClient().delete<DeleteResultDto>(`/inventory/locations/${id}`);

  return data ?? {};
}
