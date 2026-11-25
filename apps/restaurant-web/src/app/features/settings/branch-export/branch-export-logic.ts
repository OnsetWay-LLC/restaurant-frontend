/*
 * ==========================================
 * BRANCH EXPORT — PURE LOGIC (X1)
 * ==========================================
 *
 * Head office exports everything that belongs
 * to one branch (stock, staff, sales, books…)
 * as xlsx / csv / Postgres COPY files, so it
 * can be loaded back by a database admin if the
 * branch is archived. The job runs in the
 * background; the screen polls it.
 */
export const BRANCH_EXPORT = {
  /*
   * Tenant scope only (X1 §0).
   */
  run: "sys.branch_export.run",
} as const;

export const EXPORT_FORMATS = ["xlsx", "csv", "dat"] as const;

export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const EXPORT_STATUSES = ["queued", "running", "completed", "failed", "expired"] as const;

export type ExportStatus = (typeof EXPORT_STATUSES)[number];

export const EXPORT_PHASES = ["schema", "keys", "references", "tables", "packing"] as const;

/*
 * Poll every 2–3 s while a job is waiting or
 * running (X1 §2.2).
 */
export const POLL_MS = 2_500;

export const NOTE_MAX = 500;

export interface ExportProgress {
  phase: string | null;
  table?: string | null;
  done?: number | null;
  total?: number | null;
  rows?: number | string | null;
}

export interface ExportFile {
  format: ExportFormat | string;
  file_name: string;
  size_bytes?: number | string | null;
  sha256?: string | null;
}

export interface ManifestTable {
  name?: string;
  table?: string;
  group?: "branch" | "reference" | string;
  title_ar?: string | null;
  title?: string | null;
  rows?: number | string | null;
  row_count?: number | string | null;
}

export interface ExportManifest {
  branch?: unknown;
  options?: unknown;
  totals?: Record<string, unknown> | null;
  tables?: ManifestTable[];
  empty_tables?: unknown[];
  excluded_tables?: unknown[];
  late_foreign_keys?: unknown[];
  last_migration?: unknown;
  checksum?: unknown;
}

export interface BranchExportJob {
  id: string;
  branch_id: string;
  branch_code?: string | null;
  branch_name?: string | null;
  formats: (ExportFormat | string)[];
  include_archived: boolean;
  include_reference_rows: boolean;
  date_from: string | null;
  date_to: string | null;
  note: string | null;
  status: ExportStatus | string;
  progress: ExportProgress | null;
  requested_by?: string | null;
  requested_by_name?: string | null;
  requested_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
  files?: ExportFile[];
  table_count?: number | null;
  row_count?: string | number | null;
  reference_row_count?: string | number | null;
  warnings?: string[];
  download_count?: number | null;
  expires_at?: string | null;
  error_code?: string | null;
  error_message?: string | null;
  manifest?: ExportManifest | null;
}

export interface ExportPage {
  items: BranchExportJob[];
  total: number;
}

export function isActive(job: Pick<BranchExportJob, "status">): boolean {
  return job.status === "queued" || job.status === "running";
}

/*
 * 409 BRANCH_EXPORT_BUSY: one job at a time —
 * the one to show instead.
 */
export function activeJob(jobs: readonly BranchExportJob[]): BranchExportJob | null {
  return jobs.find(isActive) ?? null;
}

/*
 * 0–100, null while it isn't known yet
 * (queued, or no total).
 */
export function progressPercent(progress: ExportProgress | null | undefined): number | null {
  const done = Number(progress?.done);
  const total = Number(progress?.total);

  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return null;

  return Math.min(100, Math.max(0, Math.round((done / total) * 100)));
}

export function statusTone(status: string): "pending" | "info" | "success" | "error" | "inactive" {
  if (status === "queued") return "pending";
  if (status === "running") return "info";
  if (status === "completed") return "success";
  if (status === "failed") return "error";

  return "inactive";
}

/*
 * row_count / reference_row_count are bigint
 * strings: format without losing digits.
 */
export function formatCount(value: unknown, locale: string): string {
  if (value === null || value === undefined || value === "") return "—";

  const text = String(value).trim();

  if (!/^-?\d+$/.test(text)) return text;

  try {
    return new Intl.NumberFormat(locale).format(BigInt(text));
  } catch {
    return text;
  }
}

export function listOf<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

