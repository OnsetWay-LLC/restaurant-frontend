import {
  currencyDecimals,
  formatMoney,
  fromUnits,
  toUnits,
} from "../../lib/money";

import type {
  AuthType,
  Connector,
  ConnectorEndpoint,
  IntentStatus,
  MatchStatus,
  PaymentFee,
  PaymentIntent,
  ProviderConfig,
  ReconKind,
  Reconciliation,
  Scale,
  ScaleItemConfig,
  ScaleProtocol,
  ScaleReading,
  WeightUnit,
} from "./payments-types";

/*
 * ==========================================
 * PAYMENTS — PURE LOGIC (N1_PAY)
 * ==========================================
 *
 * Problems are i18n keys of the
 * restaurant/payments namespace.
 */
export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export type Problems<F extends string> = Partial<Record<F, string>>;

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (!data || typeof data !== "object") return [];

  const box = data as Record<string, unknown>;
  const inner = ["items", "data", "rows", "results"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export function pagedOf<T>(data: unknown): { items: T[]; total: number } {
  const items = listOf<T>(data);
  const total = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>).total : undefined;

  return { items, total: typeof total === "number" && Number.isFinite(total) ? total : items.length };
}

export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

// ---------- money ----------
const MONEY = /^\d+(\.\d{1,4})?$/;

export function cleanAmount(value: string): string {
  return value.trim().replace(",", ".");
}

/*
 * "12.5" JOD → "12.500 JOD" (currency code is
 * shown as is: it is what the customer paid).
 */
export function formatAmount(value: string | number | null | undefined, currency: string | null | undefined, locale: string): string {
  const shown = formatMoney(value, locale, currencyDecimals(currency));

  if (shown === "—" || !currency) return shown;

  return `${shown} ${currency}`;
}

/*
 * A positive amount, ≤ 4 decimals, ≤ max.
 * JOD card amounts must be whole fils ×10
 * (multiples of 0.010, §0).
 */
export function amountProblem(value: string, { required = true, max, currency }: { required?: boolean; max?: string | null; currency?: string | null } = {}): string | null {
  const raw = cleanAmount(value);

  if (!raw) return required ? "errors.amountRequired" : null;
  if (!MONEY.test(raw)) return "errors.amountInvalid";

  const units = toUnits(raw) ?? 0n;

  if (units <= 0n) return "errors.amountPositive";
  if (currency?.toUpperCase() === "JOD" && units % 100n !== 0n) return "errors.amountPrecision";

  const limit = max ? toUnits(max) : null;

  if (limit !== null && units > limit) return "errors.amountTooHigh";

  return null;
}

// ---------- intents ----------
export const INTENT_STATUSES: readonly IntentStatus[] = [
  "requires_payment_method",
  "requires_confirmation",
  "requires_action",
  "processing",
  "authorized",
  "succeeded",
  "canceled",
  "failed",
];

export const INTENT_TONE: Record<IntentStatus, Tone> = {
  requires_payment_method: "warning",
  requires_confirmation: "warning",
  requires_action: "warning",
  processing: "info",
  authorized: "primary",
  succeeded: "success",
  canceled: "neutral",
  failed: "danger",
};

export const SOURCE_TYPES = ["pos_order", "drc_order", "manual"] as const;

export const REFUND_REASONS = ["requested_by_customer", "duplicate", "fraudulent"] as const;

export type RefundReason = (typeof REFUND_REASONS)[number];

/*
 * Only `succeeded` is paid (§0).
 */
export const isPaid = (status: string | null | undefined): boolean => status === "succeeded";

export function refundable(intent: Pick<PaymentIntent, "amount_captured" | "amount_refunded">): string {
  const left = (toUnits(intent.amount_captured) ?? 0n) - (toUnits(intent.amount_refunded) ?? 0n);

  return fromUnits(left > 0n ? left : 0n);
}

export function capturable(intent: Pick<PaymentIntent, "amount" | "amount_captured">): string {
  const left = (toUnits(intent.amount) ?? 0n) - (toUnits(intent.amount_captured) ?? 0n);

  return fromUnits(left > 0n ? left : 0n);
}

