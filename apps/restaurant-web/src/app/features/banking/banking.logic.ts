import type {
  BankAccount,
  CashDeposit,
  ChequeBook,
  ChequeHistoryRow,
  DepositSource,
  GatewayAccount,
  ImportStatus,
  IssuedCheque,
  IssuedChequeStatus,
  ItemType,
  LineMatchStatus,
  MatchMethod,
  MatchStatus,
  ReconciliationReport,
  ReportItem,
  ReportItemType,
  ReportStatus,
  StatementLine,
  UnmatchedItem,
} from "./banking-types";

/*
 * ==========================================
 * BANKING — PURE LOGIC (W1 BNK + CHQ)
 * ==========================================
 *
 * Checks return i18n keys of the
 * restaurant/banking namespace ("errors.*");
 * bodies send only what the contract takes.
 */
export type Tone = "neutral" | "primary" | "success" | "warning" | "danger" | "info";
export type Problems<K extends string> = Partial<Record<K, string>>;

// ---------- reading replies ----------
export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  if (!data || typeof data !== "object") return [];

  const box = data as Record<string, unknown>;
  const inner = ["items", "data", "rows", "results"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

export function pageOf<T>(data: unknown, page = 1, limit = 50): { items: T[]; total: number; page: number; limit: number } {
  const items = listOf<T>(data);
  const box = (data && typeof data === "object" && !Array.isArray(data) ? data : {}) as Record<string, unknown>;
  const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);

  return { items, total: num(box.total, items.length), page: num(box.page, page), limit: num(box.limit, limit) };
}

export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, limit)));
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

// ---------- money (whole ten-thousandths, like the server) ----------
const MONEY = /^-?\d+([.,]\d{1,4})?$/;

export function units(value: string | number | null | undefined): bigint | null {
  if (value === null || value === undefined) return null;

  const raw = String(value).trim().replace(",", ".");

  if (!MONEY.test(raw)) return null;

  const negative = raw.startsWith("-");
  const [whole, fraction = ""] = raw.replace("-", "").split(".");
  const out = BigInt(whole) * 10_000n + BigInt(fraction.padEnd(4, "0"));

  return negative ? -out : out;
}

export function fromUnits(value: bigint): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;

  return `${negative ? "-" : ""}${abs / 10_000n}.${String(abs % 10_000n).padStart(4, "0")}`;
}

export function sumOf(values: readonly (string | null | undefined)[]): string {
  return fromUnits(values.reduce<bigint>((total, value) => total + (units(value) ?? 0n), 0n));
}

export function isZero(value: string | null | undefined): boolean {
  return (units(value) ?? 0n) === 0n;
}

/*
 * A positive amount (4 decimals at most).
 */
export function amountProblem(value: string): string | null {
  const parsed = units(value);

  if (!value.trim()) return "errors.amountRequired";

  return parsed === null || parsed <= 0n ? "errors.amount" : null;
}

export const normalAmount = (value: string) => fromUnits(units(value) ?? 0n);

