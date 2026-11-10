import { describe, expect, it } from "vitest";

import {
  adapterBody,
  adapterFormProblems,
  adapterFormValues,
  adapterLabel,
  averageOf,
  baseUrlProblem,
  canDiscard,
  canRetry,
  endpointProblems,
  isEnabled,
  keysMissing,
  lowRatingsCount,
  missingLabel,
  pagedOf,
  parseJsonObject,
  pathMapProblems,
  prettyJson,
  ratingDraftProblem,
  sortGroupsWorstFirst,
} from "./platform/platform-logic";

import type {
  AdapterConfig,
} from "./platform/platform.types";

const config = (patch: Partial<AdapterConfig> = {}): AdapterConfig => ({
  provider_id: "p1",
  adapter: "talabat",
  display_name: null,
  environment: "sandbox",
  base_url: "https://api.example.com",
  auth_mode: "bearer",
  api_key_header_name: null,
  token_url: null,
  client_id: null,
  verify_mode: "hmac_sha256_hex",
  signature_header: "X-Signature",
  event_id_path: "event.id",
  path_map: { id: "order.id" },
  endpoints: null,
  timeout_ms: 10000,
  max_retries: 5,
  menu_sync_enabled: false,
  menu_sync_interval_minutes: 15,
  ...patch,
});

describe("platform adapter state", () => {
  it("reads enabled from either flag", () => {
    expect(isEnabled(config({ is_enabled: true }))).toBe(true);
    expect(isEnabled(config({ enabled: true }))).toBe(true);
    expect(isEnabled(config())).toBe(false);
    expect(isEnabled(null)).toBe(false);
  });

  it("is locked until both keys are set", () => {
    expect(keysMissing(config())).toEqual(["api_key", "webhook_secret"]);
    expect(keysMissing(config({ credentials: { api_key_set: true, webhook_secret_set: false } }))).toEqual(["webhook_secret"]);
    expect(keysMissing(config({ credentials: { api_key_set: true, webhook_secret_set: true } }))).toEqual([]);
  });

  it("names the third platform by its display name", () => {
    expect(adapterLabel("custom_aggregator_1", "Ashyai")).toEqual({ text: "Ashyai" });
    expect(adapterLabel("custom_aggregator_1", " ")).toEqual({ key: "platform.adapters.custom_aggregator_1" });
    expect(adapterLabel("talabat", "x")).toEqual({ key: "platform.adapters.talabat" });
  });

  it("labels missing fields", () => {
    expect(missingLabel("base_url")).toEqual({ key: "platform.missing.base_url" });
    expect(missingLabel("path_map.order_root")).toEqual({ text: "path map order root" });
  });
});

