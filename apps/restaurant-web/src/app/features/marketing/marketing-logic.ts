/*
 * ==========================================
 * MARKETING — PURE RULES (MKT v1.0)
 * ==========================================
 *
 * Everything here is plain data in, plain data
 * out: template variables, SMS segments, the
 * send window, and each form's checks and body.
 * Error values are i18n keys in
 * restaurant/marketing.
 */

// ---------- vocabularies (§0) ----------
export const CHANNELS = ["sms", "whatsapp", "email", "push"] as const;
export type Channel = (typeof CHANNELS)[number];

export const LOCALES = ["ar", "en"] as const;
export type Locale = (typeof LOCALES)[number];

export const MESSAGE_CLASSES = ["marketing", "transactional"] as const;
export type MessageClass = (typeof MESSAGE_CLASSES)[number];

export const MESSAGE_STATUSES = [
  "queued",
  "sending",
  "sent",
  "delivered",
  "failed",
  "invalid_destination",
  "suppressed_no_consent",
  "suppressed_blocklist",
  "suppressed_frequency_cap",
  "control_holdout",
  "cancelled",
  "cancelled_exit_condition",
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

export const CAMPAIGN_STATUSES = ["draft", "scheduled", "running", "paused", "completed", "cancelled", "failed"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const AUDIENCE_TYPES = ["segment", "occasion", "filter", "loyalty_expiry", "all_consented"] as const;
export type AudienceType = (typeof AUDIENCE_TYPES)[number];

/*
 * "filter" uses CRM rules: shown when it comes
 * back, not offered in the form (pick a CRM
 * segment instead).
 */
export const AUDIENCE_CHOICES = ["segment", "all_consented", "occasion", "loyalty_expiry"] as const satisfies readonly AudienceType[];

export const OCCASION_TYPES = ["birthday", "anniversary", "other"] as const;
export type OccasionKind = (typeof OCCASION_TYPES)[number];

export const SEND_POLICIES = ["defer", "reject"] as const;
export type SendPolicy = (typeof SEND_POLICIES)[number];

export const CONSENT_SOURCES = ["staff", "pos", "web", "app", "paper", "import"] as const;
export type ConsentSource = (typeof CONSENT_SOURCES)[number];

export const SUPPRESSION_TYPES = ["phone", "email", "customer"] as const;
export type SuppressionType = (typeof SUPPRESSION_TYPES)[number];

export const SUPPRESSION_REASONS = ["unsubscribed", "manual", "complaint", "bounce", "import", "legal"] as const;
export type SuppressionReason = (typeof SUPPRESSION_REASONS)[number];

export const SUPPRESSION_STATES = ["active", "lifted", "expired"] as const;
export type SuppressionState = (typeof SUPPRESSION_STATES)[number];

export const TRIGGER_TYPES = ["birthday", "anniversary", "first_order", "lapsed"] as const;
export type TriggerType = (typeof TRIGGER_TYPES)[number];

export const ENROLLMENT_STATES = ["scheduled", "sent", "cancelled", "skipped"] as const;
export type EnrollmentState = (typeof ENROLLMENT_STATES)[number];

type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export const CAMPAIGN_TONE: Record<CampaignStatus, Tone> = {
  draft: "neutral",
  scheduled: "info",
  running: "primary",
  paused: "warning",
  completed: "success",
  cancelled: "neutral",
  failed: "danger",
};

export const MESSAGE_TONE: Record<MessageStatus, Tone> = {
  queued: "neutral",
  sending: "info",
  sent: "primary",
  delivered: "success",
  failed: "danger",
  invalid_destination: "danger",
  suppressed_no_consent: "warning",
  suppressed_blocklist: "warning",
  suppressed_frequency_cap: "warning",
  control_holdout: "info",
  cancelled: "neutral",
  cancelled_exit_condition: "neutral",
};

export const ENROLLMENT_TONE: Record<EnrollmentState, Tone> = {
  scheduled: "info",
  sent: "success",
  cancelled: "neutral",
  skipped: "warning",
};

export const SUPPRESSION_TONE: Record<SuppressionState, Tone> = {
  active: "danger",
  lifted: "neutral",
  expired: "neutral",
};

export function isChannel(value: unknown): value is Channel {
  return typeof value === "string" && (CHANNELS as readonly string[]).includes(value);
}

export function oneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : null;
}

// ---------- shared checks ----------
const MONEY = /^\d{1,14}(\.\d{1,4})?$/;

export function isMoney(value: string): boolean {
  return MONEY.test(value.trim());
}

/*
 * A whole number in [min, max], or null.
 */
export function intIn(value: string, min: number, max: number): number | null {
  const text = value.trim();

  if (!/^\d+$/.test(text)) return null;

  const number = Number(text);

  return number >= min && number <= max ? number : null;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isHhmm(value: string): boolean {
  return HHMM.test(value.trim());
}

export function isRealDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isHttpUrl(value: string): boolean {
  return /^https?:\/\/\S+$/i.test(value.trim()) && value.trim().length <= 500;
}

// ---------- template variables (§3) ----------
export const TEMPLATE_VARIABLES = ["customer_name", "coupon_code", "link_url", "unsubscribe_url"] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];

const VARIABLE = /\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g;

/*
 * The {{names}} in a text, each once, in order.
 */
export function parseVariables(text: string | null | undefined): string[] {
  const seen: string[] = [];

  for (const match of (text ?? "").matchAll(VARIABLE)) {
    const name = match[1];

    if (name && !seen.includes(name)) seen.push(name);
  }

  return seen;
}

export function unknownVariables(text: string | null | undefined): string[] {
  return parseVariables(text).filter((name) => !(TEMPLATE_VARIABLES as readonly string[]).includes(name));
}

export function hasOptOut(text: string | null | undefined): boolean {
  return parseVariables(text).includes("unsubscribe_url");
}

/*
 * The text with each known variable replaced;
 * unknown ones stay as written. The result is
 * shown as plain text (never as HTML).
 */
export function fillVariables(text: string, values: Partial<Record<TemplateVariable, string>>): string {
  return text.replace(VARIABLE, (whole, name: string) => {
    const value = values[name as TemplateVariable];

    return value === undefined ? whole : value;
  });
}

/*
 * For a place that must take HTML (it never
 * should): every special character escaped.
 */
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

// ---------- SMS segments (§3) ----------
const GSM_BASIC =
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà";
const GSM_EXTENDED = "^{}\\[~]|€\f";

export interface SmsCount {
  encoding: "gsm7" | "ucs2";
  units: number;
  segments: number;
  perSegment: number;
}

/*
 * GSM-7: 160 in one message, 153 each when
 * split (extended characters count twice).
 * Anything else is UCS-2: 70 / 67.
 */
export function smsSegments(text: string): SmsCount {
  let septets = 0;
  let gsm = true;

  for (const char of text) {
    if (GSM_BASIC.includes(char)) septets += 1;
    else if (GSM_EXTENDED.includes(char)) septets += 2;
    else {
      gsm = false;
      break;
    }
  }

  if (gsm) {
    if (septets === 0) return { encoding: "gsm7", units: 0, segments: 0, perSegment: 160 };

    return septets <= 160 ? { encoding: "gsm7", units: septets, segments: 1, perSegment: 160 } : { encoding: "gsm7", units: septets, segments: Math.ceil(septets / 153), perSegment: 153 };
  }

  const units = text.length;

  return units <= 70 ? { encoding: "ucs2", units, segments: 1, perSegment: 70 } : { encoding: "ucs2", units, segments: Math.ceil(units / 67), perSegment: 67 };
}

// ---------- send window (§0, §1) ----------
function minutesOf(hhmm: string): number {
  const [hours = "0", minutes = "0"] = hhmm.split(":");

  return Number(hours) * 60 + Number(minutes);
}

/*
 * Is "HH:MM" inside start–end? A window that
 * ends before it starts runs past midnight.
 */
export function insideWindow(time: string, start: string, end: string): boolean {
  if (!isHhmm(time) || !isHhmm(start) || !isHhmm(end)) return true;

  const now = minutesOf(time);
  const from = minutesOf(start);
  const to = minutesOf(end);

  if (from === to) return true;

  return from < to ? now >= from && now < to : now >= from || now < to;
}

export function isOvernight(start: string, end: string): boolean {
  return isHhmm(start) && isHhmm(end) && minutesOf(end) < minutesOf(start);
}

/*
 * <input type="datetime-local"> ↔ ISO.
 */
export function localInputOf(iso: string | null | undefined): string {
  if (!iso) return "";

  const date = new Date(iso);

  if (Number.isNaN(date.getTime())) return "";

  const pad = (value: number) => String(value).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function isoOfLocal(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(local)) return null;

  const date = new Date(local);

  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/*
 * A schedule must be a real moment at least a
 * minute from now, not on a blocked day.
 */
export function scheduleProblem(local: string, now: Date, blockedDates: readonly string[] = []): string | null {
  if (!local) return "validation.required";

  const iso = isoOfLocal(local);

  if (!iso) return "validation.dateInvalid";
  if (new Date(iso).getTime() < now.getTime() + 60_000) return "validation.scheduleFuture";
  if (blockedDates.includes(local.slice(0, 10))) return "validation.scheduleBlocked";

  return null;
}

// ---------- settings (§1) ----------
export interface SettingsValues {
  window_start: string;
  window_end: string;
  blocked_dates: string[];
  freq_cap_count: string;
  freq_cap_hours: string;
  default_throttle_per_minute: string;
  attribution_window_days: string;
  consent_validity_months: string;
  cost_sms: string;
  cost_whatsapp: string;
  cost_email: string;
  cost_push: string;
  unsubscribe_url_template: string;
  click_url_template: string;
  token_ttl_days: string;
}

const SETTINGS_INTS: Record<string, [number, number]> = {
  freq_cap_count: [0, 100],
  freq_cap_hours: [1, 8760],
  default_throttle_per_minute: [1, 6000],
  attribution_window_days: [1, 90],
  consent_validity_months: [1, 240],
  token_ttl_days: [1, 3650],
};

function urlTemplateProblem(value: string): string | undefined {
  const text = value.trim();

  if (!text) return undefined;
  if (text.length > 300) return "validation.tooLong";
  if (!text.includes("{token}")) return "validation.tokenMissing";

  return undefined;
}

export function settingsProblems(values: SettingsValues): Partial<Record<keyof SettingsValues, string>> {
  const out: Partial<Record<keyof SettingsValues, string>> = {};

  if (!isHhmm(values.window_start)) out.window_start = "validation.time";
  if (!isHhmm(values.window_end)) out.window_end = "validation.time";
  if (!out.window_start && !out.window_end && values.window_start === values.window_end) out.window_end = "validation.windowSame";
  if (values.blocked_dates.length > 366) out.blocked_dates = "validation.tooMany";
  else if (values.blocked_dates.some((day) => !isRealDay(day))) out.blocked_dates = "validation.dateInvalid";

  for (const [key, [min, max]] of Object.entries(SETTINGS_INTS)) {
    const text = values[key as keyof SettingsValues] as string;

    if (key === "consent_validity_months" && !text.trim()) continue;
    if (intIn(text, min, max) === null) out[key as keyof SettingsValues] = "validation.range";
  }

  for (const channel of CHANNELS) {
    const key = `cost_${channel}` as const;

    if (values[key].trim() && !isMoney(values[key])) out[key] = "validation.money";
  }

  const unsubscribe = urlTemplateProblem(values.unsubscribe_url_template);
  const click = urlTemplateProblem(values.click_url_template);

  if (unsubscribe) out.unsubscribe_url_template = unsubscribe;
  if (click) out.click_url_template = click;

  return out;
}

/*
 * Only what changed (PATCH: every field is
 * optional).
 */
export function settingsBody(values: SettingsValues, before: SettingsValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (values.window_start !== before.window_start) body.window_start = values.window_start;
  if (values.window_end !== before.window_end) body.window_end = values.window_end;
  if ([...values.blocked_dates].sort().join() !== [...before.blocked_dates].sort().join()) body.blocked_dates = [...values.blocked_dates].sort();

  for (const key of Object.keys(SETTINGS_INTS)) {
    const now = (values[key as keyof SettingsValues] as string).trim();

    if (now && now !== (before[key as keyof SettingsValues] as string).trim()) body[key] = Number(now);
  }

  const costs: Record<string, string> = {};

  for (const channel of CHANNELS) {
    const key = `cost_${channel}` as const;

    if (values[key].trim() !== before[key].trim() && values[key].trim()) costs[channel] = values[key].trim();
  }

  if (Object.keys(costs).length) body.channel_costs = costs;

  for (const key of ["unsubscribe_url_template", "click_url_template"] as const) {
    if (values[key].trim() !== before[key].trim() && values[key].trim()) body[key] = values[key].trim();
  }

  return body;
}

// ---------- templates (§3) ----------
export interface TemplateValues {
  name: string;
  channel: Channel;
  message_class: MessageClass;
  subject_ar: string;
  subject_en: string;
  body_ar: string;
  body_en: string;
  is_active: boolean;
}

export const EMPTY_TEMPLATE: TemplateValues = {
  name: "",
  channel: "sms",
  message_class: "marketing",
  subject_ar: "",
  subject_en: "",
  body_ar: "",
  body_en: "",
  is_active: true,
};

/*
 * The template's code is never typed or shown:
 * made from the name, with a random tail so two
 * names never clash (^[a-z0-9_.-]{2,60}$).
 */
export function templateCode(name: string, tail: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  const suffix = tail.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) || "x";

  return base.length >= 2 ? `${base}-${suffix}` : `tpl-${suffix}`;
}

export function templateProblems(values: TemplateValues): Partial<Record<keyof TemplateValues, string>> {
  const out: Partial<Record<keyof TemplateValues, string>> = {};
  const name = values.name.trim();
  const needsOptOut = values.message_class === "marketing" && values.channel !== "push";

  if (name.length < 2 || name.length > 150) out.name = "validation.name";

  for (const locale of LOCALES) {
    const subject = values[`subject_${locale}`];
    const body = values[`body_${locale}`];

    if (subject.length > 200) out[`subject_${locale}`] = "validation.tooLong";
    if (body.length > 4000) out[`body_${locale}`] = "validation.tooLong";
    else if (body.trim() && unknownVariables(body).length) out[`body_${locale}`] = "validation.unknownVariable";
    else if (body.trim() && needsOptOut && !hasOptOut(body)) out[`body_${locale}`] = "validation.optOut";
  }

  if (!values.body_ar.trim() && !values.body_en.trim()) out.body_ar = "validation.bodyRequired";

  return out;
}

export function templateCreateBody(values: TemplateValues, code: string): Record<string, unknown> {
  const body: Record<string, unknown> = { code, name: values.name.trim(), channel: values.channel, message_class: values.message_class };

  for (const key of ["subject_ar", "subject_en", "body_ar", "body_en"] as const) {
    if (values[key].trim()) body[key] = values[key];
  }

  if (values.channel !== "email") {
    delete body.subject_ar;
    delete body.subject_en;
  }

  return body;
}

export function templatePatch(values: TemplateValues, before: TemplateValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (values.name.trim() !== before.name.trim()) body.name = values.name.trim();

  for (const key of ["subject_ar", "subject_en", "body_ar", "body_en"] as const) {
    if (values[key] !== before[key]) body[key] = values[key];
  }

  if (values.is_active !== before.is_active) body.is_active = values.is_active;

  return body;
}

// ---------- consents (§4) ----------
export interface ConsentState {
  channel: Channel;
  status: "granted" | "withdrawn" | "none";
  source: string | null;
  recorded_at: string | null;
  expires_at: string | null;
  valid: boolean;
}

function pickText(box: Record<string, unknown>, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = box[key];

    if (typeof value === "string" && value) return value;
  }

  return null;
}