export function reasonProblem(reason: string, min = 3, max = 500): string | null {
  const length = reason.trim().length;

  if (length < min) return "errors.reasonShort";

  return length > max ? "errors.reasonLong" : null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isDay = (value: string | null | undefined): value is string => Boolean(value && DAY.test(value));

// ---------- §2 bank accounts ----------
export interface BankAccountValues {
  bank_name: string;
  account_name: string;
  account_number: string;
  iban: string;
  swift_bic: string;
  currency_code: string;
  gl_account_id: string;
  fee_account_id: string;
  interest_account_id: string;
  cheques_payable_account_id: string;
}

export function bankAccountValues(account?: BankAccount | null, currency = ""): BankAccountValues {
  return {
    bank_name: account?.bank_name ?? "",
    account_name: account?.account_name ?? "",
    account_number: account?.account_number ?? "",
    iban: account?.iban ?? "",
    swift_bic: account?.swift_bic ?? "",
    currency_code: account?.currency_code ?? currency,
    gl_account_id: account?.gl_account_id ?? "",
    fee_account_id: account?.fee_account_id ?? "",
    interest_account_id: account?.interest_account_id ?? "",
    cheques_payable_account_id: account?.cheques_payable_account_id ?? "",
  };
}

export const compactIban = (value: string) => value.replace(/\s+/g, "").toUpperCase();

/*
 * ISO 13616: 2 letters, 2 check digits, then
 * up to 30 letters/digits; mod 97 must be 1.
 */
export function ibanValid(value: string): boolean {
  const iban = compactIban(value);

  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;

  const moved = iban.slice(4) + iban.slice(0, 4);
  const digits = moved.replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
  let rest = 0;

  for (const digit of digits) rest = (rest * 10 + Number(digit)) % 97;

  return rest === 1;
}

export const swiftValid = (value: string) => /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(value.trim().toUpperCase());

export type BankAccountField = "bank_name" | "account_name" | "account_number" | "iban" | "swift_bic" | "currency_code" | "gl_account_id";

export function bankAccountProblems(values: BankAccountValues, isNew: boolean): Problems<BankAccountField> {
  const out: Problems<BankAccountField> = {};

  if (!values.bank_name.trim()) out.bank_name = "errors.bankName";
  else if (values.bank_name.trim().length > 150) out.bank_name = "errors.tooLong";
  if (values.account_name.trim().length > 150) out.account_name = "errors.tooLong";
  if (!values.account_number.trim()) out.account_number = "errors.accountNumber";
  else if (values.account_number.trim().length > 50) out.account_number = "errors.tooLong";
  if (values.iban.trim() && !ibanValid(values.iban)) out.iban = "errors.iban";
  if (values.swift_bic.trim() && !swiftValid(values.swift_bic)) out.swift_bic = "errors.swift";

  if (isNew) {
    if (!/^[A-Za-z]{3}$/.test(values.currency_code.trim())) out.currency_code = "errors.currency";
    if (!values.gl_account_id) out.gl_account_id = "errors.glAccount";
  }

  return out;
}

const OPTIONAL_ACCOUNT_FIELDS = ["account_name", "iban", "swift_bic", "fee_account_id", "interest_account_id", "cheques_payable_account_id"] as const;

function cleanField(key: keyof BankAccountValues, value: string): string {
  if (key === "iban") return compactIban(value);
  if (key === "swift_bic" || key === "currency_code") return value.trim().toUpperCase();

  return value.trim();
}

/*
 * New: everything filled. Edit: only what
 * changed (never the ledger account or the
 * currency, §2); an emptied optional → null.
 */
export function bankAccountBody(values: BankAccountValues, before?: BankAccount | null): Record<string, unknown> {
  const body: Record<string, unknown> = {};

  if (!before) {
    for (const key of ["bank_name", "account_number", "currency_code", "gl_account_id"] as const) body[key] = cleanField(key, values[key]);
    for (const key of OPTIONAL_ACCOUNT_FIELDS) if (values[key].trim()) body[key] = cleanField(key, values[key]);

    return body;
  }

  const old = bankAccountValues(before);

  for (const key of ["bank_name", "account_number", ...OPTIONAL_ACCOUNT_FIELDS] as const) {
    const next = cleanField(key, values[key]);

    if (next !== cleanField(key, old[key])) body[key] = next || ((OPTIONAL_ACCOUNT_FIELDS as readonly string[]).includes(key) ? null : next);
  }

  return body;
}

/*
 * "Arab Bank · ****1234" — enough to tell
 * accounts apart without the full number.
 */
export function bankAccountLabel(account: Pick<BankAccount, "bank_name" | "account_name" | "account_number"> | null | undefined): string {
  if (!account) return "—";

  const tail = account.account_number ? `••${account.account_number.slice(-4)}` : "";
  const name = account.account_name?.trim() || account.bank_name;

  return [name, account.account_name?.trim() && account.bank_name !== name ? account.bank_name : null, tail].filter(Boolean).join(" · ");
}

/*
 * 409 BNK_PENDING_ITEMS: how many items wait
 * (the retry sends this number back).
 */
export function pendingItemsOf(data: Record<string, unknown>): number | null {
  const value = data.pending_items ?? data.count;

  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.length;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);

  return null;
}

/*
 * GET …/reconciliation-status: the shape isn't
 * spelled out, so only known fields are shown,
 * each as a day, an amount or a count.
 */
export const STATUS_FIELDS = {
  reconciled_through: "day",
  last_statement_date: "day",
  last_statement_end: "day",
  last_import_at: "day",
  statement_balance: "money",
  statement_closing_balance: "money",
  book_balance: "money",
  difference: "money",
  unmatched_lines: "count",
  unmatched_count: "count",
  suggested_matches: "count",
  unclassified_items: "count",
  pending_items: "count",
  pending_deposits: "count",
} as const;

export type StatusField = keyof typeof STATUS_FIELDS;

export function statusFacts(data: Record<string, unknown> | null | undefined): { key: StatusField; kind: "day" | "money" | "count"; value: string }[] {
  if (!data) return [];

  return (Object.keys(STATUS_FIELDS) as StatusField[]).flatMap((key) => {
    const value = data[key];

    if (value === null || value === undefined || value === "" || typeof value === "object") return [];

    return [{ key, kind: STATUS_FIELDS[key], value: String(value) }];
  });
}

