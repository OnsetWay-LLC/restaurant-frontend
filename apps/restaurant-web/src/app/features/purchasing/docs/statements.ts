import {
  isCalendarDay,
} from "../../../lib/calendar-day";

import {
  apiGet,
  apiSend,
  toNumber,
  usePurMutation,
  usePurQuery,
  type Page,
} from "../pur-api";

/*
 * ==========================================
 * SUPPLIER STATEMENTS & REPORTS (PUR v1.1 §13, §14)
 * ==========================================
 *
 * The backend doesn't read files: the screen reads
 * the CSV and sends the rows as JSON, matching
 * happens there.
 */
export const STATEMENT_STATUSES = ["imported", "matched", "closed"] as const;
export const LINE_KINDS = ["invoice", "payment", "credit"] as const;

export type LineKind = (typeof LINE_KINDS)[number];

export interface StatementLine {
  id: string;
  line_no: number;
  line_date: string | null;
  reference: string | null;
  description: string | null;
  kind: LineKind;
  amount: string;
  match_status: "matched" | "pending_review" | "unmatched";
  diff_reason: string | null;
  note: string | null;
}

export interface StatementListItem {
  id: string;
  supplier_id: string;
  statement_date: string;
  closing_balance: string;
  book_balance: string | null;
  status: (typeof STATEMENT_STATUSES)[number];
  supplier_name?: string | null;
  open_lines?: number;
}

export interface Statement extends StatementListItem {
  period_from: string | null;
  period_to: string | null;
  notes: string | null;
  difference: string | null;
  summary: { total_lines: number; matched: number; pending_review: number; unmatched: number };
  matched: StatementLine[];
  discrepancies: StatementLine[];
  missing_from_statement: { kind: string; id: string; reference: string | null; amount: string; date: string | null }[];
}

export interface ParsedRow {
  line_date?: string;
  reference?: string;
  description?: string;
  kind: LineKind;
  amount: number;
}

const HEADERS: Record<string, keyof ParsedRow> = {
  date: "line_date",
  line_date: "line_date",
  "التاريخ": "line_date",
  reference: "reference",
  ref: "reference",
  "المرجع": "reference",
  "الرقم": "reference",
  description: "description",
  "الوصف": "description",
  "البيان": "description",
  kind: "kind",
  type: "kind",
  "النوع": "kind",
  amount: "amount",
  "المبلغ": "amount",
};

const KINDS: Record<string, LineKind> = {
  invoice: "invoice",
  "فاتورة": "invoice",
  payment: "payment",
  "دفعة": "payment",
  credit: "credit",
  "إشعار": "credit",
  "إشعار دائن": "credit",
  "مرتجع": "credit",
};

function splitRow(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];

    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      cells.push(cell);
      cell = "";
    } else {
      cell += char;
    }
  }

  cells.push(cell);

  return cells.map((value) => value.trim());
}

/*
 * The file's rows; the header names the columns
 * (Arabic or English, comma, semicolon or tab). A
 * bad row is reported by its line in the file, and
 * nothing is sent until the file is right.
 */
export function parseStatementCsv(text: string): { rows: ParsedRow[]; badLines: number[]; missingColumns: boolean } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const first = lines.findIndex((line) => line.trim());

  if (first < 0) return { rows: [], badLines: [], missingColumns: true };

  const header = lines[first] ?? "";
  const delimiter = [";", "\t", ","].find((candidate) => header.includes(candidate)) ?? ",";
  const columns = splitRow(header, delimiter).map((name) => HEADERS[name.toLowerCase()]);

  if (!columns.includes("amount") || !columns.includes("kind")) return { rows: [], badLines: [], missingColumns: true };

  const rows: ParsedRow[] = [];
  const badLines: number[] = [];

  lines.forEach((line, index) => {
    if (index <= first || !line.trim()) return;

    const cells = splitRow(line, delimiter);
    const row: Partial<ParsedRow> = {};
    let bad = false;

    columns.forEach((column, at) => {
      const value = cells[at] ?? "";

      if (!column || !value) return;

      if (column === "kind") {
        const kind = KINDS[value.toLowerCase()];

        if (kind) row.kind = kind;
        else bad = true;
      } else if (column === "amount") {
        const amount = toNumber(value.replace(/[\s,](?=\d{3}\b)/g, ""));

        if (amount > 0 && /^\d+(\.\d{1,4})?$/.test(String(amount))) row.amount = amount;
        else bad = true;
      } else if (column === "line_date") {
        if (isCalendarDay(value)) row.line_date = value;
        else bad = true;
      } else if (column === "reference") {
        row.reference = value.slice(0, 100);
      } else if (column === "description") {
        row.description = value.slice(0, 300);
      }
    });

    if (bad || !row.kind || !row.amount) badLines.push(index + 1);
    else rows.push(row as ParsedRow);
  });

  return { rows, badLines, missingColumns: false };
}