function stateOf(channel: Channel, raw: unknown, now: Date): ConsentState {
  const box = (raw && typeof raw === "object" ? raw : { status: raw }) as Record<string, unknown>;
  const status = box.status === "granted" || box.granted === true ? "granted" : box.status === "withdrawn" || box.granted === false ? "withdrawn" : "none";
  const expires = pickText(box, ["expires_at"]);
  const expired = Boolean(expires && new Date(expires).getTime() <= now.getTime());
  const valid = typeof box.valid === "boolean" ? box.valid : typeof box.is_valid === "boolean" ? box.is_valid : status === "granted" && !expired;

  return { channel, status, source: pickText(box, ["source"]), recorded_at: pickText(box, ["recorded_at", "created_at", "granted_at", "updated_at"]), expires_at: expires, valid };
}

/*
 * GET /marketing/consents/:customerId isn't
 * spelled out: a list of rows, { channels: […] },
 * or { channels: { sms: {…} } } all read the
 * same. Every channel gets a line.
 */
export function readConsents(data: unknown, now: Date = new Date()): ConsentState[] {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = Array.isArray(data) ? data : box.channels ?? box.items ?? box.consents ?? box;
  const found = new Map<Channel, ConsentState>();

  if (Array.isArray(inner)) {
    for (const row of inner) {
      const channel = (row as Record<string, unknown> | null)?.channel;

      if (isChannel(channel)) found.set(channel, stateOf(channel, row, now));
    }
  } else if (inner && typeof inner === "object") {
    for (const [key, value] of Object.entries(inner as Record<string, unknown>)) {
      if (isChannel(key)) found.set(key, stateOf(key, value, now));
    }
  }

  return CHANNELS.map((channel) => found.get(channel) ?? { channel, status: "none", source: null, recorded_at: null, expires_at: null, valid: false });
}