// ---------- §2 payment gateways ----------
export interface GatewayValues {
  name: string;
  bank_account_id: string;
  payment_method_code: string;
  statement_keyword: string;
  settlement_days: string;
  is_active: boolean;
}

export const GATEWAY_METHODS = ["card", "wallet", "bank_transfer"] as const;

export function gatewayValues(row?: GatewayAccount | null): GatewayValues {
  return {
    name: row?.name ?? "",
    bank_account_id: row?.bank_account_id ?? "",
    payment_method_code: row?.payment_method_code ?? "",
    statement_keyword: row?.statement_keyword ?? "",
    settlement_days: row?.settlement_days === null || row?.settlement_days === undefined ? "" : String(row.settlement_days),
    is_active: row?.is_active ?? true,
  };
}

export type GatewayField = "name" | "bank_account_id" | "statement_keyword" | "settlement_days";

export function gatewayProblems(values: GatewayValues): Problems<GatewayField> {
  const out: Problems<GatewayField> = {};
  const days = values.settlement_days.trim();

  if (!values.name.trim()) out.name = "errors.name";
  else if (values.name.trim().length > 100) out.name = "errors.tooLong";
  if (!values.bank_account_id) out.bank_account_id = "errors.bankAccount";
  if (values.statement_keyword.trim().length > 100) out.statement_keyword = "errors.tooLong";
  if (days && (!/^\d+$/.test(days) || Number(days) > 30)) out.settlement_days = "errors.settlementDays";

  return out;
}

/*
 * The channel's code (a-z0-9_) is made from its
 * name and never shown; a name with no Latin
 * letters gets "gateway_" + a random tail.
 */
export function gatewayCode(name: string, tail: string): string {
  const slug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);

  return slug.length >= 2 ? `${slug}_${tail}` : `gateway_${tail}`;
}

export function gatewayBody(values: GatewayValues, before: GatewayAccount | null, tail: string): Record<string, unknown> {
  const days = values.settlement_days.trim();
  const full: Record<string, unknown> = {
    name: values.name.trim(),
    bank_account_id: values.bank_account_id,
    payment_method_code: values.payment_method_code || null,
    statement_keyword: values.statement_keyword.trim() || null,
    settlement_days: days ? Number(days) : null,
  };

  if (!before) {
    const body: Record<string, unknown> = { gateway_code: gatewayCode(values.name, tail), name: full.name, bank_account_id: full.bank_account_id };

    if (full.payment_method_code) body.payment_method_code = full.payment_method_code;
    if (full.statement_keyword) body.statement_keyword = full.statement_keyword;
    if (full.settlement_days !== null) body.settlement_days = full.settlement_days;

    return body;
  }

  const old = gatewayValues(before);
  const was: Record<string, unknown> = {
    name: old.name.trim(),
    bank_account_id: old.bank_account_id,
    payment_method_code: old.payment_method_code || null,
    statement_keyword: old.statement_keyword.trim() || null,
    settlement_days: old.settlement_days ? Number(old.settlement_days) : null,
  };
  const body: Record<string, unknown> = {};

  for (const key of Object.keys(full)) if (full[key] !== was[key]) body[key] = full[key];
  if (values.is_active !== old.is_active) body.is_active = values.is_active;

  return body;
}

// ---------- §3 cash deposits ----------
export interface SessionRow {
  key: string;
  cash_session_id: string;
  amount: string;
}

export interface DepositValues {
  bank_account_id: string;
  deposit_date: string;
  receipt_no: string;
  source_type: DepositSource;
  sessions: SessionRow[];
  source_account_id: string;
  amount: string;
}

export type DepositField = "bank_account_id" | "deposit_date" | "receipt_no" | "sessions" | "source_account_id" | "amount";

export function depositProblems(values: DepositValues): Problems<DepositField> {
  const out: Problems<DepositField> = {};

  if (!values.bank_account_id) out.bank_account_id = "errors.bankAccount";
  if (!isDay(values.deposit_date)) out.deposit_date = "errors.date";
  if (!values.receipt_no.trim()) out.receipt_no = "errors.receipt";
  else if (values.receipt_no.trim().length > 50) out.receipt_no = "errors.tooLong";

  if (values.source_type === "cash_session") {
    const ids = values.sessions.map((row) => row.cash_session_id);

    if (!values.sessions.length) out.sessions = "errors.sessions";
    else if (values.sessions.some((row) => !row.cash_session_id)) out.sessions = "errors.sessionPick";
    else if (new Set(ids).size !== ids.length) out.sessions = "errors.sessionTwice";
    else if (values.sessions.some((row) => amountProblem(row.amount))) out.sessions = "errors.sessionAmount";
  } else {
    if (!values.source_account_id) out.source_account_id = "errors.sourceAccount";
    const problem = amountProblem(values.amount);

    if (problem) out.amount = problem;
  }

  return out;
}

