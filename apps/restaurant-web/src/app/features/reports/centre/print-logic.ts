import {
  reportPaperCss,
  type ReportPaper,
} from "../../../lib/report-paper";

import type {
  ReportTable,
  TableColumn,
} from "./centre-logic";

import type {
  HubTab,
} from "./financial-hub-logic";

/*
 * ==========================================
 * REPORTS CENTRE — PRINT (R1 §4) — PURE LOGIC
 * ==========================================
 *
 * The server answers print-ready HTML (A4/RTL,
 * self-contained, letterhead). Any table shown
 * on screen goes to POST /reports/print; this
 * file builds that body.
 */
export const PRINT_ORIENTATIONS = ["portrait", "landscape"] as const;

export type PrintOrientation = (typeof PRINT_ORIENTATIONS)[number];

export const isPrintOrientation = (value: unknown): value is PrintOrientation => (PRINT_ORIENTATIONS as readonly unknown[]).includes(value);

export const PRINT_COLUMN_TYPES = ["text", "integer", "number", "money", "percent", "date", "datetime"] as const;

export type PrintColumnType = (typeof PRINT_COLUMN_TYPES)[number];

const TYPE_ALIASES: Record<string, PrintColumnType> = {
  amount: "money",
  currency: "money",
  decimal: "number",
  float: "number",
  qty: "number",
  quantity: "number",
  int: "integer",
  count: "integer",
  pct: "percent",
  percentage: "percent",
  timestamp: "datetime",
  time: "datetime",
};

/*
 * Any column type seen on screen → one the
 * print endpoint accepts (unknown → text).
 */
export function printColumnType(type: string | null | undefined): PrintColumnType {
  const value = (type ?? "").trim().toLowerCase();

  if ((PRINT_COLUMN_TYPES as readonly string[]).includes(value)) return value as PrintColumnType;

  return TYPE_ALIASES[value] ?? "text";
}

/*
 * The print language: the server prints Arabic
 * or English (R2 §1); every other UI language
 * prints in English.
 */
export function printLang(language: string | null | undefined): "ar" | "en" {
  return (language ?? "").toLowerCase().startsWith("ar") ? "ar" : "en";
}

export interface PrintFilter {
  label: string;
  value: string;
}

/*
 * Active filters as label/value text; empty
 * ones are dropped.
 */
export function printFilters(entries: readonly (readonly [string, string | null | undefined | false])[]): PrintFilter[] {
  const out: PrintFilter[] = [];

  for (const [label, value] of entries) {
    const text = typeof value === "string" ? value.trim() : "";

    if (label.trim() && text) out.push({ label: label.trim(), value: text });
  }

  return out;
}

export interface PrintColumn {
  key: string;
  label: string;
  type: PrintColumnType;
}

export interface PrintTableInput {
  columns: readonly TableColumn[];
  rows: readonly Record<string, unknown>[];
  totals?: Record<string, unknown> | null;
  note?: string | null;
}

export interface PrintRequest {
  title: string;
  description?: string;
  filters: PrintFilter[];
  columns: PrintColumn[];
  rows: Record<string, unknown>[];
  totals?: Record<string, unknown>;
  totals_label?: string;
  note?: string;
  lang: "ar" | "en";
  orientation: PrintOrientation;
  branch_id?: string;
  report_code?: string;
}

export interface PrintBodyOptions {
  title: string;
  description?: string | null;
  filters?: readonly PrintFilter[];
  table: PrintTableInput;
  totalsLabel?: string | null;
  note?: string | null;
  language: string;
  orientation: PrintOrientation;
  branchId?: string | null;
  reportCode?: string | null;
}

const isEmpty = (value: unknown) => value === undefined || value === null || value === "";

/*
 * The POST /reports/print body. Only shown
 * columns travel; each row keeps just those
 * keys; totals keep only shown, non-empty
 * cells. `autoprint` is never sent (the app
 * prints itself).
 */
export function buildPrintBody(options: PrintBodyOptions): PrintRequest {
  const columns: PrintColumn[] = options.table.columns
    .filter((column) => column.key)
    .map((column) => ({ key: column.key, label: column.label || column.key, type: printColumnType(column.type) }));
  const keys = columns.map((column) => column.key);
  const rows = options.table.rows.map((row) => {
    const out: Record<string, unknown> = {};

    for (const key of keys) out[key] = isEmpty(row[key]) ? null : row[key];

    return out;
  });
  const body: PrintRequest = {
    title: options.title.trim(),
    filters: [...(options.filters ?? [])],
    columns,
    rows,
    lang: printLang(options.language),
    orientation: options.orientation,
  };
  const totals: Record<string, unknown> = {};

  for (const key of keys) {
    const value = options.table.totals?.[key];

    if (!isEmpty(value)) totals[key] = value;
  }

  if (Object.keys(totals).length) {
    body.totals = totals;

    if (options.totalsLabel?.trim()) body.totals_label = options.totalsLabel.trim();
  }

  const description = options.description?.trim();
  const note = (options.note ?? options.table.note ?? "").trim();

  if (description) body.description = description;
  if (note) body.note = note;
  if (options.branchId) body.branch_id = options.branchId;
  if (options.reportCode) body.report_code = options.reportCode;

  return body;
}

/*
 * A report table normalised for the screen
 * (centre-logic) as print input.
 */
