import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapDriver,
  mapShift,
  mapZone,
} from "./delivery-logic";

import type {
  AvailabilityStatus,
  Driver,
  DriverDto,
  DriverListParams,
  DriverShift,
  DriverShiftDto,
  Paged,
  ResolveRequestDto,
  ResolveResultDto,
  SaveDriverDto,
  SaveZoneDto,
  Zone,
  ZoneDto,
} from "./delivery.types";

/*
 * ==========================================
 * DELIVERY API — part 5a (DLV v1 §2, §3)
 * ==========================================
 */
const api = () => getApiClient();

// ---------- drivers ----------
export async function listDrivers(params: DriverListParams): Promise<Paged<Driver>> {
  const { data } = await api().get<Paged<DriverDto>>("/delivery/drivers", {
    params: {
      branch_id: params.branchId || undefined,
      availability_status: params.status || undefined,
      status: params.archived || undefined,
      license_expired: params.licenseExpired,
      search: params.search?.trim() || undefined,
      page: params.page,
      limit: params.limit,
    },
  });

  return { ...data, items: data.items.map(mapDriver) };
}

export async function createDriver(body: SaveDriverDto): Promise<Driver> {
  const { data } = await api().post<DriverDto>("/delivery/drivers", body);

  return mapDriver(data);
}

export async function updateDriver(id: string, body: Partial<SaveDriverDto>): Promise<Driver> {
  const { data } = await api().patch<DriverDto>(`/delivery/drivers/${id}`, body);

  return mapDriver(data);
}

/*
 * Deleted when it never had a shift,
 * archived otherwise.
 */
export async function removeDriver(id: string): Promise<{ deleted?: boolean; archived?: boolean }> {
  const { data } = await api().delete<{ deleted?: boolean; archived?: boolean }>(`/delivery/drivers/${id}`);

  return data ?? {};
}

export async function restoreDriver(id: string): Promise<Driver> {
  const { data } = await api().post<DriverDto>(`/delivery/drivers/${id}/restore`);

  return mapDriver(data);
}

export async function setAvailability(id: string, status: AvailabilityStatus, reason?: string): Promise<Driver> {
  const { data } = await api().patch<DriverDto>(`/delivery/drivers/${id}/availability`, {
    availability_status: status,
    ...(reason ? { reason } : {}),
  });

  return mapDriver(data);
}

export async function listShifts(id: string, from?: string, to?: string): Promise<DriverShift[]> {
  const { data } = await api().get<DriverShiftDto[] | { items: DriverShiftDto[] }>(`/delivery/drivers/${id}/shifts`, {
    params: { from: from || undefined, to: to || undefined },
  });

  return (Array.isArray(data) ? data : data.items).map(mapShift);
}

export async function openShift(id: string, branchId: string, notes?: string): Promise<void> {
  await api().post(`/delivery/drivers/${id}/shifts`, { branch_id: branchId, ...(notes ? { notes } : {}) });
}

export async function closeShift(id: string, shiftId: string, notes?: string): Promise<void> {
  await api().post(`/delivery/drivers/${id}/shifts/${shiftId}/close`, notes ? { notes } : {});
}

// ---------- zones ----------
export async function listZones(branchId: string, archived: "active" | "archived" | "all" = "active"): Promise<Zone[]> {
  const { data } = await api().get<ZoneDto[]>("/delivery/zones", { params: { branch_id: branchId || undefined, status: archived } });

  return data.map(mapZone);
}

export async function createZone(body: SaveZoneDto): Promise<Zone> {
  const { data } = await api().post<ZoneDto>("/delivery/zones", body);

  return mapZone(data);
}

export async function updateZone(id: string, body: SaveZoneDto): Promise<Zone> {
  const { data } = await api().patch<ZoneDto>(`/delivery/zones/${id}`, body);

  return mapZone(data);
}

export async function removeZone(id: string): Promise<{ deleted?: boolean; archived?: boolean }> {
  const { data } = await api().delete<{ deleted?: boolean; archived?: boolean }>(`/delivery/zones/${id}`);

  return data ?? {};
}

export async function resolveZone(body: ResolveRequestDto): Promise<ResolveResultDto> {
  const { data } = await api().post<ResolveResultDto>("/delivery/zones/resolve", body);

  return data;
}

/*
 * A typed neighbourhood → points on the map
 * (proposed GET /geo/geocode, served by the dev
 * gateway until the server has a geocoder). A
 * drawn zone or a circle answers to a point
 * only, never to a name.
 */
export interface Place {
  label: string;
  latitude: number;
  longitude: number;
}

export async function geocodePlace(query: string, language: string): Promise<Place[]> {
  const { data } = await api().get<{ items?: unknown }>("/geo/geocode", { params: { q: query, country: "jo", language, limit: 5 } });
  const rows = Array.isArray(data?.items) ? data.items : [];

  return rows.flatMap((row) => {
    const box = (row ?? {}) as Record<string, unknown>;
    const latitude = Number(box.latitude);
    const longitude = Number(box.longitude);
    const label = typeof box.label === "string" ? box.label : "";

    return label && Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [{ label, latitude, longitude }] : [];
  });
}