export function depositTotal(values: DepositValues): string {
  return values.source_type === "cash_session" ? sumOf(values.sessions.map((row) => row.amount)) : normalAmount(values.amount || "0");
}

export function depositBody(values: DepositValues): Record<string, unknown> {
  const base = { bank_account_id: values.bank_account_id, deposit_date: values.deposit_date, receipt_no: values.receipt_no.trim(), source_type: values.source_type };

  return values.source_type === "cash_session"
    ? { ...base, sessions: values.sessions.map((row) => ({ cash_session_id: row.cash_session_id, amount: normalAmount(row.amount) })) }
    : { ...base, source_account_id: values.source_account_id, amount: normalAmount(values.amount) };
}

export function depositAmount(deposit: Pick<CashDeposit, "amount" | "total_amount" | "sources">): string {
  if (deposit.amount ?? deposit.total_amount) return String(deposit.amount ?? deposit.total_amount);

  return sumOf((deposit.sources ?? []).map((row) => row.amount));
}

/*
 * What a deposit shows: a posted one with a
 * void request waits for a second person.
 */
export type DepositState = "draft" | "posted" | "void_requested" | "voided";

export function depositState(deposit: Pick<CashDeposit, "status" | "void_requested_by">): DepositState {
  if (deposit.status === "posted" && deposit.void_requested_by) return "void_requested";

  return deposit.status === "draft" || deposit.status === "voided" ? deposit.status : "posted";
}

export const DEPOSIT_TONE: Record<DepositState, Tone> = { draft: "neutral", posted: "success", void_requested: "warning", voided: "danger" };

export type DepositAction = "approve" | "void" | "void-approve" | "void-reject";

export function depositActions(
  deposit: Pick<CashDeposit, "status" | "void_requested_by">,
  me: string | null | undefined,
  can: { approve: boolean; void: boolean; voidApprove: boolean },
): DepositAction[] {
  const state = depositState(deposit);
  const out: DepositAction[] = [];

  if (state === "draft") {
    if (can.approve) out.push("approve");
    if (can.void) out.push("void");
  } else if (state === "posted") {
    if (can.void) out.push("void");
  } else if (state === "void_requested") {
    const mine = Boolean(me) && deposit.void_requested_by === me;

    if (can.voidApprove && !mine) out.push("void-approve");
    if (can.voidApprove || (can.void && mine)) out.push("void-reject");
  }

  return out;
}

/*
 * Drawers that can be banked: closed and
 * counted (§3), not still open.
 */
export const depositableSession = (status: string) => status !== "open";

// ---------- §4 statement import ----------
export const STATEMENT_MAX_BYTES = 5 * 1024 * 1024;
export const STATEMENT_FORMATS = ["auto", "csv", "mt940"] as const;

export function statementFileProblem(file: Pick<File, "name" | "size"> | null): string | null {
  if (!file) return "errors.file";
  if (file.size > STATEMENT_MAX_BYTES) return "errors.fileSize";

  return /\.(csv|txt|mt940|sta|940)$/i.test(file.name) ? null : "errors.fileType";
}

export const IMPORT_TONE: Record<ImportStatus, Tone> = { completed: "success", completed_with_warnings: "warning", voided: "danger" };
export const LINE_TONE: Record<LineMatchStatus, Tone> = { unmatched: "warning", matched: "success", partially_matched: "info" };
export const LINE_STATUSES = ["unmatched", "partially_matched", "matched"] as const;

/*
 * Warnings come as text or { line, message }.
 */
export function warningsOf(data: unknown): string[] {
  if (!Array.isArray(data)) return [];

  return data.flatMap((row) => {
    if (typeof row === "string") return row.trim() ? [row] : [];
    if (!row || typeof row !== "object") return [];

    const box = row as Record<string, unknown>;
    const message = text(box.message) ?? text(box.warning) ?? text(box.code);
    const line = typeof box.line === "number" || typeof box.line === "string" ? box.line : box.line_no;

    if (!message) return [];

    return [line !== undefined && line !== null ? `#${String(line)} — ${message}` : message];
  });
}

export const lineDay = (line: Pick<StatementLine, "line_date" | "transaction_date" | "value_date">) => line.line_date ?? line.transaction_date ?? line.value_date ?? null;

export interface AutoMatchValues {
  threshold: string;
  window_days: string;
}