export interface ConsentValues {
  channels: Channel[];
  source: ConsentSource;
  consent_text: string;
  expires_at: string;
  reason: string;
}

export function consentProblems(values: ConsentValues, today: string): Partial<Record<keyof ConsentValues, string>> {
  const out: Partial<Record<keyof ConsentValues, string>> = {};

  if (!values.channels.length) out.channels = "validation.channels";
  if (values.consent_text.length > 2000) out.consent_text = "validation.tooLong";
  if (values.reason.length > 200) out.reason = "validation.tooLong";
  if (values.expires_at && (!isRealDay(values.expires_at) || values.expires_at <= today)) out.expires_at = "validation.dateFuture";

  return out;
}

export function consentBody(customerId: string, values: ConsentValues): Record<string, unknown> {
  return {
    customer_id: customerId,
    channels: values.channels,
    source: values.source,
    status: "granted",
    ...(values.consent_text.trim() ? { consent_text: values.consent_text.trim() } : {}),
    ...(values.expires_at ? { expires_at: values.expires_at } : {}),
    ...(values.reason.trim() ? { reason: values.reason.trim() } : {}),
  };
}

export function toggleOf<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

// ---------- suppressions (§5) ----------
export interface SuppressionValues {
  identifier_type: SuppressionType;
  identifier_value: string;
  channel: Channel | "all";
  reason: SuppressionReason;
  note: string;
  expires_at: string;
}

