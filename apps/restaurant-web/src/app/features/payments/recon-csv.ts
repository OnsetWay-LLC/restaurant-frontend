import type {
  ReconKind,
} from "./payments-types";

/*
 * ==========================================
 * PROVIDER STATEMENT CSV → IMPORT LINES (§5)
 * ==========================================
 *
 * The file never goes to the server: it is
 * read here and sent as `lines` (≤ 2000).
 * Header names are matched loosely (Stripe's
 * balance export and a hand-made sheet both
 * work).
 */
export const MAX_IMPORT_LINES = 2000;

export interface ImportLine {
  txn_id: string;
  ref?: string;
  kind: ReconKind;
  gross: string;
  fee?: string;
  net?: string;
  currency: string;
  occurred_at?: string;
}

export interface CsvProblem {
  /*
   * 1-based row in the file (header = 1);
   * 0 = the whole file.
   */
  row: number;
  key: string;
  column?: string;
}

export interface CsvResult {
  lines: ImportLine[];
  problems: CsvProblem[];
  rowCount: number;
}

type Column = "txn_id" | "ref" | "kind" | "gross" | "fee" | "net" | "currency" | "occurred_at";

const ALIASES: Record<Column, readonly string[]> = {
  txn_id: ["txn_id", "transaction_id", "transaction", "txn", "id", "balance_transaction_id"],
  ref: ["ref", "reference", "source", "source_id", "payment_intent", "payment_intent_id", "charge_id"],
  kind: ["kind", "type", "reporting_category", "category"],
  gross: ["gross", "amount", "gross_amount"],
  fee: ["fee", "fees", "fee_amount"],
  net: ["net", "net_amount"],
  currency: ["currency", "currency_code"],
  occurred_at: ["occurred_at", "created", "created_utc", "created_at", "date", "transaction_date", "available_on"],
};

const KINDS: Record<string, ReconKind> = {
  charge: "charge",
  payment: "charge",
  sale: "charge",
  refund: "refund",
  payment_refund: "refund",
  fee: "fee",
  stripe_fee: "fee",
  payout: "payout",
  transfer: "payout",
  dispute: "dispute",
  chargeback: "dispute",
  adjustment: "dispute",
  other: "other",
};

const normalizeHeader = (value: string): string =>
  value
    .trim()
    .toLowerCase()
    .replace(/[()]/g, "")
    .replace(/[\s\-./]+/g, "_")
    .replace(/^_+|_+$/g, "");

/*
 * RFC 4180-ish: quotes, "" inside quotes,
 * CRLF / LF, a BOM. The delimiter is the one
 * (",", ";", tab) the header uses most.
 */
