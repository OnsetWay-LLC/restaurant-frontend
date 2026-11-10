/*
 * ==========================================
 * MAPS & TRACKING — pure logic (D2_MAP)
 * ==========================================
 *
 * Readers accept the shapes the contract
 * names plus common variants (array vs
 * {items}), so a small backend difference
 * doesn't break the screen.
 */
export type Box = Record<string, unknown>;

export const MAP_PROVIDERS = ["mock", "google", "mapbox", "osrm"] as const;
export const POD_POLICIES = ["any", "photo", "signature", "otp", "none"] as const;
export type PodPolicy = (typeof POD_POLICIES)[number];

export const boxOf = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});

export function rowsOf(data: unknown): Box[] {
  if (Array.isArray(data)) return data.map(boxOf);

  const box = boxOf(data);

  for (const key of ["items", "data", "rows", "results"]) {
    if (Array.isArray(box[key])) return (box[key] as unknown[]).map(boxOf);
  }

  return [];
}

const str = (value: unknown): string => (value === null || value === undefined ? "" : String(value));
const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

// ---------- provider config (§1) ----------
export interface ProviderConfig {
  primary_provider: string;
  fallback_provider: string | null;
  geocode_daily_quota: number;
  routing_daily_quota: number;
  geocode_cache_days: number;
  country_default: string;
  detour_factor: number;
  avg_speed_kmh: number;
}

export function mapProviderConfig(data: unknown): ProviderConfig {
  const box = boxOf(data);

  return {
    primary_provider: str(box.primary_provider) || "mock",
    fallback_provider: box.fallback_provider ? str(box.fallback_provider) : null,
    geocode_daily_quota: num(box.geocode_daily_quota) ?? 0,
    routing_daily_quota: num(box.routing_daily_quota) ?? 0,
    geocode_cache_days: num(box.geocode_cache_days) ?? 30,
    country_default: str(box.country_default),
    detour_factor: num(box.detour_factor) ?? 1.3,
    avg_speed_kmh: num(box.avg_speed_kmh) ?? 30,
  };
}

export type ConfigValues = Record<Exclude<keyof ProviderConfig, "fallback_provider" | "primary_provider">, string> & {
  primary_provider: string;
  fallback_provider: string;
};

export const configValues = (config: ProviderConfig): ConfigValues => ({
  primary_provider: config.primary_provider,
  fallback_provider: config.fallback_provider ?? "",
  geocode_daily_quota: String(config.geocode_daily_quota),
  routing_daily_quota: String(config.routing_daily_quota),
  geocode_cache_days: String(config.geocode_cache_days),
  country_default: config.country_default,
  detour_factor: String(config.detour_factor),
  avg_speed_kmh: String(config.avg_speed_kmh),
});

const INT = /^\d+$/;
const DEC = /^\d+(\.\d+)?$/;

/*
 * Problems keyed by field → message key
 * under maps.errors.
 */
export function configProblems(values: ConfigValues): Partial<Record<keyof ConfigValues, string>> {
  const problems: Partial<Record<keyof ConfigValues, string>> = {};

  for (const key of ["geocode_daily_quota", "routing_daily_quota"] as const) {
    if (!INT.test(values[key].trim())) problems[key] = "maps.errors.wholeNumber";
  }

  if (!INT.test(values.geocode_cache_days.trim()) || Number(values.geocode_cache_days) < 1) problems.geocode_cache_days = "maps.errors.atLeastOne";
  if (!DEC.test(values.detour_factor.trim()) || Number(values.detour_factor) < 1) problems.detour_factor = "maps.errors.detour";
  if (!DEC.test(values.avg_speed_kmh.trim()) || Number(values.avg_speed_kmh) <= 0) problems.avg_speed_kmh = "maps.errors.positive";
  if (values.country_default.trim() && !/^[A-Za-z]{2}$/.test(values.country_default.trim())) problems.country_default = "maps.errors.country";
  if (values.fallback_provider && values.fallback_provider === values.primary_provider) problems.fallback_provider = "maps.errors.sameProvider";

  return problems;
}

/*
 * PATCH body: only what changed.
 */
export function configBody(values: ConfigValues, before: ProviderConfig): Partial<ProviderConfig> {
  const next: ProviderConfig = {
    primary_provider: values.primary_provider,
    fallback_provider: values.fallback_provider || null,
    geocode_daily_quota: Number(values.geocode_daily_quota),
    routing_daily_quota: Number(values.routing_daily_quota),
    geocode_cache_days: Number(values.geocode_cache_days),
    country_default: values.country_default.trim().toUpperCase(),
    detour_factor: Number(values.detour_factor),
    avg_speed_kmh: Number(values.avg_speed_kmh),
  };
  const body: Partial<ProviderConfig> = {};

  for (const key of Object.keys(next) as (keyof ProviderConfig)[]) {
    if (next[key] !== before[key]) (body as Box)[key] = next[key];
  }

  return body;
}