export function autoMatchProblems(values: AutoMatchValues): Problems<"threshold" | "window_days"> {
  const out: Problems<"threshold" | "window_days"> = {};
  const threshold = values.threshold.trim();
  const days = values.window_days.trim();

  if (threshold && (!/^\d+$/.test(threshold) || Number(threshold) < 50 || Number(threshold) > 100)) out.threshold = "errors.threshold";
  if (days && (!/^\d+$/.test(days) || Number(days) > 60)) out.window_days = "errors.windowDays";

  return out;
}

export function autoMatchBody(values: AutoMatchValues): Record<string, number> {
  const body: Record<string, number> = {};

  if (values.threshold.trim()) body.threshold = Number(values.threshold);
  if (values.window_days.trim()) body.window_days = Number(values.window_days);

  return body;
}

// ---------- §5 matches ----------
export const MATCH_STATUSES: readonly MatchStatus[] = ["suggested", "confirmed", "cancelled"];
export const MATCH_TONE: Record<MatchStatus, Tone> = { suggested: "info", confirmed: "success", cancelled: "neutral" };
export const MATCH_METHODS: readonly MatchMethod[] = ["auto_exact", "auto_fuzzy", "manual", "adjustment"];

/*
 * A 0–100 score, or null.
 */
export function scoreOf(value: unknown): number | null {
  const num = typeof value === "string" ? Number(value) : value;

  return typeof num === "number" && Number.isFinite(num) ? Math.round(num) : null;
}

export interface MatchView {
  lineDate: string | null;
  lineDescription: string | null;
  lineReference: string | null;
  lineAmount: string | null;
  entryId: string | null;
  entryNumber: string | null;
  entryDate: string | null;
  entryDescription: string | null;
}

/*
 * "Statement line and entry data" (§5) may be
 * nested (statement_line / journal_entry) or
 * flat (line_amount, entry_number …).
 */
export function matchView(row: Record<string, unknown>): MatchView {
  const box = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});
  const line = box(row.statement_line);
  const entry = { ...box(row.journal_line), ...box(row.journal_entry) };
  const amount = (value: unknown) => (typeof value === "string" || typeof value === "number" ? String(value) : null);

  return {
    lineDate: text(line.line_date) ?? text(line.transaction_date) ?? text(row.line_date) ?? text(row.transaction_date),
    lineDescription: text(line.description) ?? text(row.line_description) ?? text(row.description),
    lineReference: text(line.reference) ?? text(row.line_reference) ?? text(row.reference),
    lineAmount: amount(line.amount) ?? amount(row.line_amount) ?? amount(row.amount),
    entryId: text(row.journal_entry_id) ?? text(entry.journal_entry_id) ?? text(entry.id),
    entryNumber: text(entry.entry_number) ?? text(row.entry_number),
    entryDate: text(entry.entry_date) ?? text(row.entry_date),
    entryDescription: text(entry.description) ?? text(row.entry_description),
  };
}

export type MatchAction = "confirm" | "unmatch";

export function matchActions(status: MatchStatus, can: { create: boolean; approve: boolean }): MatchAction[] {
  const out: MatchAction[] = [];

  if (status === "suggested" && can.approve) out.push("confirm");
  if (status !== "cancelled" && can.create) out.push("unmatch");

  return out;
}

// ---------- §6 unmatched items ----------
export const ITEM_TYPES: readonly ItemType[] = ["bank_fee", "interest", "unidentified_deposit", "timing_difference", "error"];
export const POSTABLE_TYPES: readonly ItemType[] = ["bank_fee", "interest"];
export const RESOLUTIONS = ["open", "pending_approval", "resolved"] as const;

export const isPostable = (type: ItemType | null | undefined) => Boolean(type && POSTABLE_TYPES.includes(type));

/*
 * A fee is money out (negative), interest is
 * money in (positive) — BNK_ITEM_SIGN_MISMATCH.
 */
export function itemSignProblem(type: ItemType, amount: string): string | null {
  const value = units(amount) ?? 0n;

  if (type === "bank_fee" && value >= 0n) return "errors.feeSign";
  if (type === "interest" && value <= 0n) return "errors.interestSign";
  if (type === "unidentified_deposit" && value <= 0n) return "errors.depositSign";

  return null;
}

export interface ItemValues {
  item_type: ItemType | "";
  counter_account_id: string;
  notes: string;
}

export function itemProblems(values: ItemValues, amount: string): Problems<"item_type" | "notes"> {
  const out: Problems<"item_type" | "notes"> = {};

  if (!values.item_type) out.item_type = "errors.itemType";
  else {
    const sign = itemSignProblem(values.item_type, amount);

    if (sign) out.item_type = sign;
  }
  if (values.notes.trim().length > 500) out.notes = "errors.tooLong";

  return out;
}

