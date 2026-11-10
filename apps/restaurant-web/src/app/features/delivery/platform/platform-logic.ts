import {
  ADAPTERS,
  ENDPOINT_ACTIONS,
  ENDPOINT_METHODS,
  type AdapterCode,
  type AdapterConfig,
  type AdapterEnvironment,
  type AuthMode,
  type QueueStatus,
  type RatingSummary,
  type SaveAdapterDto,
  type VerifyMode,
} from "./platform.types";

/*
 * ==========================================
 * DELIVERY PLATFORMS — pure logic (N5)
 * ==========================================
 */

/*
 * A list reply: { items, total } or a bare
 * array.
 */
export function pagedOf<T>(data: unknown): { items: T[]; total: number } {
  if (Array.isArray(data)) return { items: data as T[], total: data.length };

  const box = (data && typeof data === "object" ? data : {}) as { items?: unknown; data?: unknown; total?: unknown; meta?: { total?: unknown } };
  const items = (Array.isArray(box.items) ? box.items : Array.isArray(box.data) ? box.data : []) as T[];
  const total = Number(box.total ?? box.meta?.total ?? items.length);

  return { items, total: Number.isFinite(total) ? total : items.length };
}

// ---------- adapter state ----------
export function isEnabled(config: AdapterConfig | null | undefined): boolean {
  return Boolean(config?.is_enabled ?? config?.enabled ?? false);
}

/*
 * The platform stays locked until both keys
 * are set on the Credentials tab.
 */
export function keysMissing(config: AdapterConfig | null | undefined): ("api_key" | "webhook_secret")[] {
  const flags = config?.credentials;
  const missing: ("api_key" | "webhook_secret")[] = [];

  if (!flags?.api_key_set) missing.push("api_key");
  if (!flags?.webhook_secret_set) missing.push("webhook_secret");

  return missing;
}

export function isAdapterCode(value: unknown): value is AdapterCode {
  return typeof value === "string" && (ADAPTERS as readonly string[]).includes(value);
}

/*
 * The third platform's real name lives in
 * display_name; the others have a translated
 * name. Returns the text, or the key to
 * translate.
 */
export function adapterLabel(adapter: AdapterCode, displayName: string | null | undefined): { text: string } | { key: string } {
  const name = displayName?.trim();

  if (adapter === "custom_aggregator_1" && name) return { text: name };

  return { key: `platform.adapters.${adapter}` };
}

/*
 * Field names in readiness.missing[] → a
 * translation key when we know it; otherwise
 * a readable version of the name.
 */
const KNOWN_MISSING = new Set([
  "adapter",
  "base_url",
  "api_key",
  "webhook_secret",
  "signature_header",
  "verify_mode",
  "path_map",
  "endpoints",
  "store_id",
  "external_store_id",
  "client_id",
  "token_url",
  "api_key_header_name",
  "branches",
]);

export function missingLabel(field: string): { key: string } | { text: string } {
  if (KNOWN_MISSING.has(field)) return { key: `platform.missing.${field}` };

  return { text: field.replace(/[._]+/g, " ").trim() };
}

// ---------- validation ----------
export function baseUrlProblem(url: string): "https" | "invalid" | null {
  const value = url.trim();

  if (!value) return null;

  let parsed: URL;

  try {
    parsed = new URL(value);
  } catch {
    return "invalid";
  }

  if (parsed.protocol === "https:") return null;
  if (parsed.protocol === "http:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")) return null;

  return "https";
}

export function parseJsonObject(text: string): { ok: true; value: Record<string, unknown> } | { ok: false } {
  const trimmed = text.trim();

  if (!trimmed) return { ok: true, value: {} };

  try {
    const value: unknown = JSON.parse(trimmed);

    if (value && typeof value === "object" && !Array.isArray(value)) return { ok: true, value: value as Record<string, unknown> };
  } catch {
    // fall through
  }

  return { ok: false };
}

