/*
 * ==========================================
 * E-INVOICING COUNTRIES & SETTINGS — PURE LOGIC (EIN §2–§3)
 * ==========================================
 *
 * The settings form is drawn from the field
 * list the server sends for each country
 * (FieldSpec), never hard-coded here. Secrets
 * never come back: only "set" and a mask.
 */
export type FieldType = "string" | "secret" | "number" | "boolean" | "select";

export type FieldOption = string | number | { value: string | number; label?: string | null; label_i18n?: LocalTexts | null };

/*
 * Proposed (backend request): the server's
 * texts per language ({ ar, en, ... }). Until
 * it sends them, the English text is shown.
 */
export type LocalTexts = Record<string, string>;
export type LocalLists = Record<string, string[]>;

export interface FieldSpec {
  key: string;
  label: string;
  location: "credentials" | "config";
  type: FieldType | string;
  required?: boolean;
  options?: FieldOption[] | null;
  default?: unknown;
  help?: string | null;
  label_i18n?: LocalTexts | null;
  help_i18n?: LocalTexts | null;
}

export type EinCountryStatus = "implemented" | "interface_ready";

export type IntegrationModel = "direct_api" | "accredited_intermediary" | "certified_hardware_or_software" | "no_open_api";

/*
 * X4 addendum: the authority's API address. The
 * list sends production + sandbox; one country
 * also sends the address in use (`effective`)
 * and whether a custom one is saved
 * (`overridden`).
 */
export interface EinEndpoints {
  production?: string | null;
  sandbox?: string | null;
  effective?: string | null;
  overridden?: boolean | null;
}

export interface EinCountry {
  country_code: string;
  display_name: string;
  implemented: boolean;
  status: EinCountryStatus | string;
  integration_model: IntegrationModel | string;
  required_from_restaurant?: string[];
  legal_dates?: string[];
  docs_urls?: string[];
  notes?: string[];
  required_from_restaurant_i18n?: LocalLists | null;
  legal_dates_i18n?: LocalLists | null;
  notes_i18n?: LocalLists | null;
  enabled: boolean;
  environment: "sandbox" | "production" | null;
  configured?: boolean;
  credential_fields?: FieldSpec[];
  config_fields?: FieldSpec[];
  endpoints?: EinEndpoints | null;
}

export interface CredentialState {
  key: string;
  set: boolean;
  masked: string | null;
}

export interface EinSettings extends EinCountry {
  config: Record<string, unknown>;
  credentials: CredentialState[];
  enabled_at?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
}

export interface TestResult {
  ok: boolean;
  message?: string | null;
  details?: Record<string, unknown> | null;
}

// ---------- legal dates ----------
export type SourceTag = "OFF" | "SEC" | "MEM" | "CONFLICT";

/*
 * "ATCUD + QR ... [SEC]" → text + tag. The tag
 * says how sure the date is: it must stay
 * visible (§2).
 */
export function legalDate(line: string): { text: string; tag: SourceTag | null } {
  const match = /\s*\[(OFF|SEC|MEM|CONFLICT)\]\s*$/.exec(line);

  if (!match) return { text: line.trim(), tag: null };

  return { text: line.slice(0, match.index).trim(), tag: match[1] as SourceTag };
}

export const TAG_TONE: Record<SourceTag, "success" | "info" | "warning" | "error"> = {
  OFF: "success",
  SEC: "info",
  MEM: "warning",
  CONFLICT: "error",
};

// ---------- form values ----------
export interface FormValues {
  enabled: boolean;
  environment: "sandbox" | "production";
  /*
   * Config values as text / boolean.
   */
  config: Record<string, string | boolean>;
  /*
   * Write-only: empty = keep what is saved.
   */
  credentials: Record<string, string>;
  /*
   * Saved secrets the user chose to remove.
   */
  clear: Record<string, boolean>;
}

export function optionValue(option: FieldOption): string {
  return typeof option === "object" && option !== null ? String(option.value) : String(option);
}

export function optionLabel(option: FieldOption, language = "en"): string {
  return typeof option === "object" && option !== null ? localText(option.label_i18n, language, String(option.label ?? option.value)) : String(option);
}

/*
 * The server text in the reader's language,
 * else the one it always sends.
 */
export function localText(texts: LocalTexts | null | undefined, language: string, fallback: string): string {
  const base = language.split("-")[0];

  return texts?.[language]?.trim() || texts?.[base]?.trim() || fallback;
}

export function localList(lists: LocalLists | null | undefined, language: string, fallback: readonly string[] | undefined): string[] {
  const base = language.split("-")[0];
  const picked = lists?.[language] ?? lists?.[base];

  return Array.isArray(picked) && picked.length ? picked : [...(fallback ?? [])];
}

