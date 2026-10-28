import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  stockKeys,
} from "../stock/stock.queries";

import {
  createLocation,
  createRelocation,
  listDefaultLocations,
  listLocationBalances,
  listLocations,
  removeDefaultLocation,
  setDefaultLocation,
  updateLocation,
  deleteLocation,
} from "./locations.api";

import type {
  CreateLocationRequestDto,
  LocationBalanceParams,
  RelocationRequestDto,
  UpdateLocationRequestDto,
} from "./locations.types";

/*
 * Shelves and stock-by-shelf live under
 * ["inventory", "stock"]: any movement
 * (useCreateMovement refreshes stockKeys.all)
 * refreshes them too — the shelf totals
 * change with every receipt or issue.
 */
export const locationKeys = {
  all: [...stockKeys.all, "locations"] as const,
  list: (warehouseId: string, includeInactive: boolean) =>
    [...stockKeys.all, "locations", warehouseId, includeInactive] as const,
  balances: (params: LocationBalanceParams) =>
    [...stockKeys.all, "location-balances", params] as const,
  defaults: (itemId: string) => ["inventory", "default-locations", itemId] as const,
};

export function useLocations(
  warehouseId: string | null,
  {
    includeInactive = false,
    enabled = true,
  }: {
    includeInactive?: boolean;
    enabled?: boolean;
  } = {},
) {
  return useQuery({
    queryKey: locationKeys.list(warehouseId ?? "", includeInactive),
    queryFn: () => listLocations(warehouseId ?? "", includeInactive),
    enabled: enabled && Boolean(warehouseId),
  });
}

export function useLocationBalances(params: LocationBalanceParams, enabled = true) {
  return useQuery({
    queryKey: locationKeys.balances(params),
    queryFn: () => listLocationBalances(params),
    placeholderData: keepPreviousData,
    enabled: enabled && Boolean(params.warehouseId),
  });
}

export function useDefaultLocations(itemId: string | null, enabled = true) {
  return useQuery({
    queryKey: locationKeys.defaults(itemId ?? ""),
    queryFn: () => listDefaultLocations(itemId ?? ""),
    enabled: enabled && Boolean(itemId),
  });
}

function useRefreshShelves() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: locationKeys.all });
}

export function useCreateLocation(warehouseId: string) {
  const refresh = useRefreshShelves();

  return useMutation({
    mutationFn: (body: CreateLocationRequestDto) => createLocation(warehouseId, body),
    onSuccess: refresh,
  });
}

export function useUpdateLocation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ locationId, body }: { locationId: string; body: UpdateLocationRequestDto }) =>
      updateLocation(locationId, body),

    /*
     * A stopped shelf is no longer anyone's
     * default (§1.2): refresh those too.
     */
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: locationKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["inventory", "default-locations"] }),
      ]),
  });
}

export function useSetDefaultLocation(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: { warehouse_id: string; location_id: string }) =>
      setDefaultLocation(itemId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: locationKeys.defaults(itemId) }),
  });
}

export function useRemoveDefaultLocation(itemId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (warehouseId: string) => removeDefaultLocation(itemId, warehouseId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: locationKeys.defaults(itemId) }),
  });
}

export function useCreateRelocation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      body,
      idempotencyKey,
    }: {
      body: RelocationRequestDto;
      idempotencyKey: string;
    }) => createRelocation(body, idempotencyKey),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: stockKeys.all }),
  });
}

export function useDeleteLocation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => deleteLocation(id),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: locationKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["inventory", "default-locations"] as const }),
      ]),
  });
}