const CANCELABLE: readonly IntentStatus[] = ["requires_payment_method", "requires_confirmation", "requires_action", "authorized"];

export type IntentAction = "capture" | "cancel" | "refund";

export function intentActions(intent: PaymentIntent, can: { manage: boolean; refund: boolean }): IntentAction[] {
  const actions: IntentAction[] = [];

  if (can.manage && intent.status === "authorized") actions.push("capture");
  if (can.manage && CANCELABLE.includes(intent.status)) actions.push("cancel");
  if (can.refund && isPaid(intent.status) && (toUnits(refundable(intent)) ?? 0n) > 0n) actions.push("refund");

  return actions;
}

/*
 * "Visa •••• 4242" — never the full number
 * (the server never has it).
 */
export function cardLabel(brand: string | null | undefined, last4: string | null | undefined): string | null {
  const name = text(brand);
  const tail = text(last4);

  if (!name && !tail) return null;

  const pretty = name ? name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, " ") : "";

  return [pretty, tail ? `•••• ${tail}` : ""].filter(Boolean).join(" ");
}

export function refundBody(values: { amount: string; reason: string; note: string }, key: string, max: string): Record<string, unknown> {
  const amount = cleanAmount(values.amount);
  const body: Record<string, unknown> = { idempotency_key: key };

  if (amount && toUnits(amount) !== toUnits(max)) body.amount = amount;
  if (values.reason) body.reason = values.reason;
  if (values.note.trim()) body.note = values.note.trim();

  return body;
}

// ---------- provider configs ----------
export const CONFIG_MODES = ["test", "live"] as const;

export const CAPTURE_METHODS = ["automatic", "manual"] as const;

export const SECRET_FIELDS = ["secret_key", "webhook_secret", "publishable_key"] as const;

export type SecretField = (typeof SECRET_FIELDS)[number];

/*
 * credential_fields may be ["secret_key", …]
 * or [{ name|key|field }] — names only.
 */
export function credentialFieldNames(fields: unknown): string[] {
  if (!Array.isArray(fields)) return [];

  return fields
    .map((field) => {
      if (typeof field === "string") return field;
      if (field && typeof field === "object") {
        const box = field as Record<string, unknown>;

        return text(box.name) || text(box.key) || text(box.field);
      }

      return "";
    })
    .filter(Boolean);
}

export const isMockProvider = (code: string | null | undefined): boolean => code === "mock";

export function configEnabled(row: Pick<ProviderConfig, "is_enabled" | "enabled" | "is_active">): boolean {
  return Boolean(row.is_enabled ?? row.enabled ?? row.is_active ?? false);
}

/*
 * Locked = can't be enabled yet: a real
 * provider without a key, or not tested OK.
 */
export function configBlocker(row: ProviderConfig): "keys" | "test" | null {
  if (isMockProvider(row.provider_code)) return null;
  if (!row.has_secret_key) return "keys";
  if (row.last_test_ok !== true) return "test";

  return null;
}

export interface ConfigValues {
  provider_code: string;
  display_name: string;
  branch_id: string;
  mode: "test" | "live";
  default_currency: string;
  capture_method: "automatic" | "manual";
  secret_key: string;
  webhook_secret: string;
  publishable_key: string;
}

export type ConfigField = "provider_code" | "display_name" | "default_currency" | SecretField;

export function configValues(row: ProviderConfig | null): ConfigValues {
  return {
    provider_code: row?.provider_code ?? "",
    display_name: row?.display_name ?? "",
    branch_id: row?.branch_id ?? "",
    mode: row?.mode ?? "test",
    default_currency: row?.default_currency ?? "",
    capture_method: row?.capture_method ?? "automatic",
    secret_key: "",
    webhook_secret: "",
    publishable_key: "",
  };
}

const CURRENCY = /^[A-Z]{3}$/;

