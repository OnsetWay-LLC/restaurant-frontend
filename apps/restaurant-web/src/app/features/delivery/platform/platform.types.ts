/*
 * ==========================================
 * DELIVERY PLATFORMS (N5_DLV_PLAT)
 * ==========================================
 *
 * Base /delivery/platform. The adapter that
 * reads a platform's webhooks and calls it
 * back, the outbound queue, menu sync and
 * ratings. Amounts are 4-decimal strings.
 * Keys and secrets are never returned — only
 * whether they are set.
 */
export const ADAPTERS = ["generic", "talabat", "careem", "custom_aggregator_1"] as const;

export type AdapterCode = (typeof ADAPTERS)[number];

export const ENVIRONMENTS = ["sandbox", "production"] as const;

export type AdapterEnvironment = (typeof ENVIRONMENTS)[number];

export const AUTH_MODES = ["none", "bearer", "api_key_header", "basic", "oauth_client_credentials"] as const;

export type AuthMode = (typeof AUTH_MODES)[number];

export const VERIFY_MODES = ["hmac_sha256_hex", "hmac_sha256_base64", "shared_token", "bearer_token"] as const;

export type VerifyMode = (typeof VERIFY_MODES)[number];

export const ENDPOINT_ACTIONS = ["accept", "reject", "ready", "dispatched", "cancel", "menu_availability", "menu_push"] as const;

export type EndpointAction = (typeof ENDPOINT_ACTIONS)[number];

export const ENDPOINT_METHODS = ["POST", "PUT", "PATCH"] as const;

export interface EndpointSpec {
  method: (typeof ENDPOINT_METHODS)[number];
  path: string;
  body?: Record<string, unknown>;
  item_fields?: Record<string, unknown>;
}

export type PathMap = Record<string, unknown>;

export type Endpoints = Partial<Record<EndpointAction, EndpointSpec>>;

export interface Readiness {
  ready: boolean;
  missing: string[];
}

export interface CredentialFlags {
  api_key_set: boolean;
  webhook_secret_set: boolean;
}

export interface AdapterConfig {
  provider_id: string;
  provider_name?: string | null;
  adapter: AdapterCode;
  display_name: string | null;
  environment: AdapterEnvironment;
  base_url: string | null;
  auth_mode: AuthMode;
  api_key_header_name: string | null;
  token_url: string | null;
  client_id: string | null;
  verify_mode: VerifyMode;
  signature_header: string | null;
  event_id_path: string | null;
  path_map: PathMap | null;
  endpoints: Endpoints | null;
  effective_path_map?: PathMap | null;
  effective_endpoints?: Endpoints | null;
  webhook_path?: string | null;
  timeout_ms: number;
  max_retries: number;
  menu_sync_enabled: boolean;
  menu_sync_interval_minutes: number;
  is_enabled?: boolean;
  enabled?: boolean;
  readiness?: Readiness;
  credentials?: CredentialFlags;
  last_test_at?: string | null;
  last_test_ok?: boolean | null;
  last_test_message?: string | null;
  last_test_http_status?: number | null;
}

export interface AdapterDefaults {
  adapter: AdapterCode;
  path_map: PathMap;
  endpoints: Endpoints;
  verify_mode: VerifyMode;
  signature_header: string | null;
  note?: string | null;
}

export interface SaveAdapterDto {
  adapter?: AdapterCode;
  display_name?: string | null;
  environment?: AdapterEnvironment;
  base_url?: string | null;
  auth_mode?: AuthMode;
  api_key_header_name?: string | null;
  token_url?: string | null;
  client_id?: string | null;
  verify_mode?: VerifyMode;
  signature_header?: string | null;
  event_id_path?: string | null;
  path_map?: PathMap;
  endpoints?: Endpoints;
  timeout_ms?: number;
  max_retries?: number;
  menu_sync_enabled?: boolean;
  menu_sync_interval_minutes?: number;
}

export interface TestConnectionResult {
  ok: boolean;
  http_status: number | null;
  message: string | null;
}

// ---------- §4 queue ----------
export const QUEUE_STATUSES = ["pending", "sending", "sent", "skipped", "dead_letter", "discarded"] as const;

export type QueueStatus = (typeof QUEUE_STATUSES)[number];

export const QUEUE_ACTIONS = ["accept", "reject", "ready", "dispatched", "cancel", "menu_availability", "menu_push"] as const;

export interface QueueItem {
  id: string;
  provider_id: string;
  provider_name?: string | null;
  branch_id: string | null;
  branch_name?: string | null;
  platform_order_id: string | null;
  external_order_id: string | null;
  action: string;
  payload: unknown;
  status: QueueStatus;
  attempts: number;
  next_attempt_at: string | null;
  last_http_status: number | null;
  last_error: string | null;
  last_response: unknown;
  created_at: string;
  sent_at: string | null;
}

export type QueueStats = Record<QueueStatus, number>;

export interface QueueParams {
  providerId?: string;
  status?: QueueStatus;
  action?: string;
  page: number;
  limit: number;
}

// ---------- §5 menu sync ----------
export interface MenuSyncPreviewRow {
  code: string;
  name: string;
  available: boolean;
  price: string | number | null;
  reason: string | null;
}

export interface MenuSyncStateRow {
  code: string;
  name?: string | null;
  available?: boolean | null;
  price?: string | number | null;
  sent_at?: string | null;
  last_sent_at?: string | null;
}

export interface MenuSyncRunResult {
  branch_id: string;
  mode: "availability" | "full";
  items_total: number;
  items_queued: number;
  queue_ids: string[];
}

// ---------- §7 ratings ----------
export interface RatingRow {
  id: string;
  provider_id: string;
  provider_name?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  external_order_id?: string | null;
  scope: "order" | "item";
  stars: number;
  comment: string | null;
  item_code: string | null;
  item_name: string | null;
  menu_item_id: string | null;
  verified: boolean;
  is_low: boolean;
  rtg_synced_at: string | null;
  created_at?: string | null;
  rated_at?: string | null;
}

export interface RatingSummaryGroup {
  branch_id?: string | null;
  branch_name?: string | null;
  item_code?: string | null;
  item_name?: string | null;
  count: number;
  average: number | string | null;
}

export interface RatingSummary {
  overall: { count: number; average: number | string | null };
  by_branch: RatingSummaryGroup[];
  by_item: RatingSummaryGroup[];
  low_ratings: number | RatingRow[];
}

export interface RatingParams {
  providerId?: string;
  branchId?: string;
  scope?: "order" | "item";
  maxStars?: number;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

export interface SaveRatingDto {
  provider_id: string;
  external_order_id: string;
  order_stars?: number;
  comment?: string;
  items: { code: string; stars: number; comment?: string }[];
}

export interface SaveRatingResult {
  inserted: number;
  duplicates: number;
  order_known: boolean;
}

export interface SyncPendingResult {
  synced: number;
  pending: number;
  sink_bound: boolean;
}
