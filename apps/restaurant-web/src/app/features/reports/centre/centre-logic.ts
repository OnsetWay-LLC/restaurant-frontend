/*
 * ==========================================
 * REPORTS CENTRE — PURE LOGIC
 * (R1_RPT_DIO, R2_REPORT_COVERAGE, T1_REPORTS_IO,
 *  N3_EXPORTS, SYS_Tools)
 * ==========================================
 */
export const RPT = {
  print: "report.print",
  brandingManage: "report.branding.manage",
  outputConfigure: "report.output.configure",
  issuedView: "report.issued.view",
  dioView: "dio.entity.view",
  dioConfigure: "dio.entity.configure",
  importRun: "dio.import.run",
  exportCreate: "dio.export.create",
  fullRequest: "dio.export.full.request",
  fullApprove: "dio.export.full.approve",
  trialBalance: "acc.trial-balance.view",
  invBalance: "inv.balance.view",
} as const;

export const FILE_FORMATS = ["pdf", "xlsx", "docx", "csv", "html"] as const;

export type FileFormat = (typeof FILE_FORMATS)[number];

export function isFileFormat(value: unknown): value is FileFormat {
  return typeof value === "string" && (FILE_FORMATS as readonly string[]).includes(value);
}

/*
 * The formats a report offers, kept in the
 * house order and limited to the ones the
 * restaurant enabled (N3 §1 settings).
 */
export function offeredFormats(formats: readonly string[] | null | undefined, enabled: readonly string[] | null | undefined): FileFormat[] {
  const own = (formats?.length ? formats : FILE_FORMATS).filter(isFileFormat);
  const allowed = enabled?.length ? new Set(enabled) : null;

  return FILE_FORMATS.filter((format) => own.includes(format) && (!allowed || allowed.has(format)));
}

/*
 * ---------- catalogue (R1 §2) ----------
 */
export interface CatalogParam {
  name: string;
  type?: string | null;
  required?: boolean;
  values?: string[] | null;
  description?: string | null;
  description_ar?: string | null;
}

export interface CatalogItem {
  code: string;
  group?: string | null;
  module?: string | null;
  title?: string | null;
  title_ar?: string | null;
  description?: string | null;
  description_ar?: string | null;
  permission?: string | null;
  kind?: string | null;
  runnable?: boolean;
  printable?: boolean;
  execution?: string | null;
  params?: CatalogParam[] | null;
  formats?: string[] | null;
  output_mode?: string | null;
}

export interface CatalogGroup {
  group: string;
  reports: CatalogItem[];
}

export function localText(en: string | null | undefined, ar: string | null | undefined, language: string): string {
  const first = language.startsWith("ar") ? ar : en;
  const second = language.startsWith("ar") ? en : ar;

  return (first || second || "").trim();
}

/*
 * Accepts { groups:[{group, reports}] } or a
 * flat list; filters by text and group; drops
 * empty groups; keeps the server's order.
 */
export function filterCatalog(data: unknown, search: string, group: string, language: string): CatalogGroup[] {
  const box = (data && typeof data === "object" ? data : {}) as { groups?: unknown };
  let groups: CatalogGroup[] = [];

  if (Array.isArray(box.groups)) {
    groups = (box.groups as CatalogGroup[]).map((entry) => ({ group: entry.group ?? "", reports: Array.isArray(entry.reports) ? entry.reports : [] }));
  } else if (Array.isArray(data)) {
    const byGroup = new Map<string, CatalogItem[]>();

    for (const item of data as CatalogItem[]) {
      const key = item.group ?? item.module ?? "";

      byGroup.set(key, [...(byGroup.get(key) ?? []), item]);
    }

    groups = [...byGroup.entries()].map(([key, reports]) => ({ group: key, reports }));
  }

  const needle = search.trim().toLowerCase();

  return groups
    .filter((entry) => !group || entry.group === group)
    .map((entry) => ({
      group: entry.group,
      reports: entry.reports.filter((item) => {
        if (!needle) return true;

        const text = `${localText(item.title, item.title_ar, language)} ${localText(item.description, item.description_ar, language)}`.toLowerCase();

        return text.includes(needle);
      }),
    }))
    .filter((entry) => entry.reports.length > 0);
}