export function configProblems(values: ConfigValues, fields: readonly string[]): Problems<ConfigField> {
  const problems: Problems<ConfigField> = {};

  if (!values.provider_code) problems.provider_code = "errors.providerRequired";
  if (!values.display_name.trim()) problems.display_name = "errors.nameRequired";
  else if (values.display_name.trim().length > 100) problems.display_name = "errors.nameTooLong";
  if (values.default_currency && !CURRENCY.test(values.default_currency)) problems.default_currency = "errors.currencyInvalid";

  for (const field of SECRET_FIELDS) {
    const value = values[field];

    if (value && /\s/.test(value)) problems[field] = "errors.secretSpaces";
    else if (value && !fields.includes(field)) problems[field] = "errors.secretNotUsed";
  }

  return problems;
}

/*
 * Secrets go only when typed (write-only;
 * blank = keep the stored one).
 */
export function configBody(values: ConfigValues, row: ProviderConfig | null): Record<string, unknown> {
  const before = configValues(row);
  const body: Record<string, unknown> = {};

  if (!row) body.provider_code = values.provider_code;

  const name = values.display_name.trim();

  if (!row || name !== before.display_name) body.display_name = name;
  if (!row ? values.branch_id : values.branch_id !== before.branch_id) body.branch_id = values.branch_id || null;
  if (!row || values.mode !== before.mode) body.mode = values.mode;
  if (!row ? values.default_currency : values.default_currency !== before.default_currency) body.default_currency = values.default_currency || null;
  if (!row || values.capture_method !== before.capture_method) body.capture_method = values.capture_method;

  for (const field of SECRET_FIELDS) {
    if (values[field]) body[field] = values[field];
  }

  return body;
}

/*
 * PATCH that changes a key or the mode turns
 * the provider off and drops the test (§4).
 */
export function configResetsTest(body: Record<string, unknown>): boolean {
  return "mode" in body || "secret_key" in body || "webhook_secret" in body || "publishable_key" in body;
}

// ---------- fees ----------
export interface FeeValues {
  provider_code: string;
  method_type: string;
  currency: string;
  percent: string;
  fixed_amount: string;
  is_active: boolean;
}

export type FeeField = "provider_code" | "currency" | "percent" | "fixed_amount";

export function feeValues(row: PaymentFee | null): FeeValues {
  return {
    provider_code: row?.provider_code ?? "",
    method_type: row?.method_type ?? "",
    currency: row?.currency ?? "",
    percent: row?.percent ? String(Number(row.percent)) : "",
    fixed_amount: row?.fixed_amount ? String(Number(row.fixed_amount)) : "",
    is_active: row?.is_active ?? true,
  };
}

export function feeProblems(values: FeeValues): Problems<FeeField> {
  const problems: Problems<FeeField> = {};
  const percent = cleanAmount(values.percent);

  if (!values.provider_code) problems.provider_code = "errors.providerRequired";
  if (values.currency && !CURRENCY.test(values.currency)) problems.currency = "errors.currencyInvalid";
  if (!percent) problems.percent = "errors.percentRequired";
  else if (!MONEY.test(percent) || Number(percent) > 100) problems.percent = "errors.percentInvalid";
  if (values.fixed_amount && !MONEY.test(cleanAmount(values.fixed_amount))) problems.fixed_amount = "errors.amountInvalid";

  return problems;
}

export function feeBody(values: FeeValues): Record<string, unknown> {
  return {
    provider_code: values.provider_code,
    method_type: values.method_type.trim() || null,
    currency: values.currency || null,
    percent: cleanAmount(values.percent),
    fixed_amount: values.fixed_amount ? cleanAmount(values.fixed_amount) : null,
    is_active: values.is_active,
  };
}

// ---------- reconciliation ----------
export const MATCH_STATUSES: readonly MatchStatus[] = ["matched", "amount_mismatch", "missing_local", "ignored", "acknowledged"];

export const MATCH_TONE: Record<MatchStatus, Tone> = {
  matched: "success",
  amount_mismatch: "danger",
  missing_local: "warning",
  ignored: "neutral",
  acknowledged: "info",
};

export const RECON_KINDS: readonly ReconKind[] = ["charge", "refund", "fee", "payout", "dispute", "other"];

/*
 * A difference that still blocks closing.
 */
export const isOpenDifference = (status: MatchStatus): boolean => status === "amount_mismatch" || status === "missing_local";

