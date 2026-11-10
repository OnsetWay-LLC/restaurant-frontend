import {
  describe,
  expect,
  it,
} from "vitest";

import {
  locationRowsOf,
  parseSseChunk,
} from "./maps/live-stream";

import {
  ageParts,
  changedScalars,
  configBody,
  configProblems,
  configValues,
  historyRangeProblem,
  mapAddressCheck,
  mapHealth,
  mapHistory,
  mapLocations,
  mapProviderConfig,
  mapSettings,
  mapTileConfig,
  mergeLocations,
  OSM_TILES,
  readPodPolicy,
  scalarEntries,
  settingsProblems,
} from "./maps/maps-logic";

describe("provider config", () => {
  const config = mapProviderConfig({ primary_provider: "mock", fallback_provider: null, geocode_daily_quota: 0, routing_daily_quota: 100, geocode_cache_days: 30, country_default: "JO", detour_factor: "1.3", avg_speed_kmh: 30 });

  it("reads and round-trips without changes", () => {
    expect(config.detour_factor).toBe(1.3);
    expect(configBody(configValues(config), config)).toEqual({});
  });

  it("sends only changed fields", () => {
    expect(configBody({ ...configValues(config), fallback_provider: "google", country_default: "sa" }, config)).toEqual({ fallback_provider: "google", country_default: "SA" });
  });

  it("validates values", () => {
    const problems = configProblems({ ...configValues(config), geocode_daily_quota: "-1", detour_factor: "0.5", country_default: "JOR", fallback_provider: "mock" });

    expect(problems).toEqual({ geocode_daily_quota: "maps.errors.wholeNumber", detour_factor: "maps.errors.detour", country_default: "maps.errors.country", fallback_provider: "maps.errors.sameProvider" });
  });
});

describe("tracking settings", () => {
  it("defaults and ranges", () => {
    const settings = mapSettings({ ping_interval_seconds: 10, pod_default_policy: "weird" });

    expect(settings.ping_interval_seconds).toBe(10);
    expect(settings.pod_default_policy).toBe("any");
    expect(settingsProblems({ ping_interval_seconds: "3", stale_after_seconds: "95", tracking_link_ttl_minutes: "60", tracking_link_max_hours: "12", otp_ttl_minutes: "10", otp_length: "4" })).toEqual({ ping_interval_seconds: [5, 60] });
  });
});

describe("scalars", () => {
  it("skips ids and dates, keeps numbers typed", () => {
    const entries = scalarEntries({ id: "x", ping_retention_days: 90, enabled: true, updated_at: "2026", nested: {} });

    expect(entries).toEqual([["ping_retention_days", 90], ["enabled", true]]);
    expect(changedScalars(entries, { ping_retention_days: "120", enabled: true })).toEqual({ ping_retention_days: 120 });
  });
});

describe("health / tiles / pod", () => {
  it("reads health rows from an array or a map", () => {
    expect(mapHealth([{ code: "mock", status: "ok" }, { code: "google", status: "open", consecutive_failures: 3 }]).map((row) => [row.code, row.healthy, row.failures])).toEqual([["mock", true, 0], ["google", false, 3]]);
    expect(mapHealth({ mock: { healthy: true } })[0]?.code).toBe("mock");
  });

  it("falls back to OSM tiles", () => {
    expect(mapTileConfig({ url: "javascript:alert(1)" }).url).toBe(OSM_TILES.url);
    expect(mapTileConfig({ tile_url: "https://tiles.example/{z}/{x}/{y}.png" }).url).toBe("https://tiles.example/{z}/{x}/{y}.png");
  });

  it("reads the pod policy", () => {
    expect(readPodPolicy({ policy: "otp" })).toBe("otp");
    expect(readPodPolicy({})).toBe("any");
  });
});

describe("locations", () => {
  it("maps, filters and merges", () => {
    const first = mapLocations([{ driver_id: "d1", driver_name: "Sami", lat: 31.9, lng: 35.9, stale: false }, { driver_id: "d2", lat: null, lng: 1 }]);

    expect(first).toHaveLength(1);

    const merged = mergeLocations(first, mapLocations({ items: [{ driver_id: "d1", lat: 32, lng: 36, stale: true }] }));

    expect(merged[0]).toMatchObject({ driverName: "Sami", lat: 32, stale: true });
  });

  it("reads history with distance in metres", () => {
    expect(mapHistory({ points: [{ lat: 1, lng: 2 }, { lat: 1.1, lng: 2.1 }], distance_m: 2500, summarized_days: ["2026-01-01"] })).toEqual({ points: [[1, 2], [1.1, 2.1]], distanceKm: 2.5, summarizedDays: ["2026-01-01"] });
  });

  it("limits history to 7 days", () => {
    expect(historyRangeProblem("2026-11-01T00:00", "2026-11-09T00:00")).toBe("tooLong");
    expect(historyRangeProblem("2026-11-02T00:00", "2026-11-01T00:00")).toBe("order");
    expect(historyRangeProblem("2026-11-01T00:00", "2026-11-02T00:00")).toBeNull();
  });

  it("ages", () => {
    expect(ageParts(30)).toEqual({ unit: "s", value: 30 });
    expect(ageParts(185)).toEqual({ unit: "min", value: 3 });
    expect(ageParts(7300)).toEqual({ unit: "h", value: 2 });
    expect(ageParts(null)).toBeNull();
  });
});

describe("address check", () => {
  it("geocodable from flag or coordinates", () => {
    expect(mapAddressCheck({ geocodable: false, lat: null })).toEqual({ geocodable: false, lat: null, lng: null });
    expect(mapAddressCheck({ lat: "31.9", lng: "35.9" }).geocodable).toBe(true);
  });
});

describe("sse", () => {
  it("parses events and keeps the tail", () => {
    const { events, rest } = parseSseChunk('event: location\ndata: {"snapshot":true,"items":[]}\n\n: ping\n\nevent: location\ndata: {"dri');

    expect(events).toEqual([{ event: "location", data: '{"snapshot":true,"items":[]}' }]);
    expect(rest).toBe('event: location\ndata: {"dri');
  });

  it("reads location payloads", () => {
    expect(locationRowsOf({ driver_id: "d1" })).toHaveLength(1);
    expect(locationRowsOf({ snapshot: true, items: [{}, {}] })).toHaveLength(2);
    expect(locationRowsOf("x")).toEqual([]);
  });
});