export function parseJson(text: string): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

export const PATH_MAP_KEYS = [
  "event_type",
  "event_map",
  "order_root",
  "id",
  "store_id",
  "placed_at",
  "order_type",
  "pickup_values",
  "collection",
  "restaurant_collects_values",
  "provider_collects_values",
  "customer_name",
  "customer_phone",
  "address",
  "items",
  "item_code",
  "item_name",
  "item_qty",
  "item_price",
  "tax",
  "delivery_fee",
  "discount",
  "promo_code",
  "reason",
  "party",
  "status",
  "status_map",
  "rating_order",
  "rating_comment",
  "rating_items",
  "rating_item_code",
  "rating_item_name",
  "rating_item_stars",
  "rating_item_comment",
] as const;

// Literal values (not paths).
const VALUE_LISTS = new Set(["pickup_values", "restaurant_collects_values", "provider_collects_values"]);

// Paths, possibly several joined.
const PATH_LISTS = new Set(["customer_name", "address"]);

// value → value maps.
const MAPS = new Set(["event_map", "status_map"]);

const DOT_PATH = /^[A-Za-z0-9_$@-]+(\.[A-Za-z0-9_$@-]+)*$/;

export function isDotPath(value: unknown): boolean {
  return typeof value === "string" && DOT_PATH.test(value);
}

export type MapProblem = { key: string; kind: "unknown" | "path" | "list" | "map" };

export function pathMapProblems(map: Record<string, unknown>): MapProblem[] {
  const problems: MapProblem[] = [];

  for (const [key, value] of Object.entries(map)) {
    if (!(PATH_MAP_KEYS as readonly string[]).includes(key)) {
      problems.push({ key, kind: "unknown" });
    } else if (VALUE_LISTS.has(key)) {
      if (!Array.isArray(value) || !value.every((entry) => typeof entry === "string" || typeof entry === "number")) problems.push({ key, kind: "list" });
    } else if (PATH_LISTS.has(key)) {
      const list = Array.isArray(value) ? value : [value];

      if (list.length === 0 || !list.every(isDotPath)) problems.push({ key, kind: "path" });
    } else if (MAPS.has(key)) {
      if (!value || typeof value !== "object" || Array.isArray(value) || !Object.values(value).every((entry) => typeof entry === "string")) problems.push({ key, kind: "map" });
    } else if (!isDotPath(value)) {
      problems.push({ key, kind: "path" });
    }
  }

  return problems;
}

export type EndpointProblem = { key: string; kind: "unknown" | "method" | "path" | "body" | "shape" };

export function endpointProblems(endpoints: Record<string, unknown>): EndpointProblem[] {
  const problems: EndpointProblem[] = [];

  for (const [key, value] of Object.entries(endpoints)) {
    if (!(ENDPOINT_ACTIONS as readonly string[]).includes(key)) {
      problems.push({ key, kind: "unknown" });
      continue;
    }

    if (!value || typeof value !== "object" || Array.isArray(value)) {
      problems.push({ key, kind: "shape" });
      continue;
    }

    const spec = value as { method?: unknown; path?: unknown; body?: unknown };

    if (!(ENDPOINT_METHODS as readonly string[]).includes(String(spec.method ?? ""))) problems.push({ key, kind: "method" });
    if (typeof spec.path !== "string" || !spec.path.startsWith("/")) problems.push({ key, kind: "path" });
    if (spec.body !== undefined && (spec.body === null || typeof spec.body !== "object")) problems.push({ key, kind: "body" });
  }

  return problems;
}

// ---------- the adapter form ----------
export interface AdapterFormValues {
  adapter: AdapterCode | "";
  display_name: string;
  environment: AdapterEnvironment;
  base_url: string;
  auth_mode: AuthMode;
  api_key_header_name: string;
  token_url: string;
  client_id: string;
  verify_mode: VerifyMode;
  signature_header: string;
  event_id_path: string;
  timeout_ms: string;
  max_retries: string;
  menu_sync_enabled: boolean;
  menu_sync_interval_minutes: string;
  path_map: string;
  endpoints: string;
}