export function periodProblem(from: string, to: string): string | null {
  if (!from || !to) return "errors.periodRequired";
  if (to < from) return "errors.periodOrder";

  return null;
}

export function reconPeriod(row: Reconciliation): { from: string | null; to: string | null } {
  const pick = (...values: unknown[]) => values.map(text).find(Boolean) ?? null;

  return { from: pick(row.from, row.period_from, row.date_from), to: pick(row.to, row.period_to, row.date_to) };
}

export const isReconClosed = (row: Pick<Reconciliation, "status" | "closed_at">): boolean => row.status === "closed" || Boolean(row.closed_at);

/*
 * Counters may sit under counts / counters or
 * at the top level as <status>_count.
 */
export function reconCounts(row: Reconciliation): Record<MatchStatus | "missing_at_provider", number> {
  const box = (row.counts ?? row.counters ?? {}) as Record<string, unknown>;
  const read = (key: string): number => {
    const value = box[key] ?? box[`${key}_count`] ?? row[`${key}_count`] ?? row[key];

    return typeof value === "number" && Number.isFinite(value) ? value : 0;
  };
  const missing = Array.isArray(row.missing_at_provider) ? row.missing_at_provider.length : 0;

  return {
    matched: read("matched"),
    amount_mismatch: read("amount_mismatch"),
    missing_local: read("missing_local"),
    ignored: read("ignored"),
    acknowledged: read("acknowledged"),
    missing_at_provider: Math.max(missing, typeof (box.missing_at_provider ?? row.missing_at_provider_count) === "number" ? Number(box.missing_at_provider ?? row.missing_at_provider_count) : 0),
  };
}

export function noteProblem(note: string, min = 3, max = 500): string | null {
  const value = note.trim();

  if (value.length < min) return "errors.noteShort";
  if (value.length > max) return "errors.noteLong";

  return null;
}

// ---------- disputes ----------
export const DISPUTE_STATUSES = ["warning_needs_response", "needs_response", "under_review", "warning_under_review", "won", "lost", "warning_closed"] as const;

export function disputeTone(status: string | null | undefined): Tone {
  if (status === "won") return "success";
  if (status === "lost") return "danger";
  if (status?.includes("needs_response")) return "warning";
  if (status?.includes("review")) return "info";

  return "neutral";
}

// ---------- connectors ----------
export const AUTH_TYPES: readonly AuthType[] = ["none", "api_key_header", "api_key_query", "bearer", "basic", "oauth2_client_credentials"];

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;

export const TRANSFORMS = ["string", "number", "boolean", "upper", "lower", "trim", "iso_date", "json"] as const;

export function credentialFieldsFor(auth: AuthType): string[] {
  switch (auth) {
    case "api_key_header":
    case "api_key_query":
      return ["api_key"];
    case "bearer":
      return ["token"];
    case "basic":
      return ["username", "password"];
    case "oauth2_client_credentials":
      return ["client_id", "client_secret"];
    default:
      return [];
  }
}

export function connectorEnabled(row: Pick<Connector, "is_active" | "is_enabled" | "enabled">): boolean {
  return Boolean(row.is_active ?? row.is_enabled ?? row.enabled ?? false);
}

/*
 * Codes are made from the name (never typed,
 * never shown): a-z 0-9 - _.
 */
export function makeCode(name: string, tail: string, prefix: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  return `${slug || prefix}-${tail}`.slice(0, 60);
}

export function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());

    return url.protocol === "https:" && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/*
 * A JSON text box: "" = none; else the value
 * must parse and be of the wanted kind.
 */
export function parseJson(textValue: string, kind: "object" | "objectOrArray" | "array"): { value: unknown; problem: string | null } {
  const raw = textValue.trim();

  if (!raw) return { value: undefined, problem: null };

  let value: unknown;

  try {
    value = JSON.parse(raw);
  } catch {
    return { value: undefined, problem: "errors.jsonInvalid" };
  }

  const isArray = Array.isArray(value);
  const isObject = Boolean(value) && typeof value === "object" && !isArray;

  if (kind === "object" && !isObject) return { value: undefined, problem: "errors.jsonObject" };
  if (kind === "array" && !isArray) return { value: undefined, problem: "errors.jsonArray" };
  if (kind === "objectOrArray" && !isObject && !isArray) return { value: undefined, problem: "errors.jsonObjectOrArray" };

  return { value, problem: null };
}