export function splitCsv(source: string): string[][] {
  const textValue = source.replace(/^\uFEFF/, "");
  const firstLine = textValue.split(/\r?\n/, 1)[0] ?? "";
  const delimiter = [",", ";", "\t"].reduce((best, candidate) => (firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best), ",");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < textValue.length; index += 1) {
    const char = textValue[index];

    if (quoted) {
      if (char === "\"") {
        if (textValue[index + 1] === "\"") {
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
    } else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && textValue[index + 1] === "\n") index += 1;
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

  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

/*
 * "1,234.50" / "1234,50" / "(12.00)" →
 * "1234.50" / "1234.50" / "-12.00"; else null.
 */
export function parseCsvAmount(value: string): string | null {
  let raw = value.trim().replace(/[\s\u00A0]/g, "");

  if (!raw) return null;

  let negative = false;

  if (/^\(.*\)$/.test(raw)) {
    negative = true;
    raw = raw.slice(1, -1);
  }
  if (raw.startsWith("-")) {
    negative = !negative;
    raw = raw.slice(1);
  } else if (raw.startsWith("+")) {
    raw = raw.slice(1);
  }

  if (raw.includes(",") && raw.includes(".")) raw = raw.lastIndexOf(",") > raw.lastIndexOf(".") ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(/,/g, "");
  else if (raw.includes(",")) raw = /,\d{3}$/.test(raw) && raw.split(",").length > 2 ? raw.replace(/,/g, "") : raw.replace(",", ".");

  if (!/^\d+(\.\d{1,4})?$/.test(raw)) return null;

  return `${negative && Number(raw) !== 0 ? "-" : ""}${raw}`;
}

export function parseCsvKind(value: string): ReconKind {
  return KINDS[normalizeHeader(value)] ?? "other";
}

/*
 * A date / date-time → ISO; null when it
 * can't be read.
 */
export function parseCsvDate(value: string): string | null {
  const raw = value.trim();

  if (!raw) return null;

  if (/^\d{9,10}$/.test(raw)) return new Date(Number(raw) * 1000).toISOString();

  const normalized = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw) ? `${raw.replace(" ", "T")}Z` : raw;
  const time = Date.parse(/^\d{4}-\d{2}-\d{2}$/.test(normalized) ? `${normalized}T00:00:00Z` : normalized);

  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export function parseStatementCsv(source: string, { defaultCurrency = "" }: { defaultCurrency?: string } = {}): CsvResult {
  const rows = splitCsv(source);
  const problems: CsvProblem[] = [];

  if (rows.length < 2) return { lines: [], problems: [{ row: 0, key: "csv.empty" }], rowCount: 0 };

  const header = (rows[0] ?? []).map(normalizeHeader);
  const position = {} as Partial<Record<Column, number>>;

  for (const column of Object.keys(ALIASES) as Column[]) {
    const found = ALIASES[column].map((alias) => header.indexOf(alias)).find((index) => index >= 0);

    if (found !== undefined) position[column] = found;
  }

  const fallbackCurrency = defaultCurrency.trim().toUpperCase();

  if (position.txn_id === undefined) problems.push({ row: 0, key: "csv.missingColumn", column: "txn_id" });
  if (position.gross === undefined) problems.push({ row: 0, key: "csv.missingColumn", column: "gross" });
  if (position.currency === undefined && !/^[A-Z]{3}$/.test(fallbackCurrency)) problems.push({ row: 0, key: "csv.missingColumn", column: "currency" });

  const body = rows.slice(1);

  if (body.length > MAX_IMPORT_LINES) problems.push({ row: 0, key: "csv.tooMany" });
  if (problems.length) return { lines: [], problems, rowCount: body.length };

  const lines: ImportLine[] = [];
  const seen = new Set<string>();

  body.forEach((cells, index) => {
    const rowNumber = index + 2;
    const cell = (column: Column): string => (position[column] === undefined ? "" : (cells[position[column] ?? -1] ?? "").trim());
    const txn = cell("txn_id");
    const gross = parseCsvAmount(cell("gross"));
    const currency = (cell("currency") || fallbackCurrency).toUpperCase();
    const before = problems.length;

    if (!txn) problems.push({ row: rowNumber, key: "csv.missingTxn" });
    else if (txn.length > 120) problems.push({ row: rowNumber, key: "csv.txnTooLong" });
    else if (seen.has(txn)) problems.push({ row: rowNumber, key: "csv.duplicateTxn" });
    if (gross === null) problems.push({ row: rowNumber, key: "csv.badAmount", column: "gross" });
    if (!/^[A-Z]{3}$/.test(currency)) problems.push({ row: rowNumber, key: "csv.badCurrency" });

    const line: ImportLine = { txn_id: txn, kind: parseCsvKind(cell("kind")), gross: gross ?? "0", currency };
    const ref = cell("ref");

    if (ref) line.ref = ref.slice(0, 120);

    for (const column of ["fee", "net"] as const) {
      const raw = cell(column);

      if (!raw) continue;

      const amount = parseCsvAmount(raw);

      if (amount === null) problems.push({ row: rowNumber, key: "csv.badAmount", column });
      else line[column] = amount;
    }

    const date = cell("occurred_at");

    if (date) {
      const iso = parseCsvDate(date);

      if (iso) line.occurred_at = iso;
      else problems.push({ row: rowNumber, key: "csv.badDate" });
    }

    if (problems.length === before) {
      seen.add(txn);
      lines.push(line);
    }
  });

  return { lines, problems, rowCount: body.length };
}