/*
 * New (with the line): only what's filled.
 * Edit (lineId null): everything, emptied → null.
 * A counter account only for fees and interest.
 */
export function itemBody(values: ItemValues, lineId: string | null): Record<string, unknown> {
  const counter = isPostable(values.item_type || null) ? values.counter_account_id || null : null;
  const notes = values.notes.trim() || null;

  if (!lineId) return { item_type: values.item_type, counter_account_id: counter, notes };

  const body: Record<string, unknown> = { statement_line_id: lineId, item_type: values.item_type };

  if (counter) body.counter_account_id = counter;
  if (notes) body.notes = notes;

  return body;
}

export type ItemStage = "unclassified" | "classified" | "awaiting_approval" | "resolved";

export function itemStage(row: Pick<UnmatchedItem, "item_id" | "resolution_status" | "posting_requested_at" | "journal_entry_id">): ItemStage {
  if (!row.item_id) return "unclassified";
  if (row.resolution_status === "resolved" || row.journal_entry_id) return "resolved";
  if (row.resolution_status === "pending_approval" || row.posting_requested_at) return "awaiting_approval";

  return "classified";
}

export const STAGE_TONE: Record<ItemStage, Tone> = { unclassified: "warning", classified: "info", awaiting_approval: "primary", resolved: "success" };

export type ItemAction = "classify" | "edit" | "post" | "approve";

export function itemActions(row: Pick<UnmatchedItem, "item_id" | "item_type" | "resolution_status" | "posting_requested_at" | "journal_entry_id">, can: { update: boolean; approve: boolean }): ItemAction[] {
  const stage = itemStage(row);
  const out: ItemAction[] = [];

  if (stage === "unclassified" && can.update) out.push("classify");
  if (stage === "classified" && can.update) out.push("edit");
  if (stage === "classified" && can.update && isPostable(row.item_type)) out.push("post");
  if (stage === "awaiting_approval" && can.approve) out.push("approve");

  return out;
}

/*
 * Older lines first catch the eye: 30+ days
 * is red, 7+ amber.
 */
export function ageTone(days: number | null | undefined): Tone {
  if (typeof days !== "number") return "neutral";
  if (days >= 30) return "danger";

  return days >= 7 ? "warning" : "neutral";
}

// ---------- §7 reconciliation reports ----------
export const REPORT_TONE: Record<ReportStatus, Tone> = { draft: "neutral", approved: "success", reopened: "warning" };
export const REPORT_ITEM_TYPES: readonly ReportItemType[] = ["deposit_in_transit", "outstanding_payment", "unrecorded_bank_item"];

export function reportProblems(values: { bank_account_id: string; period_start: string; period_end: string }): Problems<"bank_account_id" | "period"> {
  const out: Problems<"bank_account_id" | "period"> = {};

  if (!values.bank_account_id) out.bank_account_id = "errors.bankAccount";
  if (!isDay(values.period_start) || !isDay(values.period_end)) out.period = "errors.period";
  else if (values.period_end < values.period_start) out.period = "errors.periodOrder";

  return out;
}

export function reportItems(report: Pick<ReconciliationReport, "items"> | null | undefined): { items: ReportItem[]; warnings: string[] } {
  const box = report?.items ?? null;
  const items = listOf<Record<string, unknown>>(box && typeof box === "object" && "items" in box ? box.items : box).flatMap((row): ReportItem[] => {
    const type = text(row.type) ?? text(row.item_type);

    if (!type || !(REPORT_ITEM_TYPES as readonly string[]).includes(type)) return [];

    return [{ type: type as ReportItemType, date: text(row.date) ?? text(row.entry_date) ?? text(row.line_date), description: text(row.description), reference: text(row.reference), amount: String(row.amount ?? "0") }];
  });

  return { items, warnings: warningsOf(box && typeof box === "object" && !Array.isArray(box) ? box.warnings : undefined) };
}

export function reportGroups(items: readonly ReportItem[]): { type: ReportItemType; rows: ReportItem[]; total: string }[] {
  return REPORT_ITEM_TYPES.map((type) => {
    const rows = items.filter((row) => row.type === type);

    return { type, rows, total: sumOf(rows.map((row) => row.amount)) };
  }).filter((group) => group.rows.length > 0);
}

export type ReportAction = "approve" | "reopen";

/*
 * Approve: a draft with no difference whose
 * period has ended (§7). Reopen: an approved
 * one (the server keeps "latest first").
 */