/*
 * Header / query templates: { "name": "text" }.
 */
export function stringMapProblem(textValue: string): string | null {
  const { value, problem } = parseJson(textValue, "object");

  if (problem) return problem;
  if (value && Object.values(value as Record<string, unknown>).some((item) => typeof item !== "string" && typeof item !== "number" && typeof item !== "boolean")) return "errors.jsonFlat";

  return null;
}

/*
 * Mapping rules (§7): an array of
 * { to, from | value | default, transform?, required? }.
 */
export function mappingProblem(textValue: string): string | null {
  const { value, problem } = parseJson(textValue, "array");

  if (problem) return problem;
  if (!value) return null;

  for (const rule of value as unknown[]) {
    if (!rule || typeof rule !== "object" || Array.isArray(rule)) return "errors.mappingRule";

    const box = rule as Record<string, unknown>;

    if (!text(box.to)) return "errors.mappingTo";
    if (!("from" in box) && !("value" in box) && !("default" in box)) return "errors.mappingSource";
    if (box.transform !== undefined && !(TRANSFORMS as readonly unknown[]).includes(box.transform)) return "errors.mappingTransform";
    if (box.required !== undefined && typeof box.required !== "boolean") return "errors.mappingRequired";
  }

  return null;
}

export const jsonText = (value: unknown): string => (value === undefined || value === null ? "" : JSON.stringify(value, null, 2));

export interface ConnectorValues {
  name: string;
  description: string;
  base_url: string;
  auth_type: AuthType;
  header_name: string;
  param_name: string;
  token_url: string;
  scope: string;
  client_auth: "basic" | "body";
  default_headers: string;
  timeout_ms: string;
  retry_max: string;
  retry_backoff_ms: string;
}

export type ConnectorField = "name" | "base_url" | "header_name" | "param_name" | "token_url" | "default_headers" | "timeout_ms" | "retry_max" | "retry_backoff_ms";

const configText = (row: Connector | null, key: string): string => text((row?.auth_config ?? {})[key]);

export function connectorValues(row: Connector | null): ConnectorValues {
  return {
    name: row?.name ?? "",
    description: row?.description ?? "",
    base_url: row?.base_url ?? "",
    auth_type: row?.auth_type ?? "none",
    header_name: configText(row, "header_name"),
    param_name: configText(row, "param_name"),
    token_url: configText(row, "token_url"),
    scope: configText(row, "scope"),
    client_auth: configText(row, "client_auth") === "body" ? "body" : "basic",
    default_headers: row?.default_headers && Object.keys(row.default_headers).length ? jsonText(row.default_headers) : "",
    timeout_ms: row?.timeout_ms != null ? String(row.timeout_ms) : "",
    retry_max: row?.retry_max != null ? String(row.retry_max) : "",
    retry_backoff_ms: row?.retry_backoff_ms != null ? String(row.retry_backoff_ms) : "",
  };
}

const INT = /^\d+$/;

export function connectorProblems(values: ConnectorValues): Problems<ConnectorField> {
  const problems: Problems<ConnectorField> = {};

  if (!values.name.trim()) problems.name = "errors.nameRequired";
  else if (values.name.trim().length > 150) problems.name = "errors.nameTooLong";
  if (!values.base_url.trim()) problems.base_url = "errors.urlRequired";
  else if (!isHttpsUrl(values.base_url)) problems.base_url = "errors.urlHttps";
  if (values.auth_type === "api_key_header" && !values.header_name.trim()) problems.header_name = "errors.headerName";
  if (values.auth_type === "api_key_query" && !values.param_name.trim()) problems.param_name = "errors.paramName";
  if (values.auth_type === "oauth2_client_credentials" && !isHttpsUrl(values.token_url)) problems.token_url = "errors.urlHttps";

  const headers = stringMapProblem(values.default_headers);

  if (headers) problems.default_headers = headers;
  if (values.timeout_ms && (!INT.test(values.timeout_ms) || Number(values.timeout_ms) < 500 || Number(values.timeout_ms) > 60000)) problems.timeout_ms = "errors.timeoutRange";
  if (values.retry_max && (!INT.test(values.retry_max) || Number(values.retry_max) > 5)) problems.retry_max = "errors.retryRange";
  if (values.retry_backoff_ms && (!INT.test(values.retry_backoff_ms) || Number(values.retry_backoff_ms) > 60000)) problems.retry_backoff_ms = "errors.backoffRange";

  return problems;
}