export const EMPTY_SUPPRESSION: SuppressionValues = { identifier_type: "phone", identifier_value: "", channel: "all", reason: "manual", note: "", expires_at: "" };

export function suppressionProblems(values: SuppressionValues, today: string): Partial<Record<keyof SuppressionValues, string>> {
  const out: Partial<Record<keyof SuppressionValues, string>> = {};
  const value = values.identifier_value.trim();

  if (values.identifier_type === "customer") {
    if (!value) out.identifier_value = "validation.customer";
  } else if (value.length < 3 || value.length > 200) out.identifier_value = "validation.identifier";
  else if (values.identifier_type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) out.identifier_value = "validation.email";
  else if (values.identifier_type === "phone" && !/^\+?[\d\s-]{6,20}$/.test(value)) out.identifier_value = "validation.phone";

  if (values.note.length > 300) out.note = "validation.tooLong";
  if (values.expires_at && (!isRealDay(values.expires_at) || values.expires_at <= today)) out.expires_at = "validation.dateFuture";

  return out;
}

export function suppressionBody(values: SuppressionValues): Record<string, unknown> {
  const raw = values.identifier_value.trim();

  return {
    identifier_type: values.identifier_type,
    identifier_value: values.identifier_type === "phone" ? raw.replace(/[\s-]/g, "") : raw,
    channel: values.channel,
    reason: values.reason,
    ...(values.note.trim() ? { note: values.note.trim() } : {}),
    ...(values.expires_at ? { expires_at: values.expires_at } : {}),
  };
}