export function statementBody(values: { supplier_id: string; statement_date: string; period_from: string; period_to: string; closing_balance: string; notes: string }, rows: readonly ParsedRow[]): Record<string, unknown> | null {
  const balance = values.closing_balance.trim().replace(",", ".");

  if (!values.supplier_id || !isCalendarDay(values.statement_date) || !/^-?\d+(\.\d{1,4})?$/.test(balance)) return null;
  if (!rows.length || rows.length > 1000) return null;
  if (values.period_from && values.period_to && values.period_to < values.period_from) return null;

  return {
    supplier_id: values.supplier_id,
    statement_date: values.statement_date,
    ...(values.period_from ? { period_from: values.period_from } : {}),
    ...(values.period_to ? { period_to: values.period_to } : {}),
    closing_balance: Number(balance),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    lines: rows,
  };
}

/*
 * The server explains a line in English only
 * ("Amount differs…", "not recorded in the
 * system"): put it in the reader's language.
 */
export function diffReasonKey(reason: string | null): string | null {
  if (!reason) return null;
  if (/amount/i.test(reason)) return "statements.reasons.amount";
  if (/not recorded/i.test(reason)) return "statements.reasons.notRecorded";

  return "statements.reasons.other";
}

const BASE = "/purchasing/statements";

export function useStatements(filters: { status?: string; page: number; limit: number }) {
  return usePurQuery(["statements", filters], () => apiGet<Page<StatementListItem>>(BASE, { ...filters }));
}

export function useStatement(id: string) {
  return usePurQuery(["statements", "one", id], () => apiGet<Statement>(`${BASE}/${id}`), Boolean(id));
}

export function useImportStatement() {
  return usePurMutation((body: Record<string, unknown>) => apiSend<Statement>("post", BASE, body));
}

export function useStatementAction() {
  return usePurMutation(({ id, action }: { id: string; action: "match" | "close" }) => apiSend<Statement>("post", `${BASE}/${id}/actions/${action}`));
}

export function useDecideLine() {
  return usePurMutation(({ id, lineId, body }: { id: string; lineId: string; body: { match_status: "matched" | "pending_review"; note?: string } }) => apiSend<Statement>("patch", `${BASE}/${id}/lines/${lineId}`, body));
}

// ---------- reports (§14) ----------
export type ColumnType = "text" | "amount" | "qty" | "pct" | "date" | "number" | "days" | "docType";

export interface ReportColumn {
  key: string;
  type: ColumnType;
}

export interface ReportDef {
  id: string;
  filters: readonly ("period" | "asOf")[];
  rowsKey: string;
  rowKey: string;
  columns: readonly ReportColumn[];
  paged?: boolean;
}

/*
 * price-variance exists on the server but is left
 * out: the team dropped price variance (decision 0.1).
 */