describe("platform validation", () => {
  it("accepts https and local http only", () => {
    expect(baseUrlProblem("")).toBeNull();
    expect(baseUrlProblem("https://x.com")).toBeNull();
    expect(baseUrlProblem("http://localhost:4000")).toBeNull();
    expect(baseUrlProblem("http://x.com")).toBe("https");
    expect(baseUrlProblem("nope")).toBe("invalid");
  });

  it("parses JSON objects only", () => {
    expect(parseJsonObject("")).toEqual({ ok: true, value: {} });
    expect(parseJsonObject('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
    expect(parseJsonObject("[1]")).toEqual({ ok: false });
    expect(parseJsonObject("{")).toEqual({ ok: false });
  });

  it("checks path_map keys and dot paths", () => {
    expect(pathMapProblems({ id: "order.id", customer_name: ["customer.first", "customer.last"], pickup_values: ["pickup"], status_map: { DELIVERED: "delivered" } })).toEqual([]);
    expect(pathMapProblems({ bogus: "a" })).toEqual([{ key: "bogus", kind: "unknown" }]);
    expect(pathMapProblems({ id: "order..id" })).toEqual([{ key: "id", kind: "path" }]);
    expect(pathMapProblems({ pickup_values: "pickup" })).toEqual([{ key: "pickup_values", kind: "list" }]);
    expect(pathMapProblems({ event_map: ["x"] })).toEqual([{ key: "event_map", kind: "map" }]);
    expect(pathMapProblems({ items: "products.0.code" })).toEqual([]);
  });

  it("checks endpoints", () => {
    expect(endpointProblems({ accept: { method: "POST", path: "/orders/{order_id}/accept", body: { prep: "{prep}" } } })).toEqual([]);
    expect(endpointProblems({ nope: { method: "POST", path: "/" } })).toEqual([{ key: "nope", kind: "unknown" }]);
    expect(endpointProblems({ accept: { method: "GET", path: "orders" } })).toEqual([
      { key: "accept", kind: "method" },
      { key: "accept", kind: "path" },
    ]);
    expect(endpointProblems({ cancel: "x" })).toEqual([{ key: "cancel", kind: "shape" }]);
  });
});

describe("adapter form", () => {
  it("requires the adapter and valid numbers", () => {
    const values = { ...adapterFormValues(null), timeout_ms: "500", max_retries: "11", base_url: "http://x.com" };

    expect(adapterFormProblems(values)).toEqual({
      adapter: "adapter",
      timeout_ms: "timeout_ms",
      max_retries: "max_retries",
      base_url: "base_url_https",
    });
  });

  it("sends everything the first time", () => {
    const body = adapterBody({ ...adapterFormValues(null), adapter: "generic", path_map: '{"id":"order.id"}' }, null);

    expect(body.adapter).toBe("generic");
    expect(body.timeout_ms).toBe(10000);
    expect(body.path_map).toEqual({ id: "order.id" });
    expect(body.base_url).toBeNull();
  });

  it("sends only changes afterwards", () => {
    const before = adapterFormValues(config());

    expect(adapterBody(before, before)).toEqual({});
    expect(adapterBody({ ...before, max_retries: "3", display_name: "Talabat JO" }, before)).toEqual({ max_retries: 3, display_name: "Talabat JO" });
    expect(adapterBody({ ...before, path_map: '{"id":"o.id"}' }, before)).toEqual({ path_map: { id: "o.id" } });
  });
});

describe("queue and ratings", () => {
  it("reads lists in both shapes", () => {
    expect(pagedOf([1, 2])).toEqual({ items: [1, 2], total: 2 });
    expect(pagedOf({ items: [1], total: 9 })).toEqual({ items: [1], total: 9 });
    expect(pagedOf(null)).toEqual({ items: [], total: 0 });
  });

  it("allows retry/discard per state", () => {
    expect(canRetry("dead_letter")).toBe(true);
    expect(canRetry("sent")).toBe(false);
    expect(canDiscard("pending")).toBe(true);
    expect(canDiscard("discarded")).toBe(false);
  });

  it("pretty-prints JSON strings and objects", () => {
    expect(prettyJson({ a: 1 })).toBe('{\n  "a": 1\n}');
    expect(prettyJson('{"a":1}')).toBe('{\n  "a": 1\n}');
    expect(prettyJson("timeout")).toBe("timeout");
    expect(prettyJson(null)).toBe("");
  });

  it("summarises ratings", () => {
    expect(averageOf("4.3333")).toBe(4.33);
    expect(averageOf(null)).toBeNull();
    expect(lowRatingsCount({ overall: { count: 1, average: 1 }, by_branch: [], by_item: [], low_ratings: 3 })).toBe(3);
    expect(lowRatingsCount({ overall: { count: 1, average: 1 }, by_branch: [], by_item: [], low_ratings: [] })).toBe(0);
    expect(sortGroupsWorstFirst([{ average: 4, count: 1 }, { average: "2", count: 3 }, { average: null, count: 0 }]).map((group) => group.average)).toEqual(["2", 4, null]);
  });

  it("validates a manual rating", () => {
    expect(ratingDraftProblem("", 5, [])).toBe("order");
    expect(ratingDraftProblem("T-1", null, [])).toBe("empty");
    expect(ratingDraftProblem("T-1", null, [{ code: "B1", stars: null, comment: "" }])).toBe("item");
    expect(ratingDraftProblem("T-1", null, [{ code: "B1", stars: 4, comment: "" }])).toBeNull();
    expect(ratingDraftProblem("T-1", 3, [])).toBeNull();
  });
});
