import {
  isNumericColumn,
  localText,
  type ReportTable,
  type TableColumn,
} from "./centre-logic";

import {
  PRINT_COLUMN_TYPES,
  type PrintColumnType,
} from "./print-logic";

/*
 * ==========================================
 * CUSTOM REPORTS (N3_EXPORTS §2) — PURE LOGIC
 * ==========================================
 *
 * report.custom.manage (tenant):
 *   POST /reports/output/custom/validate
 *   POST/GET /reports/output/custom
 *   GET/PUT /reports/output/custom/:id
 *   POST /reports/output/custom/:id/actions/activate|deactivate
 * A definition: code, title, title_ar, source
 * (an export key or an `rpt_v_*` view),
 * columns[], filters[], permission, and the
 * date / branch columns. An active report shows
 * in the catalogue in every format.
 *
 * The code is made here and never shown. There
 * is no delete in the contract: a report is
 * switched off instead.
 */
export const CUSTOM_PERMISSION = "report.custom.manage";

export const COLUMN_TYPES = PRINT_COLUMN_TYPES;

export type ColumnType = PrintColumnType;

export const FILTER_TYPES = ["text", "number", "date", "boolean"] as const;

export type FilterType = (typeof FILTER_TYPES)[number];

export const SOURCE_KINDS = ["export", "view"] as const;

export type SourceKind = (typeof SOURCE_KINDS)[number];

export const TITLE_MAX = 150;

export const VIEW_PATTERN = /^rpt_v_[a-z0-9_]+$/;

const FIELD_PATTERN = /^[A-Za-z_][A-Za-z0-9_.]*$/;

export interface CustomColumn {
  key: string;
  label?: string | null;
  label_ar?: string | null;
  type?: string | null;
}

export interface CustomFilter {
  name: string;
  label?: string | null;
  label_ar?: string | null;
  type?: string | null;
  required?: boolean;
}

