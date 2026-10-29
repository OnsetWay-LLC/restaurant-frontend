import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  closeShift,
  createDriver,
  createZone,
  listDrivers,
  listShifts,
  listZones,
  openShift,
  removeDriver,
  removeZone,
  resolveZone,
  restoreDriver,
  setAvailability,
  updateDriver,
  updateZone,
} from "./delivery.api";

import type {
  AvailabilityStatus,
  DriverListParams,
  ResolveRequestDto,
  SaveDriverDto,
  SaveZoneDto,
} from "./delivery.types";

export const deliveryKeys = {
  drivers: ["delivery", "drivers"] as const,
  driverList: (params: DriverListParams) => ["delivery", "drivers", "list", params] as const,
  shifts: (id: string) => ["delivery", "drivers", "shifts", id] as const,
  zones: (branchId: string, archived: string) => ["delivery", "zones", branchId, archived] as const,
};

function useDeliveryMutation<TArgs, TResult>(key: readonly string[], mutationFn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn,
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
  });
}

// ---------- drivers ----------
export function useDrivers(params: DriverListParams) {
  return useQuery({ queryKey: deliveryKeys.driverList(params), queryFn: () => listDrivers(params), placeholderData: keepPreviousData });
}

export function useDriverShifts(id: string | null) {
  return useQuery({ queryKey: deliveryKeys.shifts(id ?? ""), queryFn: () => listShifts(id ?? ""), enabled: Boolean(id) });
}

export function useSaveDriver(id: string | null) {
  return useDeliveryMutation(deliveryKeys.drivers, (body: SaveDriverDto) => (id ? updateDriver(id, body) : createDriver(body)));
}

export function useRemoveDriver() {
  return useDeliveryMutation(deliveryKeys.drivers, (id: string) => removeDriver(id));
}

export function useRestoreDriver() {
  return useDeliveryMutation(deliveryKeys.drivers, (id: string) => restoreDriver(id));
}

export function useSetAvailability() {
  return useDeliveryMutation(deliveryKeys.drivers, ({ id, status, reason }: { id: string; status: AvailabilityStatus; reason?: string }) =>
    setAvailability(id, status, reason),
  );
}

export function useOpenShift() {
  return useDeliveryMutation(deliveryKeys.drivers, ({ id, branchId, notes }: { id: string; branchId: string; notes?: string }) => openShift(id, branchId, notes));
}

export function useCloseShift() {
  return useDeliveryMutation(deliveryKeys.drivers, ({ id, shiftId, notes }: { id: string; shiftId: string; notes?: string }) => closeShift(id, shiftId, notes));
}

// ---------- zones ----------
export function useZones(branchId: string, archived: "active" | "archived" | "all" = "active") {
  return useQuery({ queryKey: deliveryKeys.zones(branchId, archived), queryFn: () => listZones(branchId, archived), enabled: Boolean(branchId) });
}

export function useSaveZone(id: string | null) {
  return useDeliveryMutation(["delivery", "zones"], (body: SaveZoneDto) => (id ? updateZone(id, body) : createZone(body)));
}

export function useRemoveZone() {
  return useDeliveryMutation(["delivery", "zones"], (id: string) => removeZone(id));
}

export function useResolveZone() {
  return useMutation({ mutationFn: (body: ResolveRequestDto) => resolveZone(body) });
}