export function reportActions(report: Pick<ReconciliationReport, "status" | "variance_amount" | "period_end">, today: string, can: { approve: boolean; reopen: boolean }): { action: ReportAction; blocked: string | null }[] {
  const out: { action: ReportAction; blocked: string | null }[] = [];

  if (report.status !== "approved" && can.approve) {
    const blocked = !isZero(report.variance_amount) ? "reports.blockedVariance" : report.period_end >= today ? "reports.blockedPeriod" : null;

    out.push({ action: "approve", blocked });
  }
  if (report.status === "approved" && can.reopen) out.push({ action: "reopen", blocked: null });

  return out;
}

// ---------- §8 cheque books ----------
export const BOOK_TONE: Record<string, Tone> = { active: "success", exhausted: "neutral", cancelled: "danger" };
export const BOOK_STATUSES = ["active", "exhausted", "cancelled"] as const;

export interface BookValues {
  bank_account_id: string;
  name: string;
  series_start_no: string;
  series_end_no: string;
  notes: string;
}

export function bookProblems(values: BookValues): Problems<"bank_account_id" | "name" | "series" | "notes"> {
  const out: Problems<"bank_account_id" | "name" | "series" | "notes"> = {};
  const start = values.series_start_no.trim();
  const end = values.series_end_no.trim();

  if (!values.bank_account_id) out.bank_account_id = "errors.bankAccount";
  if (values.name.trim().length > 100) out.name = "errors.tooLong";
  if (!/^\d{1,12}$/.test(start) || !/^\d{1,12}$/.test(end) || Number(start) < 1) out.series = "errors.series";
  else if (Number(end) < Number(start)) out.series = "errors.seriesOrder";
  if (values.notes.trim().length > 500) out.notes = "errors.tooLong";

  return out;
}

export function bookBody(values: BookValues): Record<string, unknown> {
  const body: Record<string, unknown> = { bank_account_id: values.bank_account_id, series_start_no: Number(values.series_start_no), series_end_no: Number(values.series_end_no) };

  if (values.name.trim()) body.name = values.name.trim();
  if (values.notes.trim()) body.notes = values.notes.trim();

  return body;
}

/*
 * Leaves left: current_no is the next number
 * to hand out.
 */
export function bookRemaining(book: Pick<ChequeBook, "series_end_no" | "current_no" | "status">): number {
  if (book.status === "exhausted") return 0;

  const end = Number(book.series_end_no);
  const current = Number(book.current_no);

  return Number.isFinite(end) && Number.isFinite(current) ? Math.max(0, end - current + 1) : 0;
}

export function bookSize(book: Pick<ChequeBook, "series_start_no" | "series_end_no">): number {
  const size = Number(book.series_end_no) - Number(book.series_start_no) + 1;

  return Number.isFinite(size) ? Math.max(0, size) : 0;
}

// ---------- §9 issued cheques ----------
export const ISSUED_STATUSES: readonly IssuedChequeStatus[] = ["pending", "deposited", "cleared", "bounced", "replaced", "cancelled"];
export const ISSUED_TONE: Record<IssuedChequeStatus, Tone> = { pending: "warning", deposited: "info", cleared: "success", bounced: "danger", replaced: "neutral", cancelled: "danger" };

/*
 * The label key for any status the server
 * sends — never the raw code.
 */
export const issuedStatusKey = (status: string | null | undefined) => (ISSUED_STATUSES as readonly string[]).includes(status ?? "") ? (status as string) : "other";

export const issuedTone = (status: string | null | undefined): Tone => ISSUED_TONE[status as IssuedChequeStatus] ?? "neutral";

export const isPostDated = (issue: string, due: string) => isDay(issue) && isDay(due) && due > issue;

export interface IssueValues {
  cheque_book_id: string;
  payment_voucher_id: string;
  invoice_id: string;
  amount: string;
  issue_date: string;
  due_date: string;
}

export type IssueField = "cheque_book_id" | "payment_voucher_id" | "amount" | "issue_date" | "due_date";

export function issueProblems(values: IssueValues, paymentAmount: string | null): Problems<IssueField> {
  const out: Problems<IssueField> = {};
  const amount = amountProblem(values.amount);

  if (!values.cheque_book_id) out.cheque_book_id = "errors.chequeBook";
  if (!values.payment_voucher_id) out.payment_voucher_id = "errors.payment";
  if (amount) out.amount = amount;
  else if (paymentAmount !== null && (units(values.amount) ?? 0n) > (units(paymentAmount) ?? 0n)) out.amount = "errors.exceedsPayment";
  if (!isDay(values.issue_date)) out.issue_date = "errors.date";
  if (!isDay(values.due_date)) out.due_date = "errors.date";
  else if (isDay(values.issue_date) && values.due_date < values.issue_date) out.due_date = "errors.dueBeforeIssue";

  return out;
}