export function toPage(data: unknown): ExportPage {
  if (Array.isArray(data)) return { items: data as BranchExportJob[], total: data.length };

  const box = (data && typeof data === "object" ? data : {}) as { items?: unknown; total?: unknown };
  const items = listOf<BranchExportJob>(box.items);

  return { items, total: typeof box.total === "number" ? box.total : items.length };
}

/*
 * The manifest's table rows, as a title and a
 * count (never the raw table name when a
 * title exists).
 */
/*
 * Server values shown as text: a string or a
 * number as it is; an object by its usual
 * name fields (or nothing). An object handed
 * straight to the screen crashes the page.
 */
export function plainText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return String(value);

  if (Array.isArray(value)) {
    const parts = value.map(plainText).filter((part): part is string => Boolean(part));

    return parts.length ? parts.join(", ") : null;
  }

  if (typeof value === "object") {
    const box = value as Record<string, unknown>;

    for (const key of ["message", "text", "title_ar", "title", "name", "label", "value", "id", "code"]) {
      const found = plainText(box[key]);

      if (found) return found;
    }
  }

  return null;
}

export function manifestTables(manifest: ExportManifest | null | undefined, arabic: boolean): { key: string; title: string; reference: boolean; rows: string | number | null }[] {
  return listOf<ManifestTable>(manifest?.tables).map((row, index) => {
    const name = plainText(row.name) ?? plainText(row.table) ?? "";
    const title = (arabic ? plainText(row.title_ar) || plainText(row.title) : plainText(row.title) || plainText(row.title_ar)) || name;

    return {
      key: `${row.group ?? "branch"}:${name || index}`,
      title,
      reference: row.group === "reference",
      rows: typeof row.rows === "number" ? row.rows : typeof row.row_count === "number" ? row.row_count : plainText(row.rows) ?? plainText(row.row_count),
    };
  });
}

// ---------- the start form ----------
export interface ExportFormValues {
  branchId: string;
  formats: ExportFormat[];
  includeArchived: boolean;
  includeReferenceRows: boolean;
  dateFrom: string;
  dateTo: string;
  note: string;
}

export function emptyExportForm(branchId = ""): ExportFormValues {
  return {
    branchId,
    formats: [...EXPORT_FORMATS],
    includeArchived: true,
    includeReferenceRows: true,
    dateFrom: "",
    dateTo: "",
    note: "",
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export type ExportProblem = "branchRequired" | "formatsRequired" | "dateInvalid" | "dateRange" | "noteTooLong";

export function exportProblems(values: ExportFormValues): Partial<Record<"branch" | "formats" | "dateFrom" | "dateTo" | "note", ExportProblem>> {
  const problems: Partial<Record<"branch" | "formats" | "dateFrom" | "dateTo" | "note", ExportProblem>> = {};

  if (!values.branchId) problems.branch = "branchRequired";
  if (values.formats.length === 0) problems.formats = "formatsRequired";
  if (values.dateFrom && !DAY.test(values.dateFrom)) problems.dateFrom = "dateInvalid";
  if (values.dateTo && !DAY.test(values.dateTo)) problems.dateTo = "dateInvalid";
  if (!problems.dateFrom && !problems.dateTo && values.dateFrom && values.dateTo && values.dateFrom > values.dateTo) problems.dateTo = "dateRange";
  if (values.note.trim().length > NOTE_MAX) problems.note = "noteTooLong";

  return problems;
}

export function toggleFormat(formats: readonly ExportFormat[], format: ExportFormat, on: boolean): ExportFormat[] {
  const next = new Set(formats);

  if (on) next.add(format);
  else next.delete(format);

  /*
   * Keep the contract's order, no repeats.
   */
  return EXPORT_FORMATS.filter((value) => next.has(value));
}

export function exportBody(values: ExportFormValues): Record<string, unknown> {
  return {
    branch_id: values.branchId,
    formats: EXPORT_FORMATS.filter((format) => values.formats.includes(format)),
    include_archived: values.includeArchived,
    include_reference_rows: values.includeReferenceRows,
    ...(values.dateFrom ? { date_from: values.dateFrom } : {}),
    ...(values.dateTo ? { date_to: values.dateTo } : {}),
    ...(values.note.trim() ? { note: values.note.trim() } : {}),
  };
}

/*
 * X1 §4: the commands a database admin runs —
 * shown as code, never translated.
 */
export const LOAD_COMMANDS = {
  empty: "psql -v ON_ERROR_STOP=1 -d <db> -f load.sql",
  safe: "psql -v ON_ERROR_STOP=1 -d <db> -f load_safe.sql",
  noFk: "-v no_fk_checks=1",
} as const;