/*
 * How many rows a pasted CSV holds (the first
 * line is a header when it names the columns).
 */
export function csvRowCount(csv: string): { rows: number; hasHeader: boolean } {
  const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const hasHeader = Boolean(lines[0]?.toLowerCase().startsWith("identifier_type"));

  return { rows: Math.max(0, lines.length - (hasHeader ? 1 : 0)), hasHeader };
}

export function liftReasonProblem(reason: string): string | null {
  const text = reason.trim();

  return text.length < 10 || text.length > 300 ? "validation.liftReason" : null;
}

// ---------- campaigns (§6) ----------
export interface CampaignValues {
  name: string;
  channel: Channel;
  fallback_channel: Channel | "";
  template_id: string;
  locale: Locale | "";
  audience_type: AudienceType;
  segment_id: string;
  occasion_type: OccasionKind;
  days: string;
  send_window_policy: SendPolicy;
  throttle_per_minute: string;
  coupon_code: string;
  link_url: string;
  control_group_pct: string;
  attribution_window_days: string;
  budget_limit: string;
}

export const EMPTY_CAMPAIGN: CampaignValues = {
  name: "",
  channel: "sms",
  fallback_channel: "",
  template_id: "",
  locale: "",
  audience_type: "segment",
  segment_id: "",
  occasion_type: "birthday",
  days: "7",
  send_window_policy: "defer",
  throttle_per_minute: "",
  coupon_code: "",
  link_url: "",
  control_group_pct: "",
  attribution_window_days: "",
  budget_limit: "",
};