function configText(spec: FieldSpec, value: unknown): string | boolean {
  if (spec.type === "boolean") return value === true || value === "true";
  if (value === null || value === undefined) return "";

  return String(value);
}

export function formValues(settings: EinSettings): FormValues {
  const config: Record<string, string | boolean> = {};

  for (const spec of settings.config_fields ?? []) {
    const saved = settings.config?.[spec.key];

    // nothing saved yet (or saved empty): the server's default fills it
    const empty = saved === undefined || saved === null || saved === "";

    config[spec.key] = configText(spec, empty && spec.default !== undefined ? spec.default : saved);
  }

  const credentials: Record<string, string> = {};

  for (const spec of settings.credential_fields ?? []) credentials[spec.key] = "";

  return {
    enabled: Boolean(settings.enabled),
    environment: settings.environment === "production" ? "production" : "sandbox",
    config,
    credentials,
    clear: {},
  };
}

function configValue(spec: FieldSpec, value: string | boolean): unknown {
  if (spec.type === "boolean") return value === true;

  const text = String(value).trim();

  if (text === "") return null;
  if (spec.type === "number") {
    const number = Number(text);

    return Number.isFinite(number) ? number : text;
  }

  return text;
}

const same = (a: unknown, b: unknown) => (a ?? null) === (b ?? null) || String(a ?? "") === String(b ?? "");

/*
 * §3.2 PUT body, only what changed:
 * - credentials: a typed value replaces, ""
 *   removes, missing keeps.
 * - config: shallow merge, null removes.
 */
export function settingsBody(before: EinSettings, values: FormValues) {
  const body: {
    enabled?: boolean;
    environment?: "sandbox" | "production";
    credentials?: Record<string, string>;
    config?: Record<string, unknown>;
  } = {};

  if (values.enabled !== Boolean(before.enabled)) body.enabled = values.enabled;
  if (values.environment !== (before.environment ?? "sandbox")) body.environment = values.environment;

  const credentials: Record<string, string> = {};

  for (const spec of before.credential_fields ?? []) {
    const typed = values.credentials[spec.key] ?? "";

    if (typed !== "") credentials[spec.key] = typed;
    else if (values.clear[spec.key]) credentials[spec.key] = "";
  }

  if (Object.keys(credentials).length) body.credentials = credentials;

  const config: Record<string, unknown> = {};

  for (const spec of before.config_fields ?? []) {
    const next = configValue(spec, values.config[spec.key] ?? "");
    const saved = before.config?.[spec.key];

    if (spec.type === "boolean") {
      if (next !== (saved === true || saved === "true")) config[spec.key] = next;
    } else if (next === null) {
      if (saved !== undefined && saved !== null && saved !== "") config[spec.key] = null;
    } else if (!same(next, saved)) {
      config[spec.key] = next;
    }
  }

  if (Object.keys(config).length) body.config = config;

  return body;
}

export const isEmptyBody = (body: ReturnType<typeof settingsBody>) => Object.keys(body).length === 0;

/*
 * Before saving with "enabled": required fields
 * the form can see are filled (the server
 * checks again and answers errors[]).
 */
export function missingRequired(settings: EinSettings, values: FormValues): string[] {
  const missing: string[] = [];

  for (const spec of settings.config_fields ?? []) {
    const value = values.config[spec.key];

    if (spec.required && spec.type !== "boolean" && String(value ?? "").trim() === "") missing.push(`config.${spec.key}`);
  }

  for (const spec of settings.credential_fields ?? []) {
    const saved = settings.credentials?.find((row) => row.key === spec.key)?.set ?? false;
    const typed = (values.credentials[spec.key] ?? "") !== "";

    if (spec.required && !typed && (!saved || values.clear[spec.key])) missing.push(`credentials.${spec.key}`);
  }

  return missing;
}

/*
 * 422 EIN_SETTINGS_INVALID errors[{field, code,
 * message}] → message by "config.x" /
 * "credentials.y". Fields not on the form are
 * kept under "" (shown above the form).
 */
export function fieldErrors(errors: unknown, specs: FieldSpec[]): Record<string, string> {
  if (!Array.isArray(errors)) return {};

  const known = new Set(specs.map((spec) => `${spec.location}.${spec.key}`));
  const out: Record<string, string> = {};

  for (const row of errors) {
    const box = (row && typeof row === "object" ? row : {}) as { field?: unknown; message?: unknown; code?: unknown };
    const field = typeof box.field === "string" ? box.field : "";
    const message = typeof box.message === "string" && box.message ? box.message : "";
    const target = known.has(field) ? field : "";
    const line = message || (target ? "" : field);

    if (!line && !target) continue;

    out[target] = out[target] ? `${out[target]}\n${line}` : line;
  }

  return out;
}

