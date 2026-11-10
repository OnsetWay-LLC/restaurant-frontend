/*
 * ==========================================
 * PAYMENTS / CONNECTORS / SCALES — SHAPES (N1_PAY)
 * ==========================================
 *
 * As the contract states them; fields the
 * contract leaves open are optional and read
 * defensively (payments.logic.ts).
 */
export type IntentStatus =
  | "requires_payment_method"
  | "requires_confirmation"
  | "requires_action"
  | "processing"
  | "authorized"
  | "succeeded"
  | "canceled"
  | "failed";

export type SourceType = "pos_order" | "drc_order" | "manual";

export interface PaymentRefund {
  id: string;
  amount: string;
  currency?: string | null;
  status?: string | null;
  reason?: string | null;
  note?: string | null;
  created_at?: string | null;
  created_by?: string | null;
}

export interface PaymentDispute {
  id: string;
  intent_id?: string | null;
  amount?: string | null;
  currency?: string | null;
  reason?: string | null;
  status?: string | null;
  note?: string | null;
  evidence_due_by?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  card_brand?: string | null;
  card_last4?: string | null;
}

export interface PaymentIntent {
  id: string;
  config_id: string;
  provider_code: string;
  branch_id: string | null;
  source_type: SourceType;
  source_id: string | null;
  terminal_id: string | null;
  customer_id: string | null;
  amount: string;
  currency: string;
  capture_method: "automatic" | "manual";
  status: IntentStatus;
  amount_captured: string;
  amount_refunded: string;
  fee_amount: string | null;
  fee_estimated: boolean;
  card_brand: string | null;
  card_last4: string | null;
  auth_code: string | null;
  receipt_url: string | null;
  last_error_code: string | null;
  last_error_message: string | null;
  description: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string | null;
  authorized_at: string | null;
  captured_at: string | null;
  canceled_at: string | null;
  refunds?: PaymentRefund[];
  disputes?: PaymentDispute[];
}

export interface PaymentProvider {
  code: string;
  label: string;
  credential_fields: unknown;
}

export interface ProviderConfig {
  id: string;
  provider_code: string;
  display_name: string;
  branch_id: string | null;
  mode: "test" | "live";
  default_currency: string | null;
  capture_method: "automatic" | "manual" | null;
  settings?: Record<string, unknown> | null;
  publishable_key?: string | null;
  has_secret_key: boolean;
  secret_key_hint: string | null;
  has_webhook_secret: boolean;
  webhook_path: string | null;
  last_test_ok: boolean | null;
  last_test_at: string | null;
  last_test_message: string | null;
  is_enabled?: boolean;
  enabled?: boolean;
  is_active?: boolean;
  created_at?: string | null;
}

export interface PaymentFee {
  id: string;
  provider_code: string;
  method_type: string | null;
  currency: string | null;
  percent: string;
  fixed_amount: string | null;
  is_active: boolean;
}

export type ReconKind = "charge" | "refund" | "fee" | "payout" | "dispute" | "other";

export type MatchStatus = "matched" | "amount_mismatch" | "missing_local" | "ignored" | "acknowledged";

export interface ReconLine {
  id: string;
  txn_id?: string | null;
  ref?: string | null;
  kind?: ReconKind | null;
  gross?: string | null;
  fee?: string | null;
  net?: string | null;
  currency?: string | null;
  occurred_at?: string | null;
  match_status: MatchStatus;
  local_amount?: string | null;
  difference?: string | null;
  note?: string | null;
}

export interface Reconciliation {
  id: string;
  config_id: string;
  from?: string | null;
  to?: string | null;
  period_from?: string | null;
  period_to?: string | null;
  status?: string | null;
  source?: string | null;
  note?: string | null;
  created_at?: string | null;
  closed_at?: string | null;
  counts?: Record<string, number> | null;
  counters?: Record<string, number> | null;
  lines?: ReconLine[];
  lines_total?: number | null;
  total?: number | null;
  missing_at_provider?: PaymentIntent[];
  [key: string]: unknown;
}

export type AuthType = "none" | "api_key_header" | "api_key_query" | "bearer" | "basic" | "oauth2_client_credentials";

export interface ConnectorEndpoint {
  id: string;
  code: string;
  name: string;
  method: string;
  path: string;
  query_template?: unknown;
  headers_template?: unknown;
  body_template?: unknown;
  request_mapping?: unknown;
  response_mapping?: unknown;
  success_statuses?: number[] | null;
  idempotent?: boolean;
  is_active?: boolean;
}

export interface Connector {
  id: string;
  code: string;
  name: string;
  description: string | null;
  base_url: string;
  auth_type: AuthType;
  auth_config?: Record<string, unknown> | null;
  default_headers?: Record<string, unknown> | null;
  timeout_ms?: number | null;
  retry_max?: number | null;
  retry_backoff_ms?: number | null;
  is_active?: boolean;
  is_enabled?: boolean;
  enabled?: boolean;
  endpoints?: ConnectorEndpoint[];
  credential_fields_required?: string[];
  credential_fields_set?: string[];
  created_at?: string | null;
}

export interface ConnectorCallResult {
  ok: boolean;
  dry_run?: boolean;
  status?: number | null;
  attempts?: number | null;
  duration_ms?: number | null;
  data?: unknown;
  error?: unknown;
  log_id?: string | null;
  request?: unknown;
}

export interface ConnectorLog {
  id: string;
  connector_id?: string | null;
  endpoint_id?: string | null;
  endpoint_code?: string | null;
  ok?: boolean;
  status?: number | null;
  http_status?: number | null;
  attempts?: number | null;
  duration_ms?: number | null;
  error?: unknown;
  method?: string | null;
  url?: string | null;
  request?: unknown;
  response?: unknown;
  created_at?: string | null;
}

export type ScaleProtocol = "generic_ascii" | "cas_standard" | "mettler_sics" | "toledo_8217" | "custom_regex" | "json";

export type WeightUnit = "kg" | "g" | "lb" | "oz";

export interface ScaleReading {
  id: string;
  weight?: string | null;
  net?: string | null;
  gross?: string | null;
  tare?: string | null;
  unit?: string | null;
  stable?: boolean | null;
  overload?: boolean | null;
  source?: string | null;
  reason?: string | null;
  recorded_at?: string | null;
  created_at?: string | null;
  consumed_at?: string | null;
  purpose?: string | null;
}

export interface Scale {
  id: string;
  branch_id: string;
  terminal_id: string | null;
  device_id: string | null;
  code: string;
  name: string;
  protocol: ScaleProtocol;
  protocol_config?: Record<string, unknown> | null;
  unit: WeightUnit;
  decimals?: number | null;
  capacity?: string | null;
  stable_required?: boolean | null;
  max_age_seconds?: number | null;
  is_active?: boolean;
  online?: boolean;
  has_bridge_token?: boolean;
  last_seen_at?: string | null;
  tare?: string | null;
  tare_value?: string | null;
  last_reading?: ScaleReading | null;
  bridge_token?: string | null;
}

export interface ScaleItemConfig {
  id: string;
  scope: "menu" | "inventory";
  item_id: string;
  item_name?: string | null;
  weigh_unit?: string | null;
  require_scale?: boolean | null;
  tare_default?: string | null;
  tolerance_pct?: string | number | null;
}

export interface Paged<T> {
  items: T[];
  total: number;
}