export interface CustomReport {
  id: string;
  code: string;
  title: string;
  title_ar?: string | null;
  source: string;
  columns?: CustomColumn[] | null;
  filters?: CustomFilter[] | null;
  permission?: string | null;
  date_column?: string | null;
  branch_column?: string | null;
  is_active?: boolean;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export function isActive(row: Pick<CustomReport, "is_active" | "status">): boolean {
  if (typeof row.is_active === "boolean") return row.is_active;

  return row.status === "active";
}

export const sourceKindOf = (source: string | null | undefined): SourceKind => (VIEW_PATTERN.test(source ?? "") ? "view" : "export");

// ---------- the form ----------
export interface ColumnRow {
  key: string;
  label: string;
  labelAr: string;
  type: ColumnType;
}

export interface FilterRow {
  name: string;
  label: string;
  labelAr: string;
  type: FilterType;
  required: boolean;
}

export interface CustomValues {
  title: string;
  titleAr: string;
  sourceKind: SourceKind;
  exportKey: string;
  viewName: string;
  columns: ColumnRow[];
  filters: FilterRow[];
  permission: string;
  dateColumn: string;
  branchColumn: string;
}

const asColumnType = (value: string | null | undefined): ColumnType => ((COLUMN_TYPES as readonly string[]).includes(value ?? "") ? (value as ColumnType) : "text");

const asFilterType = (value: string | null | undefined): FilterType => ((FILTER_TYPES as readonly string[]).includes(value ?? "") ? (value as FilterType) : "text");

export const emptyColumn = (key = "", type: ColumnType = "text"): ColumnRow => ({ key, label: "", labelAr: "", type });

export const emptyFilter = (): FilterRow => ({ name: "", label: "", labelAr: "", type: "text", required: false });

export function customValues(row: CustomReport | null): CustomValues {
  const kind = sourceKindOf(row?.source);

  return {
    title: row?.title ?? "",
    titleAr: row?.title_ar ?? "",
    sourceKind: kind,
    exportKey: kind === "export" ? (row?.source ?? "") : "",
    viewName: kind === "view" ? (row?.source ?? "") : "",
    columns: (row?.columns ?? []).map((column) => ({ key: column.key ?? "", label: column.label ?? "", labelAr: column.label_ar ?? "", type: asColumnType(column.type) })),
    filters: (row?.filters ?? []).map((filter) => ({ name: filter.name ?? "", label: filter.label ?? "", labelAr: filter.label_ar ?? "", type: asFilterType(filter.type), required: filter.required === true })),
    permission: row?.permission ?? "",
    dateColumn: row?.date_column ?? "",
    branchColumn: row?.branch_column ?? "",
  };
}

export type CustomField = "title" | "titleAr" | "source" | "columns" | "filters" | "dateColumn" | "branchColumn";

export type CustomProblems = Partial<Record<CustomField, string>> & {
  columnRows?: Record<number, "key" | "keyDuplicate" | "label">;
  filterRows?: Record<number, "name" | "nameDuplicate" | "label">;
};

export const sourceOf = (values: Pick<CustomValues, "sourceKind" | "exportKey" | "viewName">): string => (values.sourceKind === "view" ? values.viewName.trim() : values.exportKey.trim());

/*
 * Problems as i18n keys under custom.errors.*.
 */
export function customProblems(values: CustomValues): CustomProblems {
  const out: CustomProblems = {};

  if (!values.title.trim()) out.title = "titleRequired";
  else if (values.title.trim().length > TITLE_MAX) out.title = "titleLong";

  if (values.titleAr.trim().length > TITLE_MAX) out.titleAr = "titleLong";

  if (values.sourceKind === "view") {
    if (!values.viewName.trim()) out.source = "viewRequired";
    else if (!VIEW_PATTERN.test(values.viewName.trim())) out.source = "viewPattern";
  } else if (!values.exportKey.trim()) {
    out.source = "sourceRequired";
  }

  if (!values.columns.length) out.columns = "columnsRequired";

  const columnRows: NonNullable<CustomProblems["columnRows"]> = {};
  const seenColumns = new Set<string>();

  values.columns.forEach((column, index) => {
    const key = column.key.trim();

    if (!FIELD_PATTERN.test(key)) columnRows[index] = "key";
    else if (seenColumns.has(key)) columnRows[index] = "keyDuplicate";
    else if (!column.label.trim() && !column.labelAr.trim()) columnRows[index] = "label";

    seenColumns.add(key);
  });

  if (Object.keys(columnRows).length) {
    out.columnRows = columnRows;
    out.columns ??= "columnsInvalid";
  }

  const filterRows: NonNullable<CustomProblems["filterRows"]> = {};
  const seenFilters = new Set<string>();

  values.filters.forEach((filter, index) => {
    const name = filter.name.trim();

    if (!FIELD_PATTERN.test(name)) filterRows[index] = "name";
    else if (seenFilters.has(name)) filterRows[index] = "nameDuplicate";
    else if (!filter.label.trim() && !filter.labelAr.trim()) filterRows[index] = "label";

    seenFilters.add(name);
  });

  if (Object.keys(filterRows).length) {
    out.filterRows = filterRows;
    out.filters = "filtersInvalid";
  }

  if (values.dateColumn && !seenColumns.has(values.dateColumn)) out.dateColumn = "columnMissing";
  if (values.branchColumn && !seenColumns.has(values.branchColumn)) out.branchColumn = "columnMissing";

  return out;
}

export const hasCustomProblems = (problems: CustomProblems): boolean => Object.keys(problems).length > 0;

/*
 * A hidden code: custom_<slug>_<tail>. The slug
 * keeps a-z 0-9 only (Arabic titles fall back
 * to "report").
 */
export function customCode(title: string, tail: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return `custom_${slug || "report"}_${tail}`.slice(0, 64);
}

const trimOrNull = (value: string): string | null => value.trim() || null;

/*
 * The definition body (create / update /
 * validate). The code stays as it was on edit.
 */
export function customBody(values: CustomValues, code: string): Record<string, unknown> {
  const body: Record<string, unknown> = {
    code,
    title: values.title.trim(),
    title_ar: trimOrNull(values.titleAr),
    source: sourceOf(values),
    columns: values.columns.map((column) => ({
      key: column.key.trim(),
      label: column.label.trim() || column.labelAr.trim(),
      label_ar: column.labelAr.trim() || column.label.trim(),
      type: column.type,
    })),
    filters: values.filters.map((filter) => ({
      name: filter.name.trim(),
      label: filter.label.trim() || filter.labelAr.trim(),
      label_ar: filter.labelAr.trim() || filter.label.trim(),
      type: filter.type,
      required: filter.required,
    })),
    date_column: values.dateColumn || null,
    branch_column: values.branchColumn || null,
  };

  if (values.permission.trim()) body.permission = values.permission.trim();

  return body;
}

// ---------- validate ----------
export interface SourceField {
  key: string;
  type: ColumnType;
}

export interface Validation {
  ok: boolean;
  messages: string[];
  fields: SourceField[];
}

function messageOf(entry: unknown, language: string): string {
  if (typeof entry === "string") return entry;
  if (!entry || typeof entry !== "object") return "";

  const box = entry as Record<string, unknown>;
  const message = typeof box.message === "object" && box.message ? (box.message as Record<string, unknown>) : null;
  const text = message
    ? localText(message.en as string | undefined, message.ar as string | undefined, language)
    : localText(box.message as string | undefined, box.message_ar as string | undefined, language);
  const where = typeof box.field === "string" ? box.field : typeof box.path === "string" ? box.path : "";

  return [where, text || (typeof box.code === "string" ? box.code : "")].filter(Boolean).join(": ");
}

/*
 * The validate answer, whatever its exact
 * shape: ok / valid, errors / problems, and the
 * fields the source offers (columns /
 * available_columns / fields) as suggestions.
 */
export function readValidation(data: unknown, language: string): Validation {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
  const messages = [...list(box.errors), ...list(box.problems), ...list(box.issues)].map((entry) => messageOf(entry, language)).filter(Boolean);
  const declared = typeof box.ok === "boolean" ? box.ok : typeof box.valid === "boolean" ? box.valid : null;
  const rawFields = list(box.available_columns).length ? list(box.available_columns) : list(box.fields).length ? list(box.fields) : list(box.source_columns);
  const fields: SourceField[] = [];
  const seen = new Set<string>();

  for (const entry of rawFields) {
    const key = typeof entry === "string" ? entry : entry && typeof entry === "object" ? String((entry as { key?: unknown; name?: unknown }).key ?? (entry as { name?: unknown }).name ?? "") : "";
    const type = entry && typeof entry === "object" ? ((entry as { type?: unknown }).type as string | undefined) : undefined;

    if (key && !seen.has(key)) {
      seen.add(key);
      fields.push({ key, type: asColumnType(type) });
    }
  }

  return { ok: declared ?? messages.length === 0, messages, fields };
}

/*
 * Suggested fields not yet used as columns.
 */
export function unusedFields(fields: readonly SourceField[], columns: readonly ColumnRow[]): SourceField[] {
  const used = new Set(columns.map((column) => column.key.trim()));

  return fields.filter((field) => !used.has(field.key));
}

// ---------- run ----------
export interface RunField {
  name: string;
  label: string;
  type: FilterType | "branch";
  required: boolean;
}

/*
 * What the run asks for: from / to when a date
 * column is set, the branch when a branch
 * column is set, then the report's own filters.
 */
export function runFields(report: CustomReport, language: string, labels: { from: string; to: string; branch: string }): RunField[] {
  const out: RunField[] = [];

  if (report.date_column) out.push({ name: "from", label: labels.from, type: "date", required: false }, { name: "to", label: labels.to, type: "date", required: false });
  if (report.branch_column) out.push({ name: "branch_id", label: labels.branch, type: "branch", required: false });

  for (const filter of report.filters ?? []) {
    if (!filter.name || out.some((field) => field.name === filter.name)) continue;

    out.push({ name: filter.name, label: localText(filter.label, filter.label_ar, language) || filter.name, type: asFilterType(filter.type), required: filter.required === true });
  }

  return out;
}

export interface RunProblems {
  missing: string[];
  range: boolean;
}

export function runProblems(fields: readonly RunField[], values: Record<string, string>): RunProblems {
  const missing = fields.filter((field) => field.required && !(values[field.name] ?? "").trim()).map((field) => field.name);
  const from = values.from ?? "";
  const to = values.to ?? "";

  return { missing, range: Boolean(from && to && from > to) };
}

export function runParams(fields: readonly RunField[], values: Record<string, string>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};