export function connectorBody(values: ConnectorValues, row: Connector | null, code: string): Record<string, unknown> {
  const auth: Record<string, unknown> = {};

  if (values.auth_type === "api_key_header") auth.header_name = values.header_name.trim();
  if (values.auth_type === "api_key_query") auth.param_name = values.param_name.trim();
  if (values.auth_type === "oauth2_client_credentials") {
    auth.token_url = values.token_url.trim();
    if (values.scope.trim()) auth.scope = values.scope.trim();
    auth.client_auth = values.client_auth;
  }

  const body: Record<string, unknown> = {
    name: values.name.trim(),
    description: values.description.trim() || null,
    base_url: values.base_url.trim(),
    auth_type: values.auth_type,
    auth_config: auth,
    default_headers: parseJson(values.default_headers, "object").value ?? {},
  };

  if (values.timeout_ms) body.timeout_ms = Number(values.timeout_ms);
  if (values.retry_max) body.retry_max = Number(values.retry_max);
  if (values.retry_backoff_ms) body.retry_backoff_ms = Number(values.retry_backoff_ms);
  if (!row) body.code = code;

  return body;
}

export function credentialProblems(fields: readonly string[], values: Record<string, string>): string | null {
  if (!fields.length) return "errors.noCredentials";
  if (fields.some((field) => !values[field]?.trim())) return "errors.credentialsAll";

  return null;
}

export interface EndpointValues {
  name: string;
  method: string;
  path: string;
  query_template: string;
  headers_template: string;
  body_template: string;
  request_mapping: string;
  response_mapping: string;
  success_statuses: string;
  idempotent: boolean;
  is_active: boolean;
}

export type EndpointField = "name" | "path" | "query_template" | "headers_template" | "body_template" | "request_mapping" | "response_mapping" | "success_statuses";

export function endpointValues(row: ConnectorEndpoint | null): EndpointValues {
  return {
    name: row?.name ?? "",
    method: row?.method?.toUpperCase() ?? "GET",
    path: row?.path ?? "/",
    query_template: jsonText(row?.query_template),
    headers_template: jsonText(row?.headers_template),
    body_template: jsonText(row?.body_template),
    request_mapping: jsonText(row?.request_mapping),
    response_mapping: jsonText(row?.response_mapping),
    success_statuses: (row?.success_statuses ?? []).join(", "),
    idempotent: row?.idempotent ?? false,
    is_active: row?.is_active ?? true,
  };
}

export function statusesOf(value: string): number[] | null {
  const parts = value.split(/[\s,]+/).filter(Boolean);

  if (parts.some((part) => !INT.test(part) || Number(part) < 100 || Number(part) > 599)) return null;

  return [...new Set(parts.map(Number))];
}

export function endpointProblems(values: EndpointValues): Problems<EndpointField> {
  const problems: Problems<EndpointField> = {};

  if (!values.name.trim()) problems.name = "errors.nameRequired";
  if (!values.path.trim().startsWith("/")) problems.path = "errors.pathSlash";
  else if (/\s/.test(values.path.trim())) problems.path = "errors.pathSpaces";

  const query = stringMapProblem(values.query_template);
  const headers = stringMapProblem(values.headers_template);
  const body = parseJson(values.body_template, "objectOrArray").problem;
  const request = mappingProblem(values.request_mapping);
  const response = mappingProblem(values.response_mapping);

  if (query) problems.query_template = query;
  if (headers) problems.headers_template = headers;
  if (body) problems.body_template = body;
  if (request) problems.request_mapping = request;
  if (response) problems.response_mapping = response;
  if (values.success_statuses.trim() && !statusesOf(values.success_statuses)) problems.success_statuses = "errors.statuses";

  return problems;
}