// ---------- tracking settings (§1) ----------
export interface TrackingSettings {
  ping_interval_seconds: number;
  stale_after_seconds: number;
  require_driver_consent: boolean;
  tracking_link_ttl_minutes: number;
  tracking_link_max_hours: number;
  pod_default_policy: PodPolicy;
  otp_ttl_minutes: number;
  otp_length: number;
}

const isPolicy = (value: unknown): value is PodPolicy => typeof value === "string" && (POD_POLICIES as readonly string[]).includes(value);

export function mapSettings(data: unknown): TrackingSettings {
  const box = boxOf(data);

  return {
    ping_interval_seconds: num(box.ping_interval_seconds) ?? 15,
    stale_after_seconds: num(box.stale_after_seconds) ?? 95,
    require_driver_consent: box.require_driver_consent !== false,
    tracking_link_ttl_minutes: num(box.tracking_link_ttl_minutes) ?? 60,
    tracking_link_max_hours: num(box.tracking_link_max_hours) ?? 12,
    pod_default_policy: isPolicy(box.pod_default_policy) ? box.pod_default_policy : "any",
    otp_ttl_minutes: num(box.otp_ttl_minutes) ?? 10,
    otp_length: num(box.otp_length) ?? 4,
  };
}

export type SettingsNumberKey = Exclude<keyof TrackingSettings, "require_driver_consent" | "pod_default_policy">;

export const SETTINGS_NUMBERS: SettingsNumberKey[] = ["ping_interval_seconds", "stale_after_seconds", "tracking_link_ttl_minutes", "tracking_link_max_hours", "otp_ttl_minutes", "otp_length"];

const SETTINGS_RANGE: Record<SettingsNumberKey, [number, number]> = {
  ping_interval_seconds: [5, 60],
  stale_after_seconds: [10, 3600],
  tracking_link_ttl_minutes: [1, 1440],
  tracking_link_max_hours: [1, 72],
  otp_ttl_minutes: [1, 60],
  otp_length: [4, 8],
};

export const settingsRange = (key: SettingsNumberKey): [number, number] => SETTINGS_RANGE[key];

export function settingsProblems(values: Record<SettingsNumberKey, string>): Partial<Record<SettingsNumberKey, [number, number]>> {
  const problems: Partial<Record<SettingsNumberKey, [number, number]>> = {};

  for (const key of SETTINGS_NUMBERS) {
    const [min, max] = SETTINGS_RANGE[key];
    const text = values[key].trim();

    if (!INT.test(text) || Number(text) < min || Number(text) > max) problems[key] = [min, max];
  }

  return problems;
}

// ---------- generic scalar objects (retention policy) ----------
export type Scalar = string | number | boolean;

export function scalarEntries(data: unknown): [string, Scalar][] {
  return Object.entries(boxOf(data)).filter((entry): entry is [string, Scalar] => {
    const [key, value] = entry;

    return !key.endsWith("_id") && key !== "id" && !key.endsWith("_at") && ["string", "number", "boolean"].includes(typeof value);
  });
}

/*
 * Changed keys only, numbers kept as numbers.
 */
export function changedScalars(before: [string, Scalar][], values: Record<string, Scalar>): Box {
  const body: Box = {};

  for (const [key, old] of before) {
    const next = values[key];

    if (next === undefined) continue;

    const typed = typeof old === "number" ? Number(next) : next;

    if (typed !== old && !(typeof typed === "number" && Number.isNaN(typed))) body[key] = typed;
  }

  return body;
}

// ---------- provider health / fallback ----------
export interface ProviderHealth {
  code: string;
  healthy: boolean;
  failures: number;
  lastError: string;
  lastFailureAt: string | null;
  openUntil: string | null;
}

export function mapHealth(data: unknown): ProviderHealth[] {
  const rows: Box[] = Array.isArray(data) || rowsOf(data).length ? rowsOf(data) : Object.entries(boxOf(data)).map(([code, value]): Box => ({ code, ...boxOf(value) }));

  return rows
    .map((row) => {
      const status = str(row.status ?? row.state).toLowerCase();
      const healthy = row.healthy !== undefined ? row.healthy === true : row.available !== undefined ? row.available === true : !["open", "down", "unhealthy", "tripped", "failing"].includes(status);

      return {
        code: str(row.code ?? row.provider),
        healthy,
        failures: num(row.consecutive_failures ?? row.failures ?? row.failure_count) ?? 0,
        lastError: str(row.last_error),
        lastFailureAt: row.last_failure_at ? str(row.last_failure_at) : null,
        openUntil: row.open_until || row.circuit_open_until ? str(row.open_until ?? row.circuit_open_until) : null,
      };
    })
    .filter((row) => row.code);
}

export const isMapLess = (data: unknown): boolean => boxOf(data).map_less === true;

export interface TileConfig {
  url: string;
  attribution: string;
  maxZoom: number;
}

export const OSM_TILES: TileConfig = {
  url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
};

