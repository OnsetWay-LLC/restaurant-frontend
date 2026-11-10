/*
 * ==========================================
 * GEO MARKETING — PURE LOGIC (N2_GEO_MKT + G1)
 * ==========================================
 *
 * Checks, request bodies and readers for the
 * geo screens (QR consent, wallet passes,
 * location ping). No React here: covered by
 * geo.logic.test.ts.
 */

// ---------- enums from the contracts ----------
export const PURPOSES = ["data_processing", "marketing_sms", "marketing_whatsapp", "marketing_email", "marketing_push", "location_offers", "wallet_pass"] as const;
export type Purpose = (typeof PURPOSES)[number];

export const OFFER_CHANNELS = ["inline", "wallet", "whatsapp", "sms"] as const;
export type OfferChannel = (typeof OFFER_CHANNELS)[number];

export const PING_RESULTS = ["offer", "throttled", "low_accuracy", "outside_radius", "quiet_hours", "no_offer", "cooldown", "daily_cap"] as const;
export type PingResult = (typeof PING_RESULTS)[number];

export const PLATFORMS = ["apple", "google"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PASS_STATUSES = ["active", "voided"] as const;
export type PassStatus = (typeof PASS_STATUSES)[number];

export const VOID_REASONS = ["admin", "offer_inactive", "consent_withdrawn", "erased", "branch_inactive"] as const;

export const ASSET_KINDS = ["logo", "icon", "strip"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

// Recommended sizes (G1 §2). The server doesn't resize.
export const ASSET_SIZES: Record<AssetKind, { width: number; height: number }> = {
  logo: { width: 320, height: 100 },
  icon: { width: 87, height: 87 },
  strip: { width: 750, height: 288 },
};

export const ASSET_MAX_BYTES = 1024 * 1024;

export const MESSAGING_PROVIDERS = ["twilio_sms", "twilio_whatsapp", "meta_whatsapp"] as const;
export type MessagingProvider = (typeof MESSAGING_PROVIDERS)[number];

export const MESSAGING_STATUSES = ["not_configured", "incomplete", "ready", "active"] as const;
export type MessagingStatus = (typeof MESSAGING_STATUSES)[number];

export const MESSAGING_TONE: Record<MessagingStatus, "neutral" | "warning" | "info" | "success"> = {
  not_configured: "neutral",
  incomplete: "warning",
  ready: "info",
  active: "success",
};

export const CHECK_STATUSES = ["pass", "warn", "fail", "skip", "info"] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];

export const CHECK_TONE: Record<CheckStatus, "success" | "warning" | "danger" | "neutral" | "info"> = {
  pass: "success",
  warn: "warning",
  fail: "danger",
  skip: "neutral",
  info: "info",
};

export const READINESS_LEVELS = ["ready", "ready_with_warnings", "not_ready"] as const;
export type ReadinessLevel = (typeof READINESS_LEVELS)[number];

export const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

// ---------- small helpers ----------
const text = (value: unknown) => (value === null || value === undefined ? "" : String(value).trim());

export function oneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : null;
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

const list = (value: unknown): unknown[] => {
  if (Array.isArray(value)) return value;

  const box = record(value);

  return Array.isArray(box.items) ? box.items : Array.isArray(box.data) ? box.data : [];
};

const num = (value: unknown): number | null => {
  const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : Number.NaN;

  return Number.isFinite(parsed) ? parsed : null;
};

const str = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

/*
 * Server texts come in Arabic and English
 * (message_ar / message_en, text_ar / text_en):
 * the user's language when it's one of them,
 * otherwise English.
 */
export function pickLocalized(row: Record<string, unknown>, base: string, language: string): string {
  const ar = str(row[`${base}_ar`]);
  const en = str(row[`${base}_en`]);

  if (language.startsWith("ar")) return ar ?? en ?? str(row[base]) ?? "";

  return en ?? ar ?? str(row[base]) ?? "";
}

export const isWholeIn = (value: string, min: number, max = Number.MAX_SAFE_INTEGER) => /^\d+$/.test(text(value)) && Number(value) >= min && Number(value) <= max;

export const isHexColor = (value: string) => /^#[0-9a-fA-F]{6}$/.test(text(value));

export function isHttpUrl(value: string, httpsOnly = false): boolean {
  try {
    const url = new URL(text(value));

    return httpsOnly ? url.protocol === "https:" : url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

// ---------- settings (§5.1 #17–18) ----------
export const SETTINGS_SWITCHES = ["enabled", "require_phone_verification", "respect_quiet_hours", "wallet_mock_enabled"] as const;

export const SETTINGS_NUMBERS = {
  default_radius_m: [50, 5000],
  min_accuracy_m: [1, 5000],
  offer_cooldown_minutes: [0, 525600],
  subscriber_cooldown_minutes: [0, 525600],
  daily_cap_per_subscriber: [0, 1000],
  daily_cap_paid_messages: [0, 1000000],
  min_ping_interval_seconds: [0, 86400],
  ping_retention_days: [1, 3650],
  pass_validity_days: [1, 3650],
} as const satisfies Record<string, readonly [number, number]>;

export type SettingsNumber = keyof typeof SETTINGS_NUMBERS;

export const SETTINGS_TEXTS = ["public_base_url", "optout_url_template", "pass_org_name", "pass_description", "pass_brand_color", "pass_text_color"] as const;

export type PaidFirst = "whatsapp" | "sms";

export type GeoSettingsValues = Record<(typeof SETTINGS_SWITCHES)[number], boolean> & Record<SettingsNumber, string> & Record<(typeof SETTINGS_TEXTS)[number], string> & { paid_first: PaidFirst };

export function settingsValuesOf(data: unknown): GeoSettingsValues {
  const box = record(data);
  const order = Array.isArray(box.paid_channel_order) ? box.paid_channel_order : [];
  const values = { paid_first: order[0] === "sms" ? "sms" : "whatsapp" } as GeoSettingsValues;

  for (const key of SETTINGS_SWITCHES) values[key] = box[key] === true;
  for (const key of Object.keys(SETTINGS_NUMBERS) as SettingsNumber[]) values[key] = text(box[key]);
  for (const key of SETTINGS_TEXTS) values[key] = text(box[key]);

  return values;
}

export function settingsProblems(values: GeoSettingsValues): Partial<Record<keyof GeoSettingsValues, string>> {
  const problems: Partial<Record<keyof GeoSettingsValues, string>> = {};

  for (const [key, [min, max]] of Object.entries(SETTINGS_NUMBERS) as [SettingsNumber, readonly [number, number]][]) {
    if (text(values[key]) && !isWholeIn(values[key], min, max)) problems[key] = "geo.validation.range";
  }

  if (text(values.public_base_url) && !isHttpUrl(values.public_base_url)) problems.public_base_url = "geo.validation.url";
  if (text(values.optout_url_template) && (!isHttpUrl(values.optout_url_template.replace("{token}", "t")) || !values.optout_url_template.includes("{token}"))) problems.optout_url_template = "geo.validation.optoutTemplate";

  for (const key of ["pass_brand_color", "pass_text_color"] as const) {
    if (text(values[key]) && !isHexColor(values[key])) problems[key] = "geo.validation.color";
  }

  if (text(values.pass_org_name).length > 100) problems.pass_org_name = "geo.validation.tooLong";
  if (text(values.pass_description).length > 200) problems.pass_description = "geo.validation.tooLong";

  return problems;
}

/*
 * PATCH: only what changed.
 */
export function settingsBody(values: GeoSettingsValues, before: GeoSettingsValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  for (const key of SETTINGS_SWITCHES) if (values[key] !== before[key]) body[key] = values[key];
  for (const key of Object.keys(SETTINGS_NUMBERS) as SettingsNumber[]) if (text(values[key]) !== text(before[key]) && text(values[key])) body[key] = Number(values[key]);
  for (const key of SETTINGS_TEXTS) if (text(values[key]) !== text(before[key])) body[key] = key.startsWith("pass_") && key.endsWith("color") ? text(values[key]).toUpperCase() : text(values[key]);
  if (values.paid_first !== before.paid_first) body.paid_channel_order = values.paid_first === "sms" ? ["sms", "whatsapp"] : ["whatsapp", "sms"];

  return body;
}

/*
 * The guest opt-out page in apps/customer.
 */
export const guestOptoutUrl = (origin: string) => `${origin}/apps/customer/geo/optout/{token}`;

// ---------- fences (#19–20) ----------
export interface FenceValues {
  latitude: string;
  longitude: string;
  radius_m: string;
  is_active: boolean;
  phone: string;
  address: string;
  website: string;
}

const COORD = /^-?\d{1,3}(\.\d{1,8})?$/;

export function fenceProblems(values: FenceValues): Partial<Record<keyof FenceValues, string>> {
  const problems: Partial<Record<keyof FenceValues, string>> = {};
  const lat = text(values.latitude);
  const lng = text(values.longitude);

  if (lat || lng) {
    if (!COORD.test(lat) || Math.abs(Number(lat)) > 90) problems.latitude = "geo.validation.latitude";
    if (!COORD.test(lng) || Math.abs(Number(lng)) > 180) problems.longitude = "geo.validation.longitude";
  }

  if (text(values.radius_m) && !isWholeIn(values.radius_m, 50, 5000)) problems.radius_m = "geo.validation.radius";
  if (values.is_active && (!lat || !lng)) problems.latitude = problems.latitude ?? "geo.validation.coordinatesNeeded";
  if (text(values.website) && !isHttpUrl(values.website)) problems.website = "geo.validation.url";
  if (text(values.address).length > 300) problems.address = "geo.validation.tooLong";
  if (text(values.phone).length > 40) problems.phone = "geo.validation.tooLong";

  return problems;
}

/*
 * PUT body: latitude and longitude always go
 * together (409 GEO_COORDINATES_INCOMPLETE).
 */
export function fenceBody(values: FenceValues, before: FenceValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (text(values.latitude) !== text(before.latitude) || text(values.longitude) !== text(before.longitude)) {
    if (text(values.latitude) && text(values.longitude)) {
      body.latitude = Number(values.latitude);
      body.longitude = Number(values.longitude);
    }
  }

  if (text(values.radius_m) !== text(before.radius_m) && text(values.radius_m)) body.radius_m = Number(values.radius_m);
  if (values.is_active !== before.is_active) body.is_active = values.is_active;

  for (const key of ["phone", "address", "website"] as const) {
    if (text(values[key]) !== text(before[key])) body[key] = text(values[key]);
  }

  return body;
}

// ---------- consent texts (#21–22) ----------
export const CONSENT_TEXT_MIN = 20;

export function consentTextProblems(values: { text_ar: string; text_en: string }): Partial<Record<"text_ar" | "text_en", string>> {
  const problems: Partial<Record<"text_ar" | "text_en", string>> = {};

  for (const key of ["text_ar", "text_en"] as const) {
    if (text(values[key]).length < CONSENT_TEXT_MIN) problems[key] = "geo.validation.consentText";
    else if (text(values[key]).length > 4000) problems[key] = "geo.validation.tooLong";
  }

  return problems;
}

export interface ConsentTextRow {
  purpose: Purpose;
  version: number;
  text_ar: string;
  text_en: string;
  created_at: string | null;
}

export function readConsentTexts(data: unknown): ConsentTextRow[] {
  return list(data)
    .map((row) => {
      const box = record(row);
      const purpose = oneOf(PURPOSES, box.purpose);

      return purpose ? { purpose, version: num(box.version) ?? 1, text_ar: text(box.text_ar), text_en: text(box.text_en), created_at: str(box.created_at) } : null;
    })
    .filter((row): row is ConsentTextRow => row !== null);
}

/*
 * The newest version of each purpose.
 */
export function latestTexts(rows: readonly ConsentTextRow[]): Partial<Record<Purpose, ConsentTextRow>> {
  const out: Partial<Record<Purpose, ConsentTextRow>> = {};

  for (const row of rows) {
    if (!out[row.purpose] || (out[row.purpose]?.version ?? 0) < row.version) out[row.purpose] = row;
  }

  return out;
}

// ---------- offers (#23–29) ----------
export interface OfferValues {
  name: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  branch_id: string;
  coupon_code: string;
  link_url: string;
  radius_m: string;
  valid_from: string;
  valid_to: string;
  days_of_week: number[];
  time_from: string;
  time_to: string;
  channels: OfferChannel[];
  priority: string;
  cooldown_minutes: string;
}

export const EMPTY_OFFER: OfferValues = {
  name: "",
  title_ar: "",
  title_en: "",
  body_ar: "",
  body_en: "",
  branch_id: "",
  coupon_code: "",
  link_url: "",
  radius_m: "",
  valid_from: "",
  valid_to: "",
  days_of_week: [],
  time_from: "",
  time_to: "",
  channels: ["inline", "wallet"],
  priority: "",
  cooldown_minutes: "",
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function offerValuesOf(row: Record<string, unknown>): OfferValues {
  const days = Array.isArray(row.days_of_week) ? row.days_of_week.map(Number).filter((day) => Number.isInteger(day) && day >= 0 && day <= 6) : [];
  const channels = Array.isArray(row.channels) ? row.channels.filter((value): value is OfferChannel => oneOf(OFFER_CHANNELS, value) !== null) : [];

  return {
    name: text(row.name),
    title_ar: text(row.title_ar),
    title_en: text(row.title_en),
    body_ar: text(row.body_ar),
    body_en: text(row.body_en),
    branch_id: text(row.branch_id),
    coupon_code: text(row.coupon_code),
    link_url: text(row.link_url),
    radius_m: text(row.radius_m),
    valid_from: text(row.valid_from).slice(0, 10),
    valid_to: text(row.valid_to).slice(0, 10),
    days_of_week: [...new Set(days)].sort(),
    time_from: text(row.time_from).slice(0, 5),
    time_to: text(row.time_to).slice(0, 5),
    channels,
    priority: text(row.priority),
    cooldown_minutes: text(row.cooldown_minutes),
  };
}

export function offerProblems(values: OfferValues): Partial<Record<keyof OfferValues, string>> {
  const problems: Partial<Record<keyof OfferValues, string>> = {};
  const need = (key: keyof OfferValues, max: number) => {
    const value = text(values[key] as string);

    if (!value) problems[key] = "geo.validation.required";
    else if (value.length > max) problems[key] = "geo.validation.tooLong";
  };

  need("name", 150);
  need("title_ar", 120);
  need("title_en", 120);
  need("body_ar", 300);
  need("body_en", 300);

  if (text(values.coupon_code).length > 50) problems.coupon_code = "geo.validation.tooLong";
  if (text(values.link_url) && !isHttpUrl(values.link_url)) problems.link_url = "geo.validation.url";
  if (text(values.radius_m) && !isWholeIn(values.radius_m, 10, 5000)) problems.radius_m = "geo.validation.radius";
  if (text(values.valid_from) && !DAY.test(values.valid_from)) problems.valid_from = "geo.validation.date";
  if (text(values.valid_to) && !DAY.test(values.valid_to)) problems.valid_to = "geo.validation.date";
  if (!problems.valid_from && !problems.valid_to && values.valid_from && values.valid_to && values.valid_to < values.valid_from) problems.valid_to = "geo.validation.dates";

  const from = text(values.time_from);
  const to = text(values.time_to);

  if (from || to) {
    if (!TIME.test(from)) problems.time_from = "geo.validation.time";
    if (!TIME.test(to)) problems.time_to = "geo.validation.time";
    if (!problems.time_from && !problems.time_to && from === to) problems.time_to = "geo.validation.timeWindow";
  }

  if (values.channels.length === 0) problems.channels = "geo.validation.channels";
  if (text(values.priority) && !isWholeIn(values.priority, 0, 1000)) problems.priority = "geo.validation.range";
  if (text(values.cooldown_minutes) && !isWholeIn(values.cooldown_minutes, 0, 525600)) problems.cooldown_minutes = "geo.validation.range";

  return problems;
}

/*
 * The offer's code is required and unique (#24)
 * but never shown: made from the name plus a
 * random tail, like other hidden codes.
 */
export function offerCode(name: string, random: () => number = Math.random): string {
  const base = text(name)
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase()
    .slice(0, 20);
  const tail = Math.floor(random() * 36 ** 4)
    .toString(36)
    .toUpperCase()
    .padStart(4, "0");

  return `${base || "GEO"}_${tail}`;
}

const timeOrNull = (value: string) => (text(value) ? text(value) : null);

/*
 * POST body (starts inactive).
 */
export function offerCreateBody(values: OfferValues, code: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    code,
    name: text(values.name),
    title_ar: text(values.title_ar),
    title_en: text(values.title_en),
    body_ar: text(values.body_ar),
    body_en: text(values.body_en),
    channels: values.channels,
  };

  if (values.branch_id) body.branch_id = values.branch_id;
  if (text(values.coupon_code)) body.coupon_code = text(values.coupon_code);
  if (text(values.link_url)) body.link_url = text(values.link_url);
  if (text(values.radius_m)) body.radius_m = Number(values.radius_m);
  if (values.valid_from) body.valid_from = values.valid_from;
  if (values.valid_to) body.valid_to = values.valid_to;
  if (values.days_of_week.length) body.days_of_week = values.days_of_week;
  if (timeOrNull(values.time_from) && timeOrNull(values.time_to)) {
    body.time_from = values.time_from;
    body.time_to = values.time_to;
  }

  if (text(values.priority)) body.priority = Number(values.priority);
  if (text(values.cooldown_minutes)) body.cooldown_minutes = Number(values.cooldown_minutes);

  return body;
}

/*
 * PATCH body: only what changed; a cleared
 * optional field goes in `clear` (#26).
 */
export function offerPatchBody(values: OfferValues, before: OfferValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  const clear: string[] = [];

  for (const key of ["name", "title_ar", "title_en", "body_ar", "body_en"] as const) {
    if (text(values[key]) !== text(before[key])) body[key] = text(values[key]);
  }

  const optional = (key: "branch_id" | "coupon_code" | "link_url" | "valid_from" | "valid_to", value: string) => {
    if (text(value) === text(before[key])) return;
    if (text(value)) body[key] = text(value);
    else clear.push(key);
  };

  optional("branch_id", values.branch_id);
  optional("coupon_code", values.coupon_code);
  optional("link_url", values.link_url);
  optional("valid_from", values.valid_from);
  optional("valid_to", values.valid_to);

  for (const key of ["radius_m", "cooldown_minutes"] as const) {
    if (text(values[key]) === text(before[key])) continue;
    if (text(values[key])) body[key] = Number(values[key]);
    else clear.push(key);
  }

  if (text(values.priority) !== text(before.priority) && text(values.priority)) body.priority = Number(values.priority);

  if (values.days_of_week.join(",") !== before.days_of_week.join(",")) {
    if (values.days_of_week.length) body.days_of_week = values.days_of_week;
    else clear.push("days_of_week");
  }

  if (values.time_from !== before.time_from || values.time_to !== before.time_to) {
    if (timeOrNull(values.time_from) && timeOrNull(values.time_to)) {
      body.time_from = values.time_from;
      body.time_to = values.time_to;
    } else clear.push("time_window");
  }

  if ([...values.channels].sort().join(",") !== [...before.channels].sort().join(",")) body.channels = values.channels;
  if (clear.length) body.clear = clear;

  return body;
}

export function toggleValue<T>(selected: readonly T[], value: T): T[] {
  return selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
}

export function isOfferExpired(validTo: string | null | undefined, today: string): boolean {
  return Boolean(validTo) && String(validTo).slice(0, 10) < today;
}

// ---------- wallet config (#30–32 + G1 §1) ----------
export const APPLE_FIELDS = ["pass_type_id", "team_id"] as const;
export const APPLE_SECRETS = ["certificate_pem", "private_key_pem", "key_passphrase", "wwdr_pem"] as const;
export const GOOGLE_FIELDS = ["issuer_id", "service_account_email"] as const;
export const GOOGLE_SECRETS = ["private_key_pem"] as const;

export interface SecretState {
  set: boolean;
  hint: string | null;
}

export interface WalletKind {
  kind: Platform;
  is_enabled: boolean;
  configured: boolean;
  mode: "real" | "mock" | "off";
  has_credentials: boolean;
  settings: Record<string, unknown>;
  secrets: Record<string, SecretState>;
  certificate: Record<string, unknown> | null;
  wwdr: Record<string, unknown> | null;
}

export function readWallet(data: unknown): WalletKind[] {
  return list(data)
    .map((row) => {
      const box = record(row);
      const kind = oneOf(PLATFORMS, box.kind);

      if (!kind) return null;

      const secrets: Record<string, SecretState> = {};

      for (const [key, value] of Object.entries(record(box.secrets))) {
        const secret = record(value);

        secrets[key] = { set: secret.set === true || value === true, hint: str(secret.hint) };
      }

      return {
        kind,
        is_enabled: box.is_enabled === true,
        configured: box.configured === true,
        mode: oneOf(["real", "mock", "off"] as const, box.mode) ?? "off",
        has_credentials: box.has_credentials === true,
        settings: record(box.settings),
        secrets,
        certificate: box.certificate && typeof box.certificate === "object" ? record(box.certificate) : null,
        wwdr: box.wwdr && typeof box.wwdr === "object" ? record(box.wwdr) : null,
      };
    })
    .filter((row): row is WalletKind => row !== null);
}

/*
 * PUT body: plain fields when changed; a secret
 * only when typed (empty or masked = keep the
 * saved one — G1 §1).
 */
export function walletBody(
  values: { is_enabled: boolean; fields: Record<string, string>; secrets: Record<string, string>; origins?: string },
  before: { is_enabled: boolean; fields: Record<string, string>; origins?: string },
): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (values.is_enabled !== before.is_enabled) body.is_enabled = values.is_enabled;

  for (const [key, value] of Object.entries(values.fields)) {
    if (text(value) !== text(before.fields[key])) body[key] = text(value);
  }

  for (const [key, value] of Object.entries(values.secrets)) {
    if (value.trim() && !/^[•*]+/.test(value.trim())) body[key] = value;
  }

  if (values.origins !== undefined && text(values.origins) !== text(before.origins)) {
    body.origins = splitOrigins(values.origins);
  }

  return body;
}

export function splitOrigins(value: string): string[] {
  return value
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export interface FieldIssue {
  field: string | null;
  code: string | null;
  message: string;
}

/*
 * 422 GEO_WALLET_CONFIG_INVALID / GEO_MESSAGING_INVALID
 * carry errors[] with the server's own words in
 * both languages.
 */
export function readFieldIssues(data: unknown, language: string): FieldIssue[] {
  const box = record(data);

  return list(box.errors).map((row) => {
    const issue = record(row);

    return { field: str(issue.field), code: str(issue.code), message: pickLocalized(issue, "message", language) || str(issue.message) || "" };
  });
}

// ---------- readiness (G1 §3) ----------
export interface CheckItem {
  key: string;
  status: CheckStatus;
  blocking: boolean;
  message: string;
  detail: string | null;
}

export function readChecks(value: unknown, language: string): CheckItem[] {
  return list(value).map((row, index) => {
    const box = record(row);

    return {
      key: str(box.key) ?? `check-${index}`,
      status: oneOf(CHECK_STATUSES, box.status) ?? "info",
      blocking: box.blocking === true,
      message: pickLocalized(box, "message", language) || str(box.label) || "",
      detail: typeof box.detail === "string" ? box.detail : null,
    };
  });
}

export interface WalletReadiness {
  kind: Platform;
  enabled: boolean;
  ready: boolean;
  items: CheckItem[];
}

export function readWalletReadiness(data: unknown, language: string): WalletReadiness[] {
  const box = record(data);

  return PLATFORMS.filter((kind) => box[kind] && typeof box[kind] === "object").map((kind) => {
    const row = record(box[kind]);

    return { kind, enabled: row.enabled === true, ready: row.ready === true, items: readChecks(row.items, language) };
  });
}

export interface ReadinessGroup {
  key: string;
  ready: boolean | null;
  items: CheckItem[];
}

export interface Readiness {
  level: ReadinessLevel;
  ready: boolean;
  flags: { subscription: boolean; walletPasses: boolean; paidMessages: boolean };
  groups: ReadinessGroup[];
  nextSteps: string[];
  explanation: string;
}

/*
 * GET /marketing/geo/readiness: groups may be an
 * object { feature: {...} } or an array.
 */
export function readReadiness(data: unknown, language: string): Readiness {
  const box = record(data);
  const rawGroups = box.groups ?? box.sections;
  const groups: ReadinessGroup[] = [];

  const toGroup = (key: string, value: unknown): ReadinessGroup => {
    const group = record(value);

    return { key, ready: typeof group.ready === "boolean" ? group.ready : null, items: readChecks(Array.isArray(value) ? value : (group.items ?? group.checks), language) };
  };

  if (Array.isArray(rawGroups)) {
    rawGroups.forEach((value, index) => groups.push(toGroup(str(record(value).key) ?? str(record(value).group) ?? `group-${index}`, value)));
  } else if (rawGroups && typeof rawGroups === "object") {
    for (const [key, value] of Object.entries(rawGroups)) groups.push(toGroup(key, value));
  } else {
    for (const key of ["feature", "environment", "messaging", "wallet", "flow"]) if (box[key] !== undefined) groups.push(toGroup(key, box[key]));
  }

  const steps = list(box.next_steps).map((row) => (typeof row === "string" ? row : pickLocalized(record(row), "message", language) || pickLocalized(record(row), "text", language))).filter(Boolean);
  const said = record(box.explanation);
  const explanation = typeof box.explanation === "string" ? box.explanation : (language.startsWith("ar") ? (str(said.ar) ?? str(said.en)) : (str(said.en) ?? str(said.ar))) ?? "";

  return {
    level: oneOf(READINESS_LEVELS, box.level) ?? (box.ready === true ? "ready" : "not_ready"),
    ready: box.ready === true,
    flags: { subscription: box.ready_for_subscription === true, walletPasses: box.ready_for_wallet_passes === true, paidMessages: box.ready_for_paid_messages === true },
    groups,
    nextSteps: steps,
    explanation,
  };
}

// ---------- report (#41) ----------
export interface GeoReport {
  subscribers: { total: number; verified: number; linked: number; newInPeriod: number; optInRate: number | null; consents: Partial<Record<Purpose, number>>; optOuts: Record<string, number> };
  pings: { byResult: Partial<Record<PingResult, number>>; unique: number };
  offers: { id: string; name: string; events: number; sms: number; whatsapp: number; failed: number }[];
  passes: { platform: Platform; mode: string; count: number }[];
  estimatedCost: string | null;
}

const counts = (value: unknown): Record<string, number> => {
  const out: Record<string, number> = {};

  for (const [key, raw] of Object.entries(record(value))) {
    const count = num(raw);

    if (count !== null) out[key] = count;
  }

  return out;
};

export function readReport(data: unknown): GeoReport {
  const box = record(data);
  const subs = record(box.subscribers);
  const pings = record(box.pings);
  const eventsOf = (value: unknown) => (typeof value === "number" ? value : Object.values(counts(value)).reduce((sum, count) => sum + count, 0));

  return {
    subscribers: {
      total: num(subs.total) ?? 0,
      verified: num(subs.phone_verified) ?? 0,
      linked: num(subs.linked_to_customer) ?? 0,
      newInPeriod: num(subs.new_in_period) ?? 0,
      optInRate: num(subs.location_opt_in_rate),
      consents: counts(subs.consents_granted) as Partial<Record<Purpose, number>>,
      optOuts: counts(subs.opt_outs_in_period_by_source),
    },
    pings: { byResult: counts(pings.by_result) as Partial<Record<PingResult, number>>, unique: num(pings.unique_subscribers) ?? 0 },
    offers: list(box.offers).map((row, index) => {
      const offer = record(row);
      const paid = record(offer.paid);

      return { id: str(offer.offer_id) ?? `offer-${index}`, name: text(offer.name), events: eventsOf(offer.events), sms: num(paid.sms) ?? 0, whatsapp: num(paid.whatsapp) ?? 0, failed: num(offer.failed) ?? 0 };
    }),
    passes: Object.entries(counts(box.passes_issued))
      .map(([key, count]) => {
        const [platform, mode = ""] = key.split(":");
        const kind = oneOf(PLATFORMS, platform);

        return kind ? { platform: kind, mode, count } : null;
      })
      .filter((row): row is GeoReport["passes"][number] => row !== null),
    estimatedCost: box.estimated_message_cost === null || box.estimated_message_cost === undefined ? null : typeof box.estimated_message_cost === "object" ? text(record(box.estimated_message_cost).total) || null : text(box.estimated_message_cost),
  };
}

/*
 * 0.42 or 42 → "42%".
 */
export function percentText(rate: number | null): string {
  if (rate === null) return "—";

  const value = rate <= 1 ? rate * 100 : rate;

  return `${Math.round(value * 10) / 10}%`;
}

// ---------- messaging (G1 §5) ----------
/*
 * The contract doesn't list each provider's
 * fields: the form shows the known ones plus
 * any the server names (secrets / missing /
 * fields). Secret-looking keys use a password
 * box and are never filled back.
 */
export const KNOWN_MESSAGING_FIELDS: Record<MessagingProvider, string[]> = {
  twilio_sms: ["account_sid", "auth_token", "from_number", "messaging_service_sid"],
  twilio_whatsapp: ["account_sid", "auth_token", "from_number"],
  meta_whatsapp: ["phone_number_id", "access_token", "app_secret", "verify_token"],
};

export const isSecretKey = (key: string) => /token|secret|password|passphrase|private|auth|key/i.test(key) && !/_id$/i.test(key);

export interface MessagingRow {
  provider: MessagingProvider;
  status: MessagingStatus;
  missing: string[];
  secrets: Record<string, SecretState>;
  fields: Record<string, string>;
  webhooks: { label: string; url: string }[];
}

export function readMessaging(data: unknown): MessagingRow[] {
  const box = record(data);
  const raw = Array.isArray(data) ? data : Array.isArray(box.items) ? box.items : Array.isArray(box.providers) ? box.providers : Object.entries(box).map(([key, value]) => ({ provider_code: key, ...record(value) }));

  return raw
    .map((row) => {
      const item = record(row);
      const provider = oneOf(MESSAGING_PROVIDERS, item.provider_code ?? item.code ?? item.provider);

      if (!provider) return null;

      const secrets: Record<string, SecretState> = {};

      for (const [key, value] of Object.entries(record(item.secrets))) {
        const secret = record(value);

        secrets[key] = { set: secret.set === true || (typeof value === "string" && value.length > 0), hint: str(secret.hint) ?? (typeof value === "string" ? value : null) };
      }

      const fields: Record<string, string> = {};

      for (const [key, value] of Object.entries({ ...record(item.config), ...record(item.fields), ...record(item.settings) })) {
        if (typeof value === "string" || typeof value === "number") fields[key] = String(value);
      }

      const hooks = item.webhooks ?? item.webhook_urls;
      const webhooks = Array.isArray(hooks)
        ? hooks.map((hook, index) => (typeof hook === "string" ? { label: `${index + 1}`, url: hook } : { label: text(record(hook).name ?? record(hook).kind ?? record(hook).label) || `${index + 1}`, url: text(record(hook).url) }))
        : Object.entries(record(hooks)).map(([label, url]) => ({ label, url: text(url) }));

      return {
        provider,
        status: oneOf(MESSAGING_STATUSES, item.status) ?? "not_configured",
        missing: Array.isArray(item.missing) ? item.missing.map(String) : [],
        secrets,
        fields,
        webhooks: webhooks.filter((hook) => hook.url),
      };
    })
    .filter((row): row is MessagingRow => row !== null);
}

export function messagingFieldKeys(row: MessagingRow): string[] {
  return [...new Set([...KNOWN_MESSAGING_FIELDS[row.provider], ...Object.keys(row.fields), ...Object.keys(row.secrets), ...row.missing])];
}

/*
 * PUT body: changed plain fields + typed secrets.
 */
export function messagingBody(values: Record<string, string>, row: MessagingRow, activate: boolean): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(values)) {
    if (isSecretKey(key)) {
      if (value.trim()) body[key] = value.trim();
    } else if (text(value) !== text(row.fields[key])) body[key] = text(value);
  }

  if (activate) body.activate = true;

  return body;
}

// ---------- phones & masks ----------
const PHONE = /^\+?[0-9]{7,15}$/;

export function phoneProblem(raw: string): string | null {
  const value = text(raw).replace(/[\s()-]/g, "");

  if (!value) return "geo.validation.required";

  return PHONE.test(value) ? null : "geo.validation.phone";
}

export const cleanPhone = (raw: string) => text(raw).replace(/[\s()-]/g, "");

export function reasonProblem(reason: string, min = 10, max = 500): string | null {
  const value = text(reason);

  if (value.length < min) return "geo.validation.reason";

  return value.length > max ? "geo.validation.tooLong" : null;
}

/*
 * Simulate (#29) input.
 */
export function simulateProblems(values: { branch_id: string; distance_m: string }): Partial<Record<"branch_id" | "distance_m", string>> {
  const problems: Partial<Record<"branch_id" | "distance_m", string>> = {};

  if (!values.branch_id) problems.branch_id = "geo.validation.branch";
  if (!isWholeIn(values.distance_m, 0, 100000)) problems.distance_m = "geo.validation.range";

  return problems;
}