export function issueBody(values: IssueValues): Record<string, unknown> {
  const body: Record<string, unknown> = {
    cheque_book_id: values.cheque_book_id,
    payment_voucher_id: values.payment_voucher_id,
    amount: normalAmount(values.amount),
    issue_date: values.issue_date,
    due_date: values.due_date,
  };

  if (values.invoice_id) body.invoice_id = values.invoice_id;

  return body;
}

/*
 * Only a post-dated cheque's due day can move,
 * and it must stay after the issue day
 * (CHQ_POST_DATED_CHANGE).
 */
export function dueChangeProblem(cheque: Pick<IssuedCheque, "issue_date" | "due_date" | "is_post_dated">, due: string): string | null {
  if (!isDay(due)) return "errors.date";
  if (due === cheque.due_date) return "errors.sameDue";

  return isPostDated(cheque.issue_date, due) === Boolean(cheque.is_post_dated ?? isPostDated(cheque.issue_date, cheque.due_date)) ? null : "errors.postDatedChange";
}

export type IssuedAction = "due-date" | "clear" | "cancel" | "stop-payment" | "bounce";

export function issuedActions(cheque: Pick<IssuedCheque, "status" | "issue_date" | "due_date" | "is_post_dated">, can: { create: boolean; clear: boolean; cancel: boolean; stop: boolean; bounce?: boolean }): IssuedAction[] {
  // Z2 §2 / FR-CHQ-007: a cheque the bank returned.
  if (cheque.status === "deposited") return [...(can.clear ? ["clear" as const] : []), ...(can.bounce ? ["bounce" as const] : [])];

  if (cheque.status !== "pending") return [];

  const postDated = cheque.is_post_dated ?? isPostDated(cheque.issue_date, cheque.due_date);
  const out: IssuedAction[] = [];

  if (postDated && can.create) out.push("due-date");
  if (can.clear) out.push("clear");
  if (can.bounce) out.push("bounce");
  if (can.cancel) out.push("cancel");
  if (can.stop) out.push("stop-payment");

  return out;
}

// ---------- Z2 §2 bounce ----------
export const BOUNCE_REASONS = ["insufficient_funds", "signature_mismatch", "account_closed", "stopped_by_drawer", "other"] as const;

export type BounceReason = (typeof BOUNCE_REASONS)[number];

export interface BounceValues {
  reason_code: BounceReason | "";
  note: string;
  reopen_invoices: boolean;
}

/*
 * "other" needs a note (FR-CHQ-007 step 3).
 */
export function bounceProblem(values: BounceValues): "reason" | "note" | null {
  if (!values.reason_code) return "reason";
  if (values.reason_code === "other" && values.note.trim().length < 3) return "note";

  return null;
}

export function bounceBody(values: BounceValues): Record<string, unknown> {
  return {
    reason_code: values.reason_code,
    ...(values.note.trim() ? { note: values.note.trim() } : {}),
    reopen_invoices: values.reopen_invoices,
  };
}

/*
 * Z2 §3: never claim an e-mail went out unless
 * it was queued.
 */
export type AlertEmailState = "none" | "queued" | "not_configured" | "no_recipients" | "failed";

export function alertEmailState(alert: { channels?: string | null; email_status?: string | null }): AlertEmailState {
  const status = alert.email_status ?? null;

  if (status === "queued" || status === "not_configured" || status === "no_recipients" || status === "failed") return status;

  return "none";
}

export const needsPaymentVoid = (cheque: Pick<IssuedCheque, "status" | "next_step"> | null | undefined) => Boolean(cheque && cheque.status === "cancelled" && cheque.next_step === "void_supplier_payment");

export interface HistoryView {
  key: string;
  label: string | null;
  from: string | null;
  to: string | null;
  note: string | null;
  actor: string | null;
  at: string | null;
}

export function historyOf(rows: readonly ChequeHistoryRow[] | null | undefined): HistoryView[] {
  return (rows ?? []).map((row, index) => ({
    key: `${row.created_at ?? ""}-${index}`,
    label: text(row.action) ?? text(row.event),
    from: text(row.from_status),
    to: text(row.to_status),
    note: text(row.note) ?? text(row.reason),
    actor: text(row.actor_user_id) ?? text(row.created_by),
    at: text(row.created_at),
  }));
}

/*
 * Posted cheque payments to suppliers (§9: a
 * payment by cheque, not voided).
 */
export function chequePayments<T extends { status: string; payment_method: string | null }>(rows: readonly T[]): T[] {
  return rows.filter((row) => row.status === "posted" && (row.payment_method ?? "").toLowerCase() === "cheque");
}

/*
 * A downloadable CSV name for a report.
 */
export function reportFileName(account: string, start: string, end: string): string {
  const safe = account.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "bank";

  return `reconciliation-${safe}-${start}-${end}.csv`;
}