export const fieldId = (spec: Pick<FieldSpec, "location" | "key">) => `${spec.location}.${spec.key}`;

export const isMock = (settings: Pick<EinSettings, "config"> | null | undefined) => settings?.config?.mock === true;

// ---------- API address (X4 addendum) ----------
/*
 * The settings field that overrides the API
 * address: the server shows the address in use
 * under it.
 */
export const ENDPOINT_FIELD = "base_url";

export const isEndpointField = (spec: Pick<FieldSpec, "key" | "location">) => spec.location === "config" && spec.key === ENDPOINT_FIELD;

/*
 * The official address of the picked
 * environment, as the field's placeholder;
 * else the field's default.
 */
export function endpointPlaceholder(endpoints: EinEndpoints | null | undefined, environment: FormValues["environment"], fallback: unknown): string | undefined {
  const url = endpoints?.[environment]?.trim();

  if (url) return url;

  return typeof fallback === "string" || typeof fallback === "number" ? String(fallback) : undefined;
}

/*
 * The one-country reply carries the endpoints;
 * the settings reply may too (it wins).
 */
export function pickEndpoints(settings: Pick<EinCountry, "endpoints"> | null | undefined, country: Pick<EinCountry, "endpoints"> | null | undefined): EinEndpoints | null {
  return settings?.endpoints ?? country?.endpoints ?? null;
}

// ---------- Saudi onboarding (§3.6) ----------
export const SA_STEPS = ["generate-csr", "compliance-csid", "run-compliance-checks", "production-csid", "enable"] as const;

export type SaStep = (typeof SA_STEPS)[number];

/*
 * next_step is free text from the server; read
 * it by its words. Unknown → null (stay).
 */
export function saStepFromNext(next: unknown): number | null {
  if (typeof next !== "string" || !next.trim()) return null;

  const text = next.toLowerCase().replace(/[\s_]+/g, "-");

  if (text.includes("production")) return 3;
  if (text.includes("check")) return 2;
  if (text.includes("compliance") || text.includes("otp") || text.includes("csid")) return 1;
  if (text.includes("enable") || text.includes("activate") || text.includes("settings")) return 4;
  if (text.includes("csr") || text.includes("generate")) return 0;

  return null;
}

export const otpProblem = (otp: string) => (/^\d{6}$/.test(otp.trim()) ? null : "einSettings.sa.errors.otp");

export interface ComplianceResult {
  passed: boolean;
  at?: string | null;
  invoice_type_mask?: string | null;
  results?: { label: string; http_status?: number | null; outcome?: string | null; messages?: string[] }[];
}

export const outcomeTone = (outcome: string | null | undefined): "success" | "error" | "warning" => {
  const text = String(outcome ?? "").toLowerCase();

  if (text.includes("fail") || text.includes("reject") || text.includes("error")) return "error";
  if (text.includes("warn")) return "warning";
  if (text.includes("pass") || text.includes("ok") || text.includes("accept") || text.includes("clear") || text.includes("report")) return "success";
  if (text.includes("warn")) return "warning";

  return "error";
};

/*
 * The countries this view is about: the
 * picked branch's country, or (all branches)
 * the countries the user's branches are in.
 * A country with no branch isn't shown.
 */
export function branchCountries(branches: readonly { id: string; countryCode: string }[], selectedBranchId: string | null, allBranches: string): Set<string> {
  const picked = selectedBranchId && selectedBranchId !== allBranches ? branches.filter((branch) => branch.id === selectedBranchId) : branches;

  return new Set(picked.map((branch) => branch.countryCode.trim().toUpperCase()).filter(Boolean));
}

/*
 * ==========================================
 * THE SERVER'S TEXTS IN 9 LANGUAGES
 * ==========================================
 *
 * Field names, hints, options, notes, "what to
 * prepare" and dates come from the server in
 * English. restaurant/tax einServer.<country>
 * holds them translated, next to the English
 * they were made from: a translation is used
 * only while the server still sends that exact
 * English (a changed text shows as sent,
 * never a stale translation). The server's own
 * *_i18n texts win when it sends them.
 */
export type Translate = (key: string) => string | undefined;

export function serverText(english: Translate, local: Translate, key: string, sent: string): string {
  return english(key) === sent ? (local(key) ?? sent) : sent;
}

export function serverList(english: Translate, local: Translate, key: string, sent: readonly string[]): string[] {
  return sent.map((line, index) => serverText(english, local, `${key}.${index}`, line));
}

/*
 * An option code ("general_sales") as words;
 * an unknown code shows as it is.
 */
export function serverOption(local: Translate, key: string, value: string): string {
  return local(key) ?? value;
}