export function tableForPrint(table: ReportTable): PrintTableInput {
  return { columns: table.columns, rows: table.rows, totals: table.totals, note: table.note };
}

/*
 * Paper chosen on the letterhead + the asked
 * orientation, as a style added last in
 * <body>, so it wins over any @page the server
 * page sets.
 */
export function paperCss(paper: ReportPaper, orientation: PrintOrientation): string {
  const css = reportPaperCss(paper);

  return orientation === "landscape" ? css.replace(/size:([^;}]+)/, "size:$1 landscape") : css;
}

export function withPrintPaper(html: string, paper: ReportPaper, orientation: PrintOrientation): string {
  const style = `<style data-ow-print-paper>${paperCss(paper, orientation)}</style>`;

  return /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${style}</body>`) : `${html}${style}`;
}

/*
 * The answer is a real PDF only when the server
 * runs a PDF engine (R1 note): check the type,
 * never assume.
 */
export function isPdfResponse(contentType: string | null | undefined): boolean {
  return /application\/pdf/i.test(contentType ?? "");
}

/*
 * Which message a failed print shows.
 */
export function printErrorKind(status: number | null | undefined, code: string | null | undefined): "forbidden" | "server" | "failed" {
  if (status === 403 || code === "PERMISSION_DENIED") return "forbidden";
  if (code) return "server";

  return "failed";
}

/*
 * ---------- financial hub tabs (R2 §2–3) ----------
 *
 * Each tab's on-screen table as print input.
 * `label` is the screen's translator (keys of
 * restaurant/reports), so the printed headers
 * match what the user sees.
 */
type Row = Record<string, unknown>;

export interface HubPrintTable extends PrintTableInput {
  totalsLabel?: string;
}

const listIn = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);

function accountText(row: Row): string {
  return [row.code, row.name].filter((part) => !isEmpty(part)).map(String).join(" ");
}

const money = (key: string, label: string): TableColumn => ({ key, label, type: "money" });

export function hubPrintTable(tab: HubTab, data: Row, label: (key: string) => string, language: string): HubPrintTable {
  const total = label("centre.table.total");
  const account: TableColumn = { key: "account", label: label("financial.account"), type: "text" };

  if (tab === "levels") {
    const cols = ["opening_debit", "opening_credit", "period_debit", "period_credit", "closing_debit", "closing_credit"];

    return {
      columns: [account, ...cols.map((col) => money(col, label(`financial.cols.${col}`)))],
      rows: listIn(data.rows).map((row) => ({ ...row, account: accountText(row) })),
      totals: (data.totals ?? null) as Row | null,
      totalsLabel: total,
      note: data.is_balanced === false ? label("financial.notBalanced") : null,
    };
  }

  if (tab === "yoy") {
    const net = (data.net_result ?? null) as Row | null;

    return {
      columns: [
        account,
        { key: "basis", label: label("financial.basis"), type: "text" },
        money("current", label("financial.cols.current")),
        money("prior", label("financial.cols.prior")),
        money("change", label("financial.cols.change")),
        { key: "change_pct", label: label("financial.cols.change_pct"), type: "percent" },
      ],
      rows: listIn(data.rows).map((row) => ({ ...row, account: accountText(row), basis: label(`financial.bases.${row.basis === "closing" ? "closing" : "period"}`) })),
      totals: net ? { current: net.current, prior: net.prior, change: net.change, change_pct: net.change_pct } : null,
      totalsLabel: label("centre.print.netResult"),
    };
  }

  if (tab === "postClosing") {
    const warnings = listIn(data.warnings).map((warning) => (typeof warning === "string" ? warning : String((warning as { code?: unknown }).code ?? "")));
    const notes = ["YEAR_NOT_CLOSED", "NO_CLOSE_RECORD"].filter((code) => warnings.includes(code)).map((code) => label(`financial.warnings.${code}`));

    return {
      columns: [account, money("debit", label("financial.cols.debit")), money("credit", label("financial.cols.credit"))],
      rows: listIn(data.rows).map((row) => ({ ...row, account: accountText(row) })),
      totals: { debit: data.total_debit, credit: data.total_credit },
      totalsLabel: total,
      note: notes.join(" — ") || null,
    };
  }

  if (tab === "salesTax") {
    const keys = ["document_type", "document_number", "document_date", "party_name", "treatment", "tax_rate", "taxable_base", "tax_amount", "net_amount"];
    const types: Record<string, string> = { document_date: "date", tax_rate: "percent", taxable_base: "money", tax_amount: "money", net_amount: "money" };

    return {
      columns: keys.map((key) => ({ key, label: label(`financial.tax.${key}`), type: types[key] ?? "text" })),
      rows: listIn(data.rows),
      totals: null,
    };
  }

  const computed = (data.computed ?? {}) as Row;
  const arabic = language.toLowerCase().startsWith("ar");

  return {
    columns: [
      { key: "box", label: label("centre.print.box"), type: "text" },
      money("amount", label("centre.print.amount")),
    ],
    rows: listIn(computed.boxes).map((box) => ({
      box: String((arabic ? (box.label_ar ?? box.label) : (box.label ?? box.label_ar)) ?? box.code ?? ""),
      amount: box.amount ?? box.value ?? null,
    })),
    totals: { amount: computed.net_payable },
    totalsLabel: label("financial.netPayable"),
    note: typeof data.notice === "string" && data.notice.trim() ? data.notice : label("financial.notOfficial"),
  };
}
