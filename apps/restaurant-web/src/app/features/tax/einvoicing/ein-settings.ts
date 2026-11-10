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

export type FieldOption = string | number | { value: string | number; label?: string | null };

export interface FieldSpec {
  key: string;
  label: string;
  location: "credentials" | "config";
  type: FieldType | string;
  required?: boolean;
  options?: FieldOption[] | null;
  default?: unknown;
  help?: string | null;
}

export type EinCountryStatus = "implemented" | "interface_ready";

export type IntegrationModel = "direct_api" | "accredited_intermediary" | "certified_hardware_or_software" | "no_open_api";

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
  enabled: boolean;
  environment: "sandbox" | "production" | null;
  configured?: boolean;
  credential_fields?: FieldSpec[];
  config_fields?: FieldSpec[];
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

export function optionLabel(option: FieldOption): string {
  return typeof option === "object" && option !== null ? String(option.label ?? option.value) : String(option);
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

    config[spec.key] = configText(spec, saved === undefined ? spec.default : saved);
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