export const REPORTS: readonly ReportDef[] = [
  {
    id: "open-orders",
    filters: ["period", "asOf"],
    rowsKey: "items",
    rowKey: "order_id",
    paged: true,
    columns: [
      { key: "po_number", type: "text" },
      { key: "supplier_name", type: "text" },
      { key: "order_date", type: "date" },
      { key: "expected_date", type: "date" },
      { key: "ordered_value", type: "amount" },
      { key: "remaining_value", type: "amount" },
      { key: "received_not_invoiced_value", type: "amount" },
      { key: "days_late", type: "days" },
    ],
  },
  {
    id: "ap-aging",
    filters: ["asOf"],
    rowsKey: "suppliers",
    rowKey: "supplier_id",
    columns: [
      { key: "supplier_name", type: "text" },
      { key: "current", type: "amount" },
      { key: "d1_30", type: "amount" },
      { key: "d31_60", type: "amount" },
      { key: "d61_90", type: "amount" },
      { key: "d91_plus", type: "amount" },
      { key: "total", type: "amount" },
    ],
  },
  {
    id: "purchases-by-supplier",
    filters: ["period"],
    rowsKey: "items",
    rowKey: "supplier_id",
    columns: [
      { key: "supplier_name", type: "text" },
      { key: "invoice_count", type: "number" },
      { key: "invoiced_net", type: "amount" },
      { key: "invoiced_tax", type: "amount" },
      { key: "invoiced_total", type: "amount" },
      { key: "received_value", type: "amount" },
      { key: "returned_value", type: "amount" },
    ],
  },
  {
    id: "purchases-by-item",
    filters: ["period"],
    rowsKey: "items",
    rowKey: "item_id",
    paged: true,
    columns: [
      { key: "item_name", type: "text" },
      { key: "qty_received", type: "qty" },
      { key: "qty_returned", type: "qty" },
      { key: "value", type: "amount" },
      { key: "average_price", type: "amount" },
      { key: "last_price", type: "amount" },
      { key: "last_receipt_date", type: "date" },
    ],
  },
  {
    id: "receipts-not-invoiced",
    filters: ["asOf"],
    rowsKey: "items",
    rowKey: "receipt_line_id",
    paged: true,
    columns: [
      { key: "grn_number", type: "text" },
      { key: "supplier_name", type: "text" },
      { key: "item_name", type: "text" },
      { key: "receipt_date", type: "date" },
      { key: "age_days", type: "days" },
      { key: "qty_open", type: "qty" },
      { key: "value", type: "amount" },
    ],
  },
  {
    id: "supplier-performance",
    filters: ["period"],
    rowsKey: "items",
    rowKey: "supplier_id",
    columns: [
      { key: "supplier_name", type: "text" },
      { key: "orders", type: "number" },
      { key: "ordered_value", type: "amount" },
      { key: "on_time_pct", type: "pct" },
      { key: "fill_rate_pct", type: "pct" },
      { key: "rejected_pct", type: "pct" },
    ],
  },
  {
    id: "supplier-reconciliation",
    filters: [],
    rowsKey: "items",
    rowKey: "supplier_id",
    columns: [
      { key: "supplier_name", type: "text" },
      { key: "gl_balance", type: "amount" },
      { key: "open_invoices", type: "amount" },
      { key: "received_not_invoiced", type: "amount" },
      { key: "unallocated_payments", type: "amount" },
      { key: "unapplied_credits", type: "amount" },
      { key: "difference", type: "amount" },
    ],
  },
  {
    id: "input-tax-ledger",
    filters: ["period"],
    rowsKey: "items",
    rowKey: "document_id",
    paged: true,
    columns: [
      // P2: a manual debit note shows here too (negative amounts).
      { key: "document_type", type: "docType" },
      { key: "document_number", type: "text" },
      { key: "document_date", type: "date" },
      { key: "supplier_name", type: "text" },
      { key: "tax_rate", type: "pct" },
      { key: "net_amount", type: "amount" },
      { key: "tax_amount", type: "amount" },
    ],
  },
];

export function useReport(def: ReportDef, params: { from?: string; to?: string; as_of?: string; supplier_id?: string; page: number; limit: number }) {
  return usePurQuery(["reports", def.id, params], () => apiGet<Record<string, unknown>>(`/purchasing/reports/${def.id}`, def.paged ? { ...params } : { ...params, page: undefined, limit: undefined }));
}

export function reportRows(data: Record<string, unknown> | undefined, def: ReportDef): Record<string, unknown>[] {
  const rows = data?.[def.rowsKey];

  return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
}