export function endpointBody(values: EndpointValues, row: ConnectorEndpoint | null, code: string): Record<string, unknown> {
  const json = (value: string, kind: "object" | "objectOrArray" | "array") => parseJson(value, kind).value ?? null;
  const body: Record<string, unknown> = {
    name: values.name.trim(),
    method: values.method,
    path: values.path.trim(),
    query_template: json(values.query_template, "object"),
    headers_template: json(values.headers_template, "object"),
    body_template: json(values.body_template, "objectOrArray"),
    request_mapping: json(values.request_mapping, "array"),
    response_mapping: json(values.response_mapping, "array"),
    success_statuses: values.success_statuses.trim() ? statusesOf(values.success_statuses) : null,
    idempotent: values.idempotent,
    is_active: values.is_active,
  };

  if (!row) body.code = code;

  return body;
}

/*
 * Logs: the HTTP status, wherever it sits.
 */
export function errorText(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const box = value as Record<string, unknown>;

    return text(box.message) || text(box.code) || JSON.stringify(value);
  }

  return String(value);
}

// ---------- scales ----------
/*
 * The bridge program posts readings here with
 * its token (§8.3).
 */
export const bridgeAddress = (id: string): string => `/api/v1/devices/scales/${id}/readings`;

export const SCALE_PROTOCOLS: readonly ScaleProtocol[] = ["generic_ascii", "cas_standard", "mettler_sics", "toledo_8217", "custom_regex", "json"];

export const WEIGHT_UNITS: readonly WeightUnit[] = ["kg", "g", "lb", "oz"];

const WEIGHT = /^\d+(\.\d{1,4})?$/;

export function weightProblem(value: string, { required = true, allowZero = false }: { required?: boolean; allowZero?: boolean } = {}): string | null {
  const raw = cleanAmount(value);

  if (!raw) return required ? "errors.weightRequired" : null;
  if (!WEIGHT.test(raw)) return "errors.weightInvalid";
  if (!allowZero && Number(raw) <= 0) return "errors.weightPositive";

  return null;
}

export interface ScaleValues {
  name: string;
  branch_id: string;
  terminal_id: string;
  protocol: ScaleProtocol;
  protocol_config: string;
  unit: WeightUnit;
  decimals: string;
  capacity: string;
  stable_required: boolean;
  max_age_seconds: string;
}

export type ScaleField = "name" | "branch_id" | "protocol_config" | "decimals" | "capacity" | "max_age_seconds";

export function scaleValues(row: Scale | null, branchId = ""): ScaleValues {
  return {
    name: row?.name ?? "",
    branch_id: row?.branch_id ?? branchId,
    terminal_id: row?.terminal_id ?? "",
    protocol: row?.protocol ?? "generic_ascii",
    protocol_config: row?.protocol_config && Object.keys(row.protocol_config).length ? jsonText(row.protocol_config) : "",
    unit: row?.unit ?? "kg",
    decimals: row?.decimals != null ? String(row.decimals) : "",
    capacity: row?.capacity ? String(Number(row.capacity)) : "",
    stable_required: row?.stable_required ?? true,
    max_age_seconds: row?.max_age_seconds != null ? String(row.max_age_seconds) : "",
  };
}

export function scaleProblems(values: ScaleValues): Problems<ScaleField> {
  const problems: Problems<ScaleField> = {};

  if (!values.name.trim()) problems.name = "errors.nameRequired";
  else if (values.name.trim().length > 100) problems.name = "errors.nameTooLong";
  if (!values.branch_id) problems.branch_id = "errors.branchRequired";

  const config = parseJson(values.protocol_config, "object").problem;

  if (config) problems.protocol_config = config;
  else if (values.protocol === "custom_regex" && !values.protocol_config.trim()) problems.protocol_config = "errors.patternRequired";
  if (values.decimals && (!INT.test(values.decimals) || Number(values.decimals) > 4)) problems.decimals = "errors.decimalsRange";

  const capacity = weightProblem(values.capacity, { required: false });

  if (capacity) problems.capacity = capacity;
  if (values.max_age_seconds && (!INT.test(values.max_age_seconds) || Number(values.max_age_seconds) < 1 || Number(values.max_age_seconds) > 3600)) problems.max_age_seconds = "errors.maxAgeRange";

  return problems;
}

