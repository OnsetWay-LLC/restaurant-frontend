import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  menuSend,
} from "../../menu/menu-common";

import {
  boxOf,
  isMapLess,
  mapAddressCheck,
  mapConsents,
  mapHealth,
  mapHistory,
  mapLocations,
  mapProviderConfig,
  mapSettings,
  mapTileConfig,
  readPodPolicy,
  type Box,
  type PodPolicy,
  type ProviderConfig,
  type TrackingSettings,
} from "./maps-logic";

/*
 * ==========================================
 * MAPS & TRACKING API (D2_MAP)
 * ==========================================
 *
 * Everything under /api/v1/map. PATCH / DELETE
 * go through menuSend (Idempotency-Key).
 */
const api = () => getApiClient();

const get = async (path: string, params?: Box): Promise<unknown> => (await api().get<unknown>(path, params ? { params } : undefined)).data;

const KEY = ["delivery", "maps"] as const;

function useMapMutation<TArgs, TResult>(fn: (args: TArgs) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({ mutationFn: fn, onSuccess: () => client.invalidateQueries({ queryKey: KEY }) });
}

// ---------- control (§1) ----------
export const useProviderConfig = () => useQuery({ queryKey: [...KEY, "provider-config"], queryFn: async () => mapProviderConfig(await get("/map/provider-config")) });

export const useSaveProviderConfig = () => useMapMutation((body: Partial<ProviderConfig>) => menuSend<unknown>("patch", "/map/provider-config", body));

export const useTestConnection = () =>
  useMutation({ mutationFn: async (provider: string) => boxOf((await api().post<unknown>("/map/provider-config/test-connection", { provider })).data) });

export const useProviderHealth = (enabled = true) => useQuery({ queryKey: [...KEY, "health"], queryFn: async () => mapHealth(await get("/map/provider-health")), enabled });

export const useResetHealth = () => useMapMutation((code: string) => api().post(`/map/provider-health/${encodeURIComponent(code)}/reset`));

/*
 * Polled every 30 s (§1): map_less → typed
 * addresses instead of the map.
 */
export const useFallbackStatus = (enabled = true) =>
  useQuery({ queryKey: [...KEY, "fallback"], queryFn: async () => isMapLess(await get("/map/fallback-status")), refetchInterval: 30_000, enabled });

export const useTileConfig = () => useQuery({ queryKey: [...KEY, "tiles"], queryFn: async () => mapTileConfig(await get("/map/tile-config")), staleTime: 10 * 60_000, retry: false });

export const useMapSettings = (enabled = true) => useQuery({ queryKey: [...KEY, "settings"], queryFn: async () => mapSettings(await get("/map/settings")), enabled });

export const useSaveMapSettings = () => useMapMutation((body: Partial<TrackingSettings>) => menuSend<unknown>("patch", "/map/settings", body));

export const useRetentionPolicy = () => useQuery({ queryKey: [...KEY, "retention"], queryFn: () => get("/map/retention-policy") });

export const useSaveRetention = () => useMapMutation((body: Box) => menuSend<unknown>("patch", "/map/retention-policy", body));

export const useRunRetention = () => useMapMutation(async () => boxOf((await api().post<unknown>("/map/retention/run", {})).data));

// ---------- consents (§4) ----------
export const useConsents = () => useQuery({ queryKey: [...KEY, "consents"], queryFn: async () => mapConsents(await get("/map/consents")) });

export const useGrantConsent = () => useMapMutation((driverId: string) => api().post("/map/consents", { driver_id: driverId }));

export const useRevokeConsent = () => useMapMutation((id: string) => menuSend<unknown>("delete", `/map/consents/${id}`));

// ---------- proof-of-delivery policy (§6) ----------
export const usePodPolicy = (branchId: string) =>
  useQuery({ queryKey: [...KEY, "pod", branchId], queryFn: async () => readPodPolicy(await get(`/map/pod-policies/${branchId}`)), enabled: Boolean(branchId) });

export const useSavePodPolicy = () => useMapMutation(({ branchId, policy }: { branchId: string; policy: PodPolicy }) => menuSend<unknown>("put", `/map/pod-policies/${branchId}`, { policy }));

// ---------- driver locations (§4) ----------
export const latestLocations = async (branchId?: string) => mapLocations(await get("/map/driver-locations/latest", branchId ? { branch_id: branchId } : undefined));

export const useLocationHistory = (driverId: string, from: string, to: string, enabled: boolean) =>
  useQuery({
    queryKey: [...KEY, "history", driverId, from, to],
    queryFn: async () => mapHistory(await get("/map/driver-locations/history", { driver_id: driverId, from: new Date(from).toISOString(), to: new Date(to).toISOString() })),
    enabled: enabled && Boolean(driverId && from && to),
  });

export const liveUrl = (branchId?: string): string => {
  const base = String(api().defaults.baseURL ?? "").replace(/\/$/, "");

  return `${base}/map/driver-locations/live${branchId ? `?branch_id=${encodeURIComponent(branchId)}` : ""}`;
};

// ---------- CRM address geocoding (§2) ----------
export const useAddressCheck = (addressId: string, enabled: boolean) =>
  useQuery({ queryKey: [...KEY, "address-check", addressId], queryFn: async () => mapAddressCheck(await get(`/map/addresses/${addressId}/check`)), enabled: enabled && Boolean(addressId), retry: false });

export function useReconcileAddress() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ addressId, force }: { addressId: string; force?: boolean }) =>
      mapAddressCheck((await api().post<unknown>(`/map/addresses/${addressId}/reconcile-geocode`, force ? { force: true } : {})).data),
    onSuccess: () => Promise.all([client.invalidateQueries({ queryKey: KEY }), client.invalidateQueries({ queryKey: ["crm"] })]),
  });
}