export function campaignProblems(values: CampaignValues): Partial<Record<keyof CampaignValues, string>> {
  const out: Partial<Record<keyof CampaignValues, string>> = {};
  const name = values.name.trim();

  if (name.length < 2 || name.length > 150) out.name = "validation.name";
  if (!values.template_id) out.template_id = "validation.template";
  if (values.fallback_channel && values.fallback_channel === values.channel) out.fallback_channel = "validation.fallbackSame";
  if (values.audience_type === "segment" && !values.segment_id) out.segment_id = "validation.segment";
  if ((values.audience_type === "occasion" || values.audience_type === "loyalty_expiry") && intIn(values.days, values.audience_type === "occasion" ? 0 : 1, 366) === null) out.days = "validation.range";
  if (values.throttle_per_minute.trim() && intIn(values.throttle_per_minute, 1, 6000) === null) out.throttle_per_minute = "validation.range";
  if (values.coupon_code.trim().length > 40) out.coupon_code = "validation.tooLong";
  if (values.link_url.trim() && !isHttpUrl(values.link_url)) out.link_url = "validation.url";
  if (values.control_group_pct.trim() && intIn(values.control_group_pct, 0, 50) === null) out.control_group_pct = "validation.range";
  if (values.attribution_window_days.trim() && intIn(values.attribution_window_days, 1, 90) === null) out.attribution_window_days = "validation.range";
  if (values.budget_limit.trim() && !isMoney(values.budget_limit)) out.budget_limit = "validation.money";

  return out;
}

export function audienceConfig(values: CampaignValues): Record<string, unknown> | undefined {
  switch (values.audience_type) {
    case "segment":
      return { segment_id: values.segment_id };
    case "occasion":
      return { occasion_type: values.occasion_type, days: Number(values.days) };
    case "loyalty_expiry":
      return { days: Number(values.days) };
    default:
      return undefined;
  }
}

/*
 * The full draft (create). Empty optional
 * fields are left out.
 */
export function campaignBody(values: CampaignValues): Record<string, unknown> {
  const config = audienceConfig(values);
  const body: Record<string, unknown> = {
    name: values.name.trim(),
    channel: values.channel,
    audience_type: values.audience_type,
    template_id: values.template_id,
    send_window_policy: values.send_window_policy,
  };

  if (config) body.audience_config = config;
  if (values.fallback_channel) body.fallback_channel = values.fallback_channel;
  if (values.locale) body.locale = values.locale;
  if (values.throttle_per_minute.trim()) body.throttle_per_minute = Number(values.throttle_per_minute);
  if (values.coupon_code.trim()) body.coupon_code = values.coupon_code.trim();
  if (values.link_url.trim()) body.link_url = values.link_url.trim();
  if (values.control_group_pct.trim()) body.control_group_pct = Number(values.control_group_pct);
  if (values.attribution_window_days.trim()) body.attribution_window_days = Number(values.attribution_window_days);
  if (values.budget_limit.trim()) body.budget_limit = values.budget_limit.trim();

  return body;
}

/*
 * A draft's edit: only the fields that changed.
 */
export function campaignPatch(values: CampaignValues, before: CampaignValues): Record<string, unknown> {
  const now = campaignBody(values);
  const was = campaignBody(before);
  const body: Record<string, unknown> = {};

  for (const key of new Set([...Object.keys(now), ...Object.keys(was)])) {
    if (JSON.stringify(now[key]) !== JSON.stringify(was[key])) body[key] = key in now ? now[key] : null;
  }

  return body;
}

export interface CampaignActions {
  edit: boolean;
  remove: boolean;
  launch: boolean;
  schedule: boolean;
  pause: boolean;
  resume: boolean;
  cancel: boolean;
}

/*
 * What a campaign in this state can do (§6).
 */
export function campaignActions(status: CampaignStatus): CampaignActions {
  return {
    edit: status === "draft",
    remove: status === "draft",
    launch: status === "draft" || status === "scheduled",
    schedule: status === "draft" || status === "scheduled",
    pause: status === "running",
    resume: status === "paused",
    cancel: status === "scheduled" || status === "running" || status === "paused",
  };
}

export function reasonProblem(reason: string, min = 3, max = 300): string | null {
  const text = reason.trim();

  return text.length < min || text.length > max ? "validation.reason" : null;
}

/*
 * A share 0..1 as "42.5%".
 */
export function percentOf(part: number, whole: number, language: string): string {
  if (!whole) return "—";

  return new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(part / whole);
}

/*
 * The estimate before sending: SMS costs one
 * unit per segment; other channels one unit.
 */