export function scaleBody(values: ScaleValues, row: Scale | null, code: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    name: values.name.trim(),
    terminal_id: values.terminal_id || null,
    protocol: values.protocol,
    protocol_config: parseJson(values.protocol_config, "object").value ?? null,
    unit: values.unit,
    stable_required: values.stable_required,
  };

  if (values.decimals) body.decimals = Number(values.decimals);
  if (values.capacity) body.capacity = cleanAmount(values.capacity);
  if (values.max_age_seconds) body.max_age_seconds = Number(values.max_age_seconds);
  if (!row) {
    body.branch_id = values.branch_id;
    body.code = code;
  }

  return body;
}

export function manualReadingProblems(values: { weight: string; tare: string; reason: string }): Partial<Record<"weight" | "tare" | "reason", string>> {
  const problems: Partial<Record<"weight" | "tare" | "reason", string>> = {};
  const weight = weightProblem(values.weight);
  const tare = weightProblem(values.tare, { required: false, allowZero: true });

  if (weight) problems.weight = weight;
  if (tare) problems.tare = tare;
  if (values.reason.trim().length < 3) problems.reason = "errors.reasonShort";
  else if (values.reason.trim().length > 250) problems.reason = "errors.reasonLong";

  return problems;
}

/*
 * The weight a reading shows: net first.
 */
export function readingWeight(row: ScaleReading | null | undefined): string | null {
  if (!row) return null;

  return text(row.net) || text(row.weight) || text(row.gross) || null;
}

export function formatWeight(value: string | number | null | undefined, unit: string | null | undefined, locale: string, decimals = 3): string {
  if (value === null || value === undefined || value === "") return "—";

  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  return `${new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: decimals }).format(number)} ${unit ?? ""}`.trim();
}

export interface ItemConfigValues {
  scope: "menu" | "inventory";
  item_id: string;
  weigh_unit: string;
  require_scale: boolean;
  tare_default: string;
  tolerance_pct: string;
}

export type ItemConfigField = "item_id" | "tare_default" | "tolerance_pct";

export function itemConfigValues(row: ScaleItemConfig | null): ItemConfigValues {
  return {
    scope: row?.scope ?? "menu",
    item_id: row?.item_id ?? "",
    weigh_unit: row?.weigh_unit ?? "kg",
    require_scale: row?.require_scale ?? true,
    tare_default: row?.tare_default ? String(Number(row.tare_default)) : "",
    tolerance_pct: row?.tolerance_pct != null && row.tolerance_pct !== "" ? String(Number(row.tolerance_pct)) : "",
  };
}

export function itemConfigProblems(values: ItemConfigValues): Problems<ItemConfigField> {
  const problems: Problems<ItemConfigField> = {};
  const tare = weightProblem(values.tare_default, { required: false, allowZero: true });
  const tolerance = cleanAmount(values.tolerance_pct);

  if (!values.item_id) problems.item_id = "errors.itemRequired";
  if (tare) problems.tare_default = tare;
  if (tolerance && (!WEIGHT.test(tolerance) || Number(tolerance) > 100)) problems.tolerance_pct = "errors.percentInvalid";

  return problems;
}

export function itemConfigBody(values: ItemConfigValues): Record<string, unknown> {
  const body: Record<string, unknown> = {
    scope: values.scope,
    item_id: values.item_id,
    weigh_unit: values.weigh_unit,
    require_scale: values.require_scale,
  };

  if (values.tare_default) body.tare_default = cleanAmount(values.tare_default);
  if (values.tolerance_pct) body.tolerance_pct = cleanAmount(values.tolerance_pct);

  return body;
}