export type ParamInput = "date" | "number" | "boolean" | "select" | "branch" | "text";

/*
 * How to ask for a parameter. `branch_id` uses
 * the branch picker; ids of other things (an
 * item, an account…) aren't typed by hand —
 * the caller hides them (see isPickable).
 */
export function paramInput(param: CatalogParam): ParamInput {
  const type = (param.type ?? "").toLowerCase();

  if (param.name === "branch_id") return "branch";
  if (param.values?.length || type === "enum") return "select";
  if (type.includes("date") || param.name === "as_of" || param.name.endsWith("_from") || param.name.endsWith("_to") || param.name === "from" || param.name === "to") return "date";
  if (type === "boolean" || type === "bool") return "boolean";
  if (type === "number" || type === "integer" || type === "int") return "number";

  return "text";
}

/*
 * Technical id parameters (customer_id, item_id,
 * shiftId…) can't be typed by a person; they're
 * left out of the generic form unless required.
 */
export function isPickable(param: CatalogParam): boolean {
  if (param.name === "branch_id") return true;

  return !/(_id|Id)$/.test(param.name);
}

export interface ParamProblems {
  missing: string[];
  range?: "order" | "tooLong";
}

export function dayDiff(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);

  if (Number.isNaN(a) || Number.isNaN(b)) return 0;

  return Math.round((b - a) / 86_400_000);
}

/*
 * Common filters (R1 §2): date_from/date_to up
 * to 366 days.
 */
export function paramProblems(params: readonly CatalogParam[], values: Record<string, string>): ParamProblems {
  const missing = params.filter((param) => param.required && !String(values[param.name] ?? "").trim()).map((param) => param.name);
  const from = values.date_from || values.from;
  const to = values.date_to || values.to;
  const problems: ParamProblems = { missing };

  if (from && to) {
    const days = dayDiff(from, to);

    if (days < 0) problems.range = "order";
    else if (days > 366) problems.range = "tooLong";
  }

  return problems;
}

export function hasProblems(problems: ParamProblems): boolean {
  return problems.missing.length > 0 || Boolean(problems.range);
}

/*
 * Values → request params: empties dropped,
 * booleans and numbers typed.
 */
export function buildParams(params: readonly CatalogParam[], values: Record<string, string>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};

  for (const param of params) {
    const raw = String(values[param.name] ?? "").trim();

    if (!raw) continue;

    const input = paramInput(param);

    if (input === "boolean") out[param.name] = raw === "true";
    else if (input === "number" && Number.isFinite(Number(raw))) out[param.name] = Number(raw);
    else out[param.name] = raw;
  }

  return out;
}

/*
 * ---------- report runs (R1 §3) ----------
 */
export const RUN_STATUSES = ["queued", "running", "completed", "failed", "cancelled"] as const;

export function runIsDone(status: string | null | undefined): boolean {
  return status === "completed" || status === "failed" || status === "cancelled";
}

export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";

export function runTone(status: string | null | undefined): Tone {
  switch (status) {
    case "completed":
      return "success";
    case "failed":
      return "danger";
    case "cancelled":
      return "neutral";
    default:
      return "info";
  }
}

/*
 * ---------- tables of any shape ----------
 *
 * A run result, an inventory hub envelope and a
 * sales hub `doc` share { columns, rows, totals }.
 */
export interface TableColumn {
  key: string;
  label: string;
  type?: string | null;
}

export interface ReportTable {
  title: string;
  columns: TableColumn[];
  rows: Record<string, unknown>[];
  totals: Record<string, unknown> | null;
  note: string | null;
  truncated: boolean;
}