export function estimateCost(channel: Channel, recipients: number, segments: number, unitCost: string): string | null {
  if (!isMoney(unitCost)) return null;

  const [whole = "0", fraction = ""] = unitCost.trim().split(".");
  const unitUnits = BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));
  const count = BigInt(Math.max(0, recipients)) * BigInt(channel === "sms" ? Math.max(1, segments) : 1);
  const total = unitUnits * count;
  const text = (total / 10_000n).toString();
  const rest = (total % 10_000n).toString().padStart(4, "0");

  return `${text}.${rest}`;
}

// ---------- automations (§8) ----------
export interface AutomationValues {
  name: string;
  trigger_type: TriggerType;
  channel: Channel;
  template_id: string;
  days_before: string;
  inactive_days: string;
  fallback_channel: Channel | "";
  locale: Locale | "";
  delay_minutes: string;
  cooldown_days: string;
  coupon_code: string;
  link_url: string;
}

export const EMPTY_AUTOMATION: AutomationValues = {
  name: "",
  trigger_type: "birthday",
  channel: "sms",
  template_id: "",
  days_before: "0",
  inactive_days: "60",
  fallback_channel: "",
  locale: "",
  delay_minutes: "",
  cooldown_days: "",
  coupon_code: "",
  link_url: "",
};

export function automationProblems(values: AutomationValues): Partial<Record<keyof AutomationValues, string>> {
  const out: Partial<Record<keyof AutomationValues, string>> = {};
  const name = values.name.trim();

  if (name.length < 2 || name.length > 150) out.name = "validation.name";
  if (!values.template_id) out.template_id = "validation.template";
  if ((values.trigger_type === "birthday" || values.trigger_type === "anniversary") && intIn(values.days_before, 0, 60) === null) out.days_before = "validation.range";
  if (values.trigger_type === "lapsed" && intIn(values.inactive_days, 7, 730) === null) out.inactive_days = "validation.range";
  if (values.fallback_channel && values.fallback_channel === values.channel) out.fallback_channel = "validation.fallbackSame";
  if (values.delay_minutes.trim() && intIn(values.delay_minutes, 0, 43200) === null) out.delay_minutes = "validation.range";
  if (values.cooldown_days.trim() && intIn(values.cooldown_days, 0, 730) === null) out.cooldown_days = "validation.range";
  if (values.coupon_code.trim().length > 40) out.coupon_code = "validation.tooLong";
  if (values.link_url.trim() && !isHttpUrl(values.link_url)) out.link_url = "validation.url";

  return out;
}

export function triggerConfig(values: Pick<AutomationValues, "trigger_type" | "days_before" | "inactive_days">): Record<string, number> {
  if (values.trigger_type === "birthday" || values.trigger_type === "anniversary") return { days_before: Number(values.days_before) };
  if (values.trigger_type === "lapsed") return { inactive_days: Number(values.inactive_days) };

  return {};
}

/*
 * Create sends everything; an edit drops
 * trigger_type and channel (they're fixed) and
 * keeps only what changed.
 */
export function automationBody(values: AutomationValues, before?: AutomationValues): Record<string, unknown> {
  const full: Record<string, unknown> = {
    name: values.name.trim(),
    template_id: values.template_id,
    trigger_config: triggerConfig(values),
    fallback_channel: values.fallback_channel || null,
    locale: values.locale || null,
    delay_minutes: values.delay_minutes.trim() ? Number(values.delay_minutes) : null,
    cooldown_days: values.cooldown_days.trim() ? Number(values.cooldown_days) : null,
    coupon_code: values.coupon_code.trim() || null,
    link_url: values.link_url.trim() || null,
  };

  if (!before) {
    const created: Record<string, unknown> = { trigger_type: values.trigger_type, channel: values.channel };

    for (const [key, value] of Object.entries(full)) if (value !== null) created[key] = value;

    return created;
  }

  const was = automationBody(before);
  const patch: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(full)) {
    if (key === "trigger_type" || key === "channel") continue;

    const old = key in was ? was[key] : null;

    if (JSON.stringify(value) !== JSON.stringify(old)) patch[key] = value;
  }

  return patch;
}

// ---------- budgets (§9) ----------
export function budgetProblems(values: { channel: string; period_month: string; limit_amount: string }): Partial<Record<"period_month" | "limit_amount", string>> {
  const out: Partial<Record<"period_month" | "limit_amount", string>> = {};

  if (!isMonth(values.period_month)) out.period_month = "validation.month";
  if (!isMoney(values.limit_amount)) out.limit_amount = "validation.money";

  return out;
}