  for (const field of fields) {
    const raw = (values[field.name] ?? "").trim();

    if (!raw) continue;

    if (field.type === "number" && Number.isFinite(Number(raw))) out[field.name] = Number(raw);
    else if (field.type === "boolean") out[field.name] = raw === "true";
    else out[field.name] = raw;
  }

  return out;
}

/*
 * ---------- preview from the CSV file ----------
 *
 * The run answers files only (N3 §1); CSV holds
 * the first table. Its header row is the
 * columns in the definition's order, so each
 * position takes the definition's key + type.
 */
export function parseCsv(textValue: string): string[][] {
  const source = textValue.charCodeAt(0) === 0xfeff ? textValue.slice(1) : textValue;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];

    if (quoted) {
      if (char === "\"") {
        if (source[index + 1] === "\"") {
          cell += "\"";
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
    } else if (char === "\"") {
      quoted = true;
    } else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[index + 1] === "\n") index += 1;

      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }

  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }

  return rows.filter((line) => line.some((value) => value.trim() !== ""));
}

export function csvTable(textValue: string, report: Pick<CustomReport, "title" | "title_ar" | "columns">, language: string): ReportTable {
  const [header = [], ...body] = parseCsv(textValue);
  const defined = report.columns ?? [];
  const columns: TableColumn[] = header.map((label, index) => {
    const column = defined[index];

    return { key: column?.key || `col_${index}`, label: label.trim() || localText(column?.label, column?.label_ar, language) || column?.key || "", type: column?.type ?? null };
  });
  const rows = body.map((cells) => Object.fromEntries(columns.map((column, index) => [column.key, cells[index] ?? ""])));

  return { title: localText(report.title, report.title_ar, language), columns, rows, totals: null, note: null, truncated: false };
}