const pretty = (value: unknown) => (value && typeof value === "object" && Object.keys(value).length ? JSON.stringify(value, null, 2) : "");

export function adapterFormValues(config: AdapterConfig | null): AdapterFormValues {
  return {
    adapter: config?.adapter ?? "",
    display_name: config?.display_name ?? "",
    environment: config?.environment ?? "sandbox",
    base_url: config?.base_url ?? "",
    auth_mode: config?.auth_mode ?? "none",
    api_key_header_name: config?.api_key_header_name ?? "",
    token_url: config?.token_url ?? "",
    client_id: config?.client_id ?? "",
    verify_mode: config?.verify_mode ?? "hmac_sha256_hex",
    signature_header: config?.signature_header ?? "",
    event_id_path: config?.event_id_path ?? "",
    timeout_ms: String(config?.timeout_ms ?? 10000),
    max_retries: String(config?.max_retries ?? 5),
    menu_sync_enabled: config?.menu_sync_enabled ?? false,
    menu_sync_interval_minutes: String(config?.menu_sync_interval_minutes ?? 15),
    path_map: pretty(config?.path_map),
    endpoints: pretty(config?.endpoints),
  };
}

export type AdapterFormProblem =
  | "adapter"
  | "base_url"
  | "base_url_https"
  | "timeout_ms"
  | "max_retries"
  | "menu_sync_interval_minutes"
  | "path_map_json"
  | "path_map"
  | "endpoints_json"
  | "endpoints";

const intIn = (text: string, min: number, max: number) => /^\d+$/.test(text.trim()) && Number(text) >= min && Number(text) <= max;

export function adapterFormProblems(values: AdapterFormValues): Partial<Record<keyof AdapterFormValues, AdapterFormProblem>> {
  const problems: Partial<Record<keyof AdapterFormValues, AdapterFormProblem>> = {};

  if (!values.adapter) problems.adapter = "adapter";

  const url = baseUrlProblem(values.base_url);

  if (url) problems.base_url = url === "https" ? "base_url_https" : "base_url";
  if (!intIn(values.timeout_ms, 1000, 60000)) problems.timeout_ms = "timeout_ms";
  if (!intIn(values.max_retries, 0, 10)) problems.max_retries = "max_retries";
  if (!intIn(values.menu_sync_interval_minutes, 1, 1440)) problems.menu_sync_interval_minutes = "menu_sync_interval_minutes";

  const map = parseJsonObject(values.path_map);

  if (!map.ok) problems.path_map = "path_map_json";
  else if (pathMapProblems(map.value).length) problems.path_map = "path_map";

  const endpoints = parseJsonObject(values.endpoints);

  if (!endpoints.ok) problems.endpoints = "endpoints_json";
  else if (endpointProblems(endpoints.value).length) problems.endpoints = "endpoints";

  return problems;
}

const orNull = (text: string) => (text.trim() ? text.trim() : null);

/*
 * The PUT body: everything the first time
 * (adapter is required), only what changed
 * afterwards.
 */