export function monthOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function dayOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/*
 * The first and last day of a month "YYYY-MM".
 */
export function monthRange(month: string): { from: string; to: string } {
  const [year = 1970, mon = 1] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, mon, 0)).getUTCDate();

  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/*
 * Spent / limit as 0..100 for a meter (capped).
 */
export function usedPercent(spent: string | number | null | undefined, limit: string | number | null | undefined): number {
  const used = Number(spent ?? 0);
  const total = Number(limit ?? 0);

  if (!Number.isFinite(used) || !Number.isFinite(total) || total <= 0) return 0;

  return Math.min(100, Math.max(0, Math.round((used / total) * 100)));
}

// ---------- providers (§2) ----------
export interface ProviderValues {
  channel: Channel;
  provider_code: string;
  display_name: string;
  sender_id: string;
  credentials: string;
  webhook_secret: string;
  config: string;
  credit_balance: string;
}

export const EMPTY_PROVIDER: ProviderValues = { channel: "sms", provider_code: "", display_name: "", sender_id: "", credentials: "", webhook_secret: "", config: "", credit_balance: "" };

export function parseConfig(text: string): Record<string, unknown> | null {
  if (!text.trim()) return {};

  try {
    const value = JSON.parse(text) as unknown;

    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function providerProblems(values: ProviderValues, creating: boolean): Partial<Record<keyof ProviderValues, string>> {
  const out: Partial<Record<keyof ProviderValues, string>> = {};
  const name = values.display_name.trim();

  if (creating && !/^[a-z0-9_-]{2,40}$/.test(values.provider_code.trim())) out.provider_code = "validation.providerCode";
  if (name.length < 2 || name.length > 100) out.display_name = "validation.name";
  if (values.sender_id.length > 40) out.sender_id = "validation.tooLong";
  if (values.credentials.length > 4000) out.credentials = "validation.tooLong";
  if (values.webhook_secret && (values.webhook_secret.length < 16 || values.webhook_secret.length > 200)) out.webhook_secret = "validation.secret";
  if (parseConfig(values.config) === null) out.config = "validation.json";
  if (values.credit_balance.trim() && !isMoney(values.credit_balance)) out.credit_balance = "validation.money";

  return out;
}

/*
 * Secrets go only when typed: an empty box on
 * an edit keeps what the server holds (it never
 * sends them back).
 */
export function providerBody(values: ProviderValues, before?: ProviderValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (!before) {
    body.channel = values.channel;
    body.provider_code = values.provider_code.trim();
  }

  if (!before || values.display_name.trim() !== before.display_name.trim()) body.display_name = values.display_name.trim();
  if (!before ? values.sender_id.trim() : values.sender_id.trim() !== before.sender_id.trim()) body.sender_id = values.sender_id.trim();
  if (values.credentials) body.credentials = values.credentials;
  if (values.webhook_secret) body.webhook_secret = values.webhook_secret;

  const config = parseConfig(values.config) ?? {};

  if (!before ? Object.keys(config).length > 0 : JSON.stringify(config) !== JSON.stringify(parseConfig(before.config) ?? {})) body.config = config;
  if (!before ? values.credit_balance.trim() : values.credit_balance.trim() && values.credit_balance.trim() !== before.credit_balance.trim()) body.credit_balance = values.credit_balance.trim();

  return body;
}

/*
 * A preview reply's numbers, wherever they sit.
 */
export function numberAt(box: unknown, keys: readonly string[]): number | null {
  if (!box || typeof box !== "object") return null;

  for (const key of keys) {
    const value = (box as Record<string, unknown>)[key];

    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }

  return null;
}

export function textAt(box: unknown, keys: readonly string[]): string | null {
  if (!box || typeof box !== "object") return null;

  return pickText(box as Record<string, unknown>, keys);
}

/*
 * Excluded recipients by reason: { reason: n }
 * or [{ reason, count }].
 */
export function exclusionsOf(raw: unknown): { reason: string; count: number }[] {
  if (Array.isArray(raw)) {
    return raw
      .map((row) => ({ reason: String((row as Record<string, unknown>)?.reason ?? ""), count: Number((row as Record<string, unknown>)?.count ?? 0) }))
      .filter((row) => row.reason && Number.isFinite(row.count));
  }

  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>)
      .map(([reason, count]) => ({ reason, count: Number(count) }))
      .filter((row) => Number.isFinite(row.count));
  }

  return [];
}