/*
 * Only http(s) tile templates are used; anything
 * else falls back to OpenStreetMap.
 */
export function mapTileConfig(data: unknown): TileConfig {
  const box = boxOf(data);
  const url = str(box.url ?? box.tile_url ?? box.url_template ?? box.template);

  return {
    url: /^https?:\/\//.test(url) && url.includes("{z}") ? url : OSM_TILES.url,
    attribution: str(box.attribution) || OSM_TILES.attribution,
    maxZoom: num(box.max_zoom) ?? OSM_TILES.maxZoom,
  };
}

// ---------- driver locations (§4) ----------
export interface DriverLocation {
  driverId: string;
  driverName: string;
  lat: number;
  lng: number;
  heading: number | null;
  speedKmh: number | null;
  recordedAt: string;
  ageSeconds: number | null;
  stale: boolean;
}

export function mapLocations(data: unknown): DriverLocation[] {
  return rowsOf(data)
    .map((row) => ({
      driverId: str(row.driver_id),
      driverName: str(row.driver_name ?? row.name),
      lat: num(row.lat) ?? NaN,
      lng: num(row.lng) ?? NaN,
      heading: num(row.heading),
      speedKmh: num(row.speed_kmh),
      recordedAt: str(row.recorded_at),
      ageSeconds: num(row.age_seconds),
      stale: row.stale === true,
    }))
    .filter((row) => row.driverId && Number.isFinite(row.lat) && Number.isFinite(row.lng));
}

/*
 * One `location` event: replaces the driver's
 * row (snapshot events may carry many).
 */
export function mergeLocations(current: DriverLocation[], incoming: DriverLocation[]): DriverLocation[] {
  const byDriver = new Map(current.map((row) => [row.driverId, row]));

  for (const row of incoming) byDriver.set(row.driverId, { ...byDriver.get(row.driverId), ...row, driverName: row.driverName || byDriver.get(row.driverId)?.driverName || "" });

  return [...byDriver.values()].sort((a, b) => a.driverName.localeCompare(b.driverName));
}

export interface LocationHistory {
  points: [number, number][];
  distanceKm: number | null;
  summarizedDays: string[];
}

export function mapHistory(data: unknown): LocationHistory {
  const box = boxOf(data);
  const raw = Array.isArray(data) ? rowsOf(data) : rowsOf(box.points ?? box.items ?? []);
  const points = raw.map((row) => [num(row.lat), num(row.lng)] as const).filter((pair): pair is readonly [number, number] => pair[0] !== null && pair[1] !== null).map(([lat, lng]) => [lat, lng] as [number, number]);
  const meters = num(box.distance_m ?? box.total_distance_m);
  const km = num(box.distance_km ?? box.total_distance_km) ?? (meters !== null ? meters / 1000 : null);
  const days = Array.isArray(box.summarized_days) ? (box.summarized_days as unknown[]).map(str) : [];

  return { points, distanceKm: km, summarizedDays: days };
}

/*
 * History is limited to 7 days (§4).
 */
export function historyRangeProblem(from: string, to: string): "order" | "tooLong" | null {
  if (!from || !to) return null;

  const start = Date.parse(from);
  const end = Date.parse(to);

  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  if (end < start) return "order";
  if (end - start > 7 * 24 * 3600 * 1000) return "tooLong";

  return null;
}

// ---------- consents ----------
export interface Consent {
  id: string;
  driverId: string;
  driverName: string;
  grantedAt: string | null;
  revokedAt: string | null;
}

export function mapConsents(data: unknown): Consent[] {
  return rowsOf(data).map((row) => ({
    id: str(row.id),
    driverId: str(row.driver_id),
    driverName: str(row.driver_name ?? boxOf(row.driver).name),
    grantedAt: row.granted_at || row.created_at ? str(row.granted_at ?? row.created_at) : null,
    revokedAt: row.revoked_at ? str(row.revoked_at) : null,
  }));
}

export const readPodPolicy = (data: unknown): PodPolicy => {
  const value = boxOf(data).policy ?? data;

  return isPolicy(value) ? value : "any";
};

// ---------- CRM address check (§2) ----------
export interface AddressCheck {
  geocodable: boolean;
  lat: number | null;
  lng: number | null;
}

export function mapAddressCheck(data: unknown): AddressCheck {
  const box = boxOf(data);
  const lat = num(box.lat ?? box.latitude);
  const lng = num(box.lng ?? box.longitude);

  return { geocodable: box.geocodable === true || (box.geocodable === undefined && lat !== null && lng !== null), lat, lng };
}

/*
 * Ages like "45 s" / "3 min" / "2 h".
 */
export function ageParts(seconds: number | null): { unit: "s" | "min" | "h"; value: number } | null {
  if (seconds === null || seconds < 0) return null;
  if (seconds < 60) return { unit: "s", value: Math.round(seconds) };
  if (seconds < 3600) return { unit: "min", value: Math.floor(seconds / 60) };

  return { unit: "h", value: Math.floor(seconds / 3600) };
}