export function adapterBody(values: AdapterFormValues, before: AdapterFormValues | null): SaveAdapterDto {
  const full: SaveAdapterDto = {
    adapter: values.adapter || undefined,
    display_name: orNull(values.display_name),
    environment: values.environment,
    base_url: orNull(values.base_url),
    auth_mode: values.auth_mode,
    api_key_header_name: orNull(values.api_key_header_name),
    token_url: orNull(values.token_url),
    client_id: orNull(values.client_id),
    verify_mode: values.verify_mode,
    signature_header: orNull(values.signature_header),
    event_id_path: orNull(values.event_id_path),
    timeout_ms: Number(values.timeout_ms),
    max_retries: Number(values.max_retries),
    menu_sync_enabled: values.menu_sync_enabled,
    menu_sync_interval_minutes: Number(values.menu_sync_interval_minutes),
  };

  const map = parseJsonObject(values.path_map);
  const endpoints = parseJsonObject(values.endpoints);

  if (map.ok) full.path_map = map.value;
  if (endpoints.ok) full.endpoints = endpoints.value as SaveAdapterDto["endpoints"];

  if (!before) return full;

  const body: SaveAdapterDto = {};
  const fieldOf: Partial<Record<keyof SaveAdapterDto, keyof AdapterFormValues>> = {
    adapter: "adapter",
    display_name: "display_name",
    environment: "environment",
    base_url: "base_url",
    auth_mode: "auth_mode",
    api_key_header_name: "api_key_header_name",
    token_url: "token_url",
    client_id: "client_id",
    verify_mode: "verify_mode",
    signature_header: "signature_header",
    event_id_path: "event_id_path",
    timeout_ms: "timeout_ms",
    max_retries: "max_retries",
    menu_sync_enabled: "menu_sync_enabled",
    menu_sync_interval_minutes: "menu_sync_interval_minutes",
    path_map: "path_map",
    endpoints: "endpoints",
  };

  for (const [dtoKey, formKey] of Object.entries(fieldOf) as [keyof SaveAdapterDto, keyof AdapterFormValues][]) {
    const changed = formKey === "path_map" || formKey === "endpoints" ? values[formKey].trim() !== before[formKey].trim() : values[formKey] !== before[formKey];

    if (changed && full[dtoKey] !== undefined) (body as Record<string, unknown>)[dtoKey] = full[dtoKey];
  }

  return body;
}

// ---------- §4 queue ----------
export const QUEUE_TONE: Record<QueueStatus, "active" | "inactive" | "info" | "warning" | "error"> = {
  pending: "info",
  sending: "info",
  sent: "active",
  skipped: "warning",
  dead_letter: "error",
  discarded: "inactive",
};

export function canRetry(status: QueueStatus): boolean {
  return status === "dead_letter" || status === "skipped" || status === "discarded";
}

export function canDiscard(status: QueueStatus): boolean {
  return status === "pending" || status === "dead_letter" || status === "skipped";
}

export function prettyJson(value: unknown): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "string") {
    const parsed = parseJson(value);

    return parsed.ok && parsed.value && typeof parsed.value === "object" ? JSON.stringify(parsed.value, null, 2) : value;
  }

  return JSON.stringify(value, null, 2);
}

// ---------- §7 ratings ----------
export function averageOf(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;

  const number = Number(value);

  return Number.isFinite(number) ? Math.round(number * 100) / 100 : null;
}

export function lowRatingsCount(summary: RatingSummary | undefined): number {
  if (!summary) return 0;

  return Array.isArray(summary.low_ratings) ? summary.low_ratings.length : Number(summary.low_ratings ?? 0);
}

/*
 * Worst first, so problems surface.
 */
export function sortGroupsWorstFirst<T extends { average: number | string | null; count: number }>(groups: T[]): T[] {
  return [...groups].sort((a, b) => (averageOf(a.average) ?? 6) - (averageOf(b.average) ?? 6) || b.count - a.count);
}

export function isLowStars(stars: number): boolean {
  return stars <= 2;
}

/*
 * A manual rating needs an order star or at
 * least one item with a code and stars.
 */
export interface RatingDraftItem {
  code: string;
  stars: number | null;
  comment: string;
}

export function ratingDraftProblem(externalOrderId: string, orderStars: number | null, items: RatingDraftItem[]): "order" | "empty" | "item" | null {
  if (!externalOrderId.trim()) return "order";
  if (items.some((item) => (item.code.trim() && !item.stars) || (!item.code.trim() && item.stars))) return "item";
  if (!orderStars && !items.some((item) => item.code.trim() && item.stars)) return "empty";

  return null;
}