export function normalizeTable(data: unknown, language: string): ReportTable {
  const outer = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const box = (outer.doc && typeof outer.doc === "object" ? outer.doc : outer) as Record<string, unknown>;
  const rawColumns = Array.isArray(box.columns) ? (box.columns as Record<string, unknown>[]) : [];
  const rows = Array.isArray(box.rows) ? (box.rows as Record<string, unknown>[]) : [];
  const columns: TableColumn[] = rawColumns
    .map((column) => ({
      key: String(column.key ?? ""),
      // inventory hub: label = Arabic, label_en = English; others: label in the asked language
      label: String((language.startsWith("ar") ? column.label : (column.label_en ?? column.label)) ?? column.key ?? ""),
      type: (column.type as string | undefined) ?? null,
    }))
    .filter((column) => column.key);

  if (!columns.length && rows[0]) {
    for (const key of Object.keys(rows[0])) {
      if (!/(^id$|_id$)/.test(key)) columns.push({ key, label: key, type: null });
    }
  }

  const title = localText((box.title as string | undefined) ?? (outer.title as string | undefined), (box.title_ar as string | undefined) ?? (outer.title_ar as string | undefined), language);
  const totals = box.totals && typeof box.totals === "object" ? (box.totals as Record<string, unknown>) : null;

  return {
    title,
    columns,
    rows,
    totals,
    note: typeof box.note === "string" ? box.note : null,
    truncated: box.truncated === true || outer.truncated === true,
  };
}

const MONEY_TYPES = new Set(["money", "amount", "number", "decimal", "qty", "quantity"]);

export function isNumericColumn(type: string | null | undefined): boolean {
  return Boolean(type && (MONEY_TYPES.has(type) || type === "integer" || type === "percent"));
}

/*
 * One cell as text. Money/quantities stay
 * strings (4 decimals) and are shown with up
 * to 3 decimals; never parsed as document
 * numbers (central numbering changes them).
 */
export function cellText(value: unknown, type: string | null | undefined, locale: string): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "✓" : "—";

  if (isNumericColumn(type) && (typeof value === "number" || (typeof value === "string" && /^-?\d+(\.\d+)?$/.test(value)))) {
    const digits = type === "integer" ? 0 : type === "percent" ? 2 : 3;

    return `${new Intl.NumberFormat(locale, { minimumFractionDigits: type === "integer" ? 0 : Math.min(2, digits), maximumFractionDigits: digits }).format(Number(value))}${type === "percent" ? "%" : ""}`;
  }

  if ((type === "date" || type === "datetime") && typeof value === "string") {
    const time = Date.parse(value);

    if (!Number.isNaN(time)) {
      return new Intl.DateTimeFormat(locale, type === "date" ? { dateStyle: "medium", timeZone: "UTC" } : { dateStyle: "medium", timeStyle: "short" }).format(new Date(time));
    }
  }

  if (typeof value === "object") return JSON.stringify(value);

  return String(value);
}

/*
 * ---------- data import / export (R1 §7–8, N3 §3) ----------
 */
export interface DataEntity {
  key: string;
  title?: string | null;
  title_ar?: string | null;
  module?: string | null;
  kind?: string | null;
  supports_export?: boolean;
  supports_import?: boolean;
  supports_upsert?: boolean;
  is_sensitive?: boolean;
  is_active?: boolean;
  can_export?: boolean;
  can_import?: boolean;
  available?: boolean;
  import_blocked_reason?: { en?: string | null; ar?: string | null } | string | null;
}

export function blockedReason(entity: DataEntity, language: string): string | null {
  const reason = entity.import_blocked_reason;

  if (!reason) return null;
  if (typeof reason === "string") return reason;

  return localText(reason.en, reason.ar, language) || null;
}

export function canImport(entity: DataEntity): boolean {
  return entity.available !== false && entity.is_active !== false && entity.supports_import !== false && entity.can_import !== false && !entity.import_blocked_reason;
}

export const DUPLICATE_MODES = ["insert_only", "skip", "upsert"] as const;

export type DuplicateMode = (typeof DUPLICATE_MODES)[number];

export function duplicateModes(entity: DataEntity): DuplicateMode[] {
  return entity.supports_upsert ? [...DUPLICATE_MODES] : ["insert_only", "skip"];
}

export interface ImportReport {
  total_rows?: number;
  valid_rows?: number;
  invalid_rows?: number;
  inserted?: number;
  created?: number;
  updated?: number;
  skipped?: number;
  failed?: number;
  committed?: boolean;
  dry_run?: boolean;
  atomic?: boolean;
  ignored_columns?: string[];
  errors?: { row?: number | null; column?: string | null; message?: string | null }[];
  results?: { row?: number; status?: string; message?: string | null; code?: string | null }[];
}