/*
 * ---------- view: sort + group (screen and print only) ----------
 */
export type SortDir = "asc" | "desc";

export interface ViewOptions {
  sortKey: string;
  sortDir: SortDir;
  groupKey: string;
}

export interface ViewRow {
  kind: "row" | "subtotal";
  values: Record<string, unknown>;
}

export interface ViewTable {
  columns: TableColumn[];
  rows: ViewRow[];
  totals: Record<string, unknown> | null;
}

const numberOf = (value: unknown): number | null => {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || !value.trim()) return null;

  const parsed = Number(value.replace(/,/g, ""));

  return Number.isFinite(parsed) ? parsed : null;
};

/*
 * Empties always go last, whatever the
 * direction.
 */
function compare(a: unknown, b: unknown, type: string | null | undefined, locale: string, dir: SortDir = "asc"): number {
  const emptyA = a === null || a === undefined || a === "";
  const emptyB = b === null || b === undefined || b === "";

  if (emptyA || emptyB) return emptyA === emptyB ? 0 : emptyA ? 1 : -1;

  const sign = dir === "desc" ? -1 : 1;

  if (isNumericColumn(type)) {
    const x = numberOf(a);
    const y = numberOf(b);

    if (x !== null && y !== null) return sign * (x - y);
  }

  return sign * String(a).localeCompare(String(b), locale, { numeric: true });
}

const round4 = (value: number): string => (Math.round(value * 10_000) / 10_000).toFixed(4);

function sums(rows: readonly Record<string, unknown>[], columns: readonly TableColumn[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const column of columns) {
    if (!isNumericColumn(column.type) || column.type === "percent") continue;

    let total = 0;
    let any = false;

    for (const row of rows) {
      const value = numberOf(row[column.key]);

      if (value !== null) {
        total += value;
        any = true;
      }
    }

    if (any) out[column.key] = column.type === "integer" ? String(Math.round(total)) : round4(total);
  }

  return out;
}

/*
 * Sorted (empties last), optionally grouped by
 * one column with a subtotal row after each
 * group; totals sum the number columns.
 * Grouping sorts by the group first.
 */
export function viewTable(table: Pick<ReportTable, "columns" | "rows">, options: ViewOptions, subtotalLabel: (group: string) => string, locale = "en"): ViewTable {
  const typeOf = (key: string) => table.columns.find((column) => column.key === key)?.type ?? null;
  const sorted = [...table.rows].sort((a, b) => {
    if (options.groupKey) {
      const byGroup = compare(a[options.groupKey], b[options.groupKey], typeOf(options.groupKey), locale);

      if (byGroup) return byGroup;
    }

    if (!options.sortKey) return 0;

    return compare(a[options.sortKey], b[options.sortKey], typeOf(options.sortKey), locale, options.sortDir);
  });
  const totalsRow = sums(sorted, table.columns);
  const totals = Object.keys(totalsRow).length ? totalsRow : null;

  if (!options.groupKey) return { columns: table.columns, rows: sorted.map((values) => ({ kind: "row", values })), totals };

  const rows: ViewRow[] = [];
  let bucket: Record<string, unknown>[] = [];
  const flush = () => {
    if (!bucket.length) return;

    const group = String(bucket[0]?.[options.groupKey] ?? "");

    rows.push({ kind: "subtotal", values: { ...sums(bucket, table.columns), [options.groupKey]: subtotalLabel(group) } });
    bucket = [];
  };

  for (const row of sorted) {
    if (bucket.length && String(bucket[0]?.[options.groupKey] ?? "") !== String(row[options.groupKey] ?? "")) flush();

    rows.push({ kind: "row", values: row });
    bucket.push(row);
  }

  flush();

  return { columns: table.columns, rows, totals };
}

/*
 * The shown view as a plain table for
 * POST /reports/print (subtotals ride as rows).
 */
export function viewForPrint(view: ViewTable): { columns: TableColumn[]; rows: Record<string, unknown>[]; totals: Record<string, unknown> | null } {
  return { columns: view.columns, rows: view.rows.map((row) => row.values), totals: view.totals };
}