/*
 * Rows the server refused: validation errors
 * plus failed results (old importers, atomic:false).
 */
export function importProblems(report: ImportReport | null | undefined): { row: number | null; column: string | null; message: string }[] {
  if (!report) return [];

  const errors = (report.errors ?? []).map((error) => ({ row: error.row ?? null, column: error.column ?? null, message: error.message ?? "" }));
  const failed = (report.results ?? [])
    .filter((result) => result.status === "failed")
    .map((result) => ({ row: result.row ?? null, column: null, message: result.message ?? "" }));

  return [...errors, ...failed].sort((a, b) => (a.row ?? 0) - (b.row ?? 0));
}

export const FULL_EXPORT_MIN_ENTITIES = 8;

export const FULL_EXPORT_MIN_SENSITIVE = 2;

export const FULL_EXPORT_REASON_MIN = 10;

/*
 * R1 §8: a job is "full" when asked, or with 2+
 * sensitive entities, or with 8+ entities —
 * then it needs a reason, the password and a
 * second person's approval.
 */
export function isFullExport(keys: readonly string[], entities: readonly DataEntity[], fullAsked: boolean): boolean {
  if (fullAsked) return true;
  if (keys.length >= FULL_EXPORT_MIN_ENTITIES) return true;

  const sensitive = entities.filter((entity) => keys.includes(entity.key) && entity.is_sensitive).length;

  return sensitive >= FULL_EXPORT_MIN_SENSITIVE;
}

export function exportJobProblems(keys: readonly string[], full: boolean, reason: string, password: string): { keys?: true; reason?: true; password?: true } {
  const problems: { keys?: true; reason?: true; password?: true } = {};

  if (!keys.length) problems.keys = true;

  if (full) {
    if (reason.trim().length < FULL_EXPORT_REASON_MIN) problems.reason = true;
    if (!password) problems.password = true;
  }

  return problems;
}

export const EXPORT_JOB_STATUSES = ["pending_approval", "ready", "rejected", "cancelled", "downloaded", "expired", "failed"] as const;

export function exportJobTone(status: string | null | undefined): Tone {
  switch (status) {
    case "ready":
      return "success";
    case "pending_approval":
      return "warning";
    case "rejected":
    case "failed":
      return "danger";
    case "downloaded":
      return "info";
    default:
      return "neutral";
  }
}

/*
 * ---------- system exports (SYS §1) ----------
 */
export interface ExportFilter {
  name: string;
  type?: string | null;
  description?: string | null;
  required?: boolean;
}

export interface ExportCatalogItem {
  key: string;
  title?: string | null;
  title_ar?: string | null;
  module?: string | null;
  formats?: string[] | null;
  filters?: ExportFilter[] | null;
}

/*
 * enum filters list their choices in the
 * description: "active | inactive | blacklisted."
 */
export function enumChoices(filter: ExportFilter): string[] {
  if ((filter.type ?? "") !== "enum" || !filter.description) return [];

  const text = filter.description.replace(/\(.*?\)/g, "").replace(/\.$/, "");

  return text.includes("|")
    ? text
        .split("|")
        .map((part) => part.trim().split(/\s+/)[0] ?? "")
        .filter((part) => /^[a-z_]+$/.test(part))
    : [];
}

export function groupByModule<T extends { module?: string | null }>(items: readonly T[]): [string, T[]][] {
  const map = new Map<string, T[]>();

  for (const item of items) {
    const key = item.module ?? "";

    map.set(key, [...(map.get(key) ?? []), item]);
  }

  return [...map.entries()];
}

/*
 * ---------- letterhead (R1 §5) ----------
 */
export const PAPER_SIZES = ["A4", "A5", "Letter"] as const;

export const LOGO_MAX_BYTES = 1024 * 1024;

export const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export function logoProblem(file: File | { size: number; type: string }): "type" | "size" | null {
  if (!(LOGO_TYPES as readonly string[]).includes(file.type)) return "type";
  if (file.size > LOGO_MAX_BYTES) return "size";

  return null;
}

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}
