import {
  z,
} from "zod";

import {
  isCalendarDay,
} from "../../lib/calendar-day";

import {
  fromUnits,
  sumUnits,
  toUnits,
} from "../../lib/money";

import {
  amountInRange,
  entryTotalInRange,
} from "../../lib/amount-range";

import type {
  Account,
  AccountDto,
  AccountingSettings,
  AccountingSettingsDto,
  AccountNames,
  Book,
  BookMode,
  BookViewDto,
  CashFlowClass,
  ClosingMode,
  CreateAccountRequestDto,
  EntryLine,
  EntryStatus,
  EntryType,
  JournalEntry,
  JournalEntryDto,
  Ledger,
  LedgerDto,
  LineFx,
  Mappings,
  MappingsDto,
  Period,
  PeriodDto,
  PeriodState,
  PeriodYear,
  NormalBalance,
  PeriodYearDto,
  RootType,
  SaveEntryRequestDto,
  Statement,
  UpdateAccountRequestDto,
} from "./accounting.types";

import {
  BOOK_MODES,
  MAPPING_KEYS,
  mappingKeyType,
  ROOT_TYPES,
  type MappingKey,
} from "./accounting.types";

/*
 * ==========================================
 * MAPPERS
 * ==========================================
 */
/*
 * §1: names[lang] ?? name.
 */
export function localName(name: string, names: AccountNames | null | undefined, lang: string | undefined): string {
  const short = lang?.split("-")[0];
  const local = short ? names?.[short] : undefined;

  return local && local.trim() ? local : name;
}

export function mapAccount(dto: AccountDto, lang?: string): Account {
  return {
    id: dto.id,
    bookId: dto.book_branch_id ?? null,
    code: dto.code,
    name: localName(dto.name, dto.names, lang),
    baseName: dto.name,
    names: dto.names ?? {},
    type: dto.account_type,
    normalBalance: dto.normal_balance,
    parentId: dto.parent_account_id ?? null,
    level: dto.level,
    isPostable: Boolean(dto.is_postable),
    isSystem: Boolean(dto.is_system),
    systemKey: dto.system_key ?? null,
    statement: dto.statement ?? null,
    counterpartBranchId: dto.counterpart_branch_id ?? null,
    isOther: Boolean(dto.is_other),
    fromMother: Boolean(dto.from_mother),
    motherAccountCode: dto.mother_account_code ?? null,
    cashFlowClass: dto.cash_flow_class ?? null,
    isActive: dto.is_active !== false,
    balance: dto.balance ?? null,
  };
}

/*
 * ?tree=true nests `children`; we keep one
 * flat list in code order (the TreeList
 * draws the tree from parentId).
 */
export function flattenAccounts(dtos: readonly AccountDto[], lang?: string): Account[] {
  const out: Account[] = [];

  const walk = (list: readonly AccountDto[]) => {
    for (const dto of [...list].sort((a, b) => a.code.localeCompare(b.code))) {
      out.push(mapAccount(dto, lang));
      walk(dto.children ?? []);
    }
  };

  walk(dtos);

  return out;
}

export function mapBook(dto: BookViewDto): Book {
  return {
    branchId: dto.branch_id,
    branchName: dto.branch_name,
    isMother: Boolean(dto.is_mother),
    initialized: Boolean(dto.initialized),
    mode: dto.mode ?? null,
    linkedToMother: Boolean(dto.linked_to_mother),
    cashAccountMode: dto.cash_account_mode ?? null,
    defaultMode: dto.default_mode ?? "semi",
    accountsCount: dto.accounts_count ?? 0,
    unmappedKeys: dto.unmapped_keys ?? [],
    readyToPost: Boolean(dto.ready_to_post),
  };
}

/*
 * The mother first, then branches by name.
 */
export function sortBooks(books: readonly Book[]): Book[] {
  return [...books].sort((a, b) => Number(b.isMother) - Number(a.isMother) || a.branchName.localeCompare(b.branchName));
}

/*
 * The book a screen opens on: the one in
 * the address if the user sees it and it's
 * open, else the mother, else the first
 * open one.
 */
export function pickBook(books: readonly Book[], wanted: string | null): Book | null {
  const open = books.filter((book) => book.initialized);

  return (
    open.find((book) => book.branchId === wanted) ??
    open.find((book) => book.isMother) ??
    open[0] ??
    null
  );
}

/*
 * What can be done to a book that isn't
 * open (§3): the mother first; a branch may
 * copy the mother only when hers is "semi"
 * or "scratch".
 */
export function bookSetupOptions(book: Pick<Book, "isMother" | "initialized">, mother: Pick<Book, "initialized" | "mode"> | null) {
  const motherOpen = Boolean(mother?.initialized);

  return {
    canOpen: !book.initialized && (book.isMother || motherOpen),
    needsMotherFirst: !book.isMother && !motherOpen,
    canCopy: !book.isMother && motherOpen && (mother?.mode === "semi" || mother?.mode === "scratch"),

    /*
     * A branch may leave the mode empty
     * (takes the mother's).
     */
    modeRequired: book.isMother,
  };
}

/*
 * "From scratch" numbers (§3): 7 types, 1–6
 * digits each, not starting with 0, all
 * different. Returns the types in error.
 */
export const DEFAULT_ROOT_CODES: Record<RootType, string> = {
  1: "1",
  2: "2",
  3: "3",
  4: "4",
  5: "5",
  6: "6",
  9: "9",
};

export function rootCodeProblems(codes: Record<RootType, string>): Partial<Record<RootType, "format" | "duplicate">> {
  const problems: Partial<Record<RootType, "format" | "duplicate">> = {};

  for (const type of ROOT_TYPES) {
    const value = codes[type]?.trim() ?? "";

    if (!/^[1-9]\d{0,5}$/.test(value)) {
      problems[type] = "format";
    } else if (ROOT_TYPES.some((other) => other !== type && codes[other]?.trim() === value)) {
      problems[type] = "duplicate";
    }
  }

  return problems;
}

export const initializeBookSchema = z
  .object({
    copy: z.boolean(),
    mode: z.enum(["", ...BOOK_MODES]),
    rootCodes: z.object(Object.fromEntries(ROOT_TYPES.map((type) => [type, z.string()])) as Record<RootType, z.ZodString>),
  })
  .superRefine((values, context) => {
    if (values.copy) {
      return;
    }

    if (!values.mode) {
      context.addIssue({ code: "custom", path: ["mode"], message: "books.errors.modeRequired" });
    }

    if (values.mode === "scratch") {
      for (const [type, problem] of Object.entries(rootCodeProblems(values.rootCodes))) {
        context.addIssue({ code: "custom", path: ["rootCodes", type], message: `books.errors.root.${problem}` });
      }
    }
  });

export type InitializeBookValues = z.infer<typeof initializeBookSchema>;

/*
 * The mother picks; a branch starts on the
 * mother's mode (it takes it anyway when
 * nothing is sent).
 */
export function initializeBookValues(book: Pick<Book, "isMother" | "defaultMode">): InitializeBookValues {
  return {
    copy: false,
    mode: book.isMother ? "" : book.defaultMode,
    rootCodes: { ...DEFAULT_ROOT_CODES },
  };
}

export function toInitializeBody(
  book: Pick<Book, "isMother">,
  choice: { mode: BookMode | ""; copy: boolean; rootCodes: Record<RootType, string> },
) {
  if (choice.copy && !book.isMother) {
    return { copy_from_mother: true };
  }

  return {
    ...(choice.mode ? { mode: choice.mode } : {}),
    ...(choice.mode === "scratch"
      ? { root_codes: Object.fromEntries(ROOT_TYPES.map((type) => [type, choice.rootCodes[type].trim()])) as Record<RootType, string> }
      : {}),
  };
}

/*
 * Accounts a key can take (§5): level 4,
 * active, of the key's type; "other" always
 * fits; accounts payable may also be a
 * parent liability (suppliers sit under it).
 */
export function mappingChoices(key: string, accounts: readonly Account[]): Account[] {
  const type = (MAPPING_KEYS as readonly string[]).includes(key) ? mappingKeyType(key as MappingKey) : null;

  return accounts.filter((account) => {
    if (!account.isActive) {
      return false;
    }

    const typeFits = account.type === "other" || !type || account.type === type;

    if (key === "accounts_payable") {
      return typeFits && account.level >= 3;
    }

    return typeFits && account.isPostable;
  });
}

export function mapMappings(dto: MappingsDto): Mappings {
  return {
    bookId: dto.book_branch_id,
    mode: dto.mode,
    editable: Boolean(dto.editable),
    unmappedKeys: dto.unmapped_keys ?? [],
    items: (dto.items ?? []).map((item) => ({
      key: item.mapping_key,
      label: item.label,
      account: item.account
        ? { accountId: item.account.account_id, code: item.account.account_code, name: item.account.account_name }
        : null,
    })),
  };
}

export function mapAccountingSettings(dto: AccountingSettingsDto): AccountingSettings {
  return {
    isConfigured: Boolean(dto.is_configured),
    startMonth: dto.fiscal_year_start_month ?? null,
    graceMonths: dto.posting_grace_months ?? 2,
    allowSelfApproval: Boolean(dto.allow_self_approval),
    payrollPostingMode: dto.payroll_posting_mode ?? "branch",
    protectCurrentAccounts: Boolean(dto.protect_current_accounts),
    currentFiscalYear: dto.current_fiscal_year ?? null,
    updatedAt: dto.updated_at ?? null,
  };
}

/*
 * §6.1: locked wins over the status.
 */
export function periodState(dto: Pick<PeriodDto, "status" | "is_locked">): PeriodState {
  if (dto.is_locked) return "locked";

  return dto.status === "closed" ? "closed" : "open";
}

export function mapPeriod(dto: PeriodDto): Period {
  return {
    id: dto.id,
    fiscalYear: dto.fiscal_year,
    number: dto.period_number,
    startDate: dto.start_date,
    endDate: dto.end_date,
    state: periodState(dto),
    closedAt: dto.closed_at ?? null,
    reopenedAt: dto.reopened_at ?? null,
    reopenReason: dto.reopen_reason ?? null,
    editableUntil: dto.editable_until,
  };
}

export function mapPeriodYear(dto: PeriodYearDto): PeriodYear {
  return {
    fiscalYear: dto.fiscal_year,
    startDate: dto.start_date,
    endDate: dto.end_date,
    periods: (dto.periods ?? []).map(mapPeriod).sort((a, b) => a.number - b.number),
  };
}

/*
 * ACC-FX §3: a line in another currency →
 * what it was, in what, at what rate.
 */
export function mapLineFx(
  dto: { currency_code?: string | null; original_debit?: string | null; original_credit?: string | null; fx_rate?: string | null },
  isStale: boolean,
): LineFx | null {
  if (!dto.currency_code || !dto.fx_rate) {
    return null;
  }

  return {
    currency: dto.currency_code,
    originalDebit: dto.original_debit ?? "0",
    originalCredit: dto.original_credit ?? "0",
    rate: dto.fx_rate,
    isStale,
  };
}

function mapLine(dto: NonNullable<JournalEntryDto["lines"]>[number]): EntryLine {
  return {
    id: dto.id,
    lineNo: dto.line_no,
    accountId: dto.account_id,
    accountCode: dto.account_code,
    accountName: dto.account_name,
    branchId: dto.branch_id ?? null,
    branchName: dto.branch_name ?? null,
    debit: dto.debit,
    credit: dto.credit,
    description: dto.description ?? null,
    fx: mapLineFx(dto, false),
  };
}

/*
 * Contract 2026-11 §F.2: confirming a cash
 * drawer count with a variance posts an entry
 * on its own (source_module = pos): cash
 * against cash short / over, two lines. POS
 * sales come from the same module with more
 * lines (revenue, tax, collection), so only a
 * two-line POS entry reads as a variance.
 */
export function isCashVarianceEntry(sourceModule: string | null | undefined, lineCount: number): boolean {
  return (sourceModule ?? "").trim().toLowerCase() === "pos" && lineCount === 2;
}

export function mapEntry(dto: JournalEntryDto): JournalEntry {
  return {
    id: dto.id,
    bookId: dto.book_branch_id ?? null,
    bookName: dto.book_branch_name ?? null,
    groupEntries: (dto.group_entries ?? []).map((item) => ({ id: item.id, number: item.entry_number, bookName: item.book_branch_name ?? null })),
    isOpening: Boolean(dto.is_opening) || dto.entry_type === "opening",
    number: dto.entry_number,
    date: dto.entry_date,
    type: dto.entry_type,
    status: dto.status,
    description: dto.description ?? null,
    sourceModule: dto.source_module ?? null,
    totalDebit: dto.total_debit,
    totalCredit: dto.total_credit,
    reversesId: dto.reverses_entry_id ?? null,
    reversesNumber: dto.reverses_entry_number ?? null,
    reversedById: dto.reversed_by_entry_id ?? null,
    reversedByNumber: dto.reversed_by_entry_number ?? null,
    createdAt: dto.created_at,
    createdBy: dto.created_by ?? null,
    submittedAt: dto.submitted_at ?? null,
    approvedAt: dto.approved_at ?? null,
    rejectedAt: dto.rejected_at ?? null,
    rejectionReason: dto.rejection_reason ?? null,
    postedAt: dto.posted_at ?? null,
    reversedAt: dto.reversed_at ?? null,
    reversalReason: dto.reversal_reason ?? null,
    hasFx: Boolean(dto.has_fx),
    fxIsStale: Boolean(dto.fx_is_stale),
    lines: (dto.lines ?? []).map(mapLine).sort((a, b) => a.lineNo - b.lineNo),
  };
}

export function mapLedger(dto: LedgerDto): Ledger {
  return {
    account: mapAccount(dto.account),
    includesSubAccounts: Boolean(dto.includes_sub_accounts),
    openingBalance: dto.opening_balance,
    periodDebit: dto.period_debit,
    periodCredit: dto.period_credit,
    closingBalance: dto.closing_balance,
    total: dto.total,
    items: dto.items.map((row) => ({
      entryId: row.entry_id,
      entryNumber: row.entry_number,
      entryDate: row.entry_date,
      entryType: row.entry_type,
      entryStatus: row.entry_status,
      entryDescription: row.entry_description ?? null,
      lineId: row.line_id,
      lineDescription: row.line_description ?? null,
      accountCode: row.account_code,
      accountName: row.account_name,
      branchName: row.branch_name ?? null,
      debit: row.debit,
      credit: row.credit,
      runningBalance: row.running_balance,
      fx: mapLineFx(row, Boolean(row.fx_is_stale)),
      documentNumber: row.document_number ?? row.source?.number ?? null,
      sourcePath: row.source?.available && row.source.can_open ? row.source.path : null,
      counter: row.counter
        ? { kind: row.counter.kind, count: row.counter.count, account: row.counter.account ? { code: row.counter.account.code, name: row.counter.account.name } : null }
        : null,
    })),
  };
}

/*
 * "1101 · Cash" — how accounts are named in
 * pickers and lines (§9).
 */
export function accountLabel(account: Pick<Account, "code" | "name">): string {
  return `${account.code} · ${account.name}`;
}

/*
 * The accounts that match a search, plus
 * every parent above them (so the tree still
 * reads). Empty search = everything.
 */
export function matchAccounts(
  accounts: readonly Account[],
  search: string,
  showInactive: boolean,
): Account[] {
  const visible = accounts.filter((account) => showInactive || account.isActive);
  const query = search.trim().toLowerCase();

  if (!query) {
    return visible;
  }

  const byId = new Map(visible.map((account) => [account.id, account]));
  const keep = new Set<string>();

  for (const account of visible) {
    if (
      account.code.includes(query) ||
      account.name.toLowerCase().includes(query) ||
      Object.values(account.names ?? {}).some((name) => name?.toLowerCase().includes(query))
    ) {
      let current: Account | undefined = account;

      while (current && !keep.has(current.id)) {
        keep.add(current.id);
        current = current.parentId ? byId.get(current.parentId) : undefined;
      }
    }
  }

  return visible.filter((account) => keep.has(account.id));
}

/*
 * ==========================================
 * WHAT CAN BE DONE WITH AN ENTRY (§7.1)
 * ==========================================
 *
 *                   edit delete submit approve reject reverse
 *   draft            ✓    ✓      ✓
 *   pending                             ✓       ✓
 *   posted (manual / inventory)                         ✓
 *   posted reversal, reversed: nothing
 *
 * Separation of duties: whoever made the
 * entry can't approve it unless self-
 * approval is on — the button stays,
 * disabled, with a note.
 */
export interface EntryPermissions {
  canCreate: boolean;
  canApprove: boolean;
  canVoid: boolean;
  isMine: boolean;
  allowSelfApproval: boolean;
}

export interface EntryActions {
  edit: boolean;
  remove: boolean;
  submit: boolean;
  approve: boolean;
  approveBlocked: boolean;
  reject: boolean;
  reverse: boolean;
}

export function entryActions(
  entry: Pick<JournalEntry, "status" | "type">,
  who: EntryPermissions,
): EntryActions {
  const draft = entry.status === "draft";
  const pending = entry.status === "pending_approval";
  /*
   * Only manual entries reverse here: an
   * automatic one (inventory, payroll) is
   * corrected at its source, which reverses
   * the entry itself (v1.2 §3,
   * SOURCE_ENTRY_CANNOT_BE_REVERSED).
   */
  const reversible = entry.status === "posted" && (entry.type === "manual" || entry.type === "opening");
  const selfBlocked = who.isMine && !who.allowSelfApproval;

  return {
    edit: draft && who.canCreate,
    remove: draft && who.canCreate,
    submit: draft && who.canCreate,
    approve: pending && who.canApprove,
    approveBlocked: pending && who.canApprove && selfBlocked,
    reject: pending && who.canApprove,
    reverse: reversible && who.canVoid,
  };
}

/*
 * ==========================================
 * ENTRY FORM (§7.4) — messages are keys in
 * restaurant/accounting
 * ==========================================
 *
 * Each line: an account and ONE amount
 * (debit or credit) above zero, 4 decimals
 * at most. At least 2 lines, at most 200.
 */
export const LINES_MIN = 2;

export const LINES_MAX = 200;

const AMOUNT = /^\d+([.,]\d{1,4})?$/;

const lineSchema = z.object({
  key: z.string(),
  accountId: z.string(),
  debit: z.string().trim(),
  credit: z.string().trim(),
  branchId: z.string(),
  description: z.string().trim().max(500, "entries.form.errors.tooLong"),
});

export const entryFormSchema = z
  .object({
    date: z.string().min(1, "entries.form.errors.dateRequired"),
    description: z.string().trim().max(500, "entries.form.errors.tooLong"),
    isOpening: z.boolean(),
    lines: z.array(lineSchema),
  })
  .superRefine((values, context) => {
    if (values.date && !isCalendarDay(values.date)) {
      context.addIssue({ code: "custom", path: ["date"], message: "entries.form.errors.dateInvalid" });
    }

    if (values.lines.length < LINES_MIN) {
      context.addIssue({ code: "custom", path: ["lines"], message: "entries.form.errors.minLines" });
    }

    if (values.lines.length > LINES_MAX) {
      context.addIssue({ code: "custom", path: ["lines"], message: "entries.form.errors.maxLines" });
    }

    values.lines.forEach((line, index) => {
      const problem = lineProblem(line);

      if (!line.accountId) {
        context.addIssue({
          code: "custom",
          path: ["lines", index, "accountId"],
          message: "entries.form.errors.accountRequired",
        });
      }

      if (problem) {
        context.addIssue({
          code: "custom",
          path: ["lines", index, problem.field],
          message: problem.message,
        });
      }
    });

    if (!entryTotalInRange(toUnits(entryBalance(values.lines).debit) ?? 0n) || !entryTotalInRange(toUnits(entryBalance(values.lines).credit) ?? 0n)) {
      context.addIssue({ code: "custom", path: ["lines"], message: "entries.form.errors.totalTooBig" });
    }

    if (values.lines.length >= LINES_MIN && entryBalance(values.lines).difference !== "0.0000") {
      context.addIssue({ code: "custom", path: ["lines"], message: "entries.form.errors.unbalanced" });
    }
  });

export type EntryFormValues = z.infer<typeof entryFormSchema>;

export type EntryFormLine = EntryFormValues["lines"][number];

let lineSeq = 0;

export function emptyLine(): EntryFormLine {
  lineSeq += 1;

  return { key: `line-${lineSeq}`, accountId: "", debit: "", credit: "", branchId: "", description: "" };
}

/*
 * One amount per line, a real number above
 * zero.
 */
export function lineProblem(
  line: Pick<EntryFormLine, "debit" | "credit">,
): { field: "debit" | "credit"; message: string } | null {
  const debit = line.debit.trim();
  const credit = line.credit.trim();

  for (const [field, value] of [
    ["debit", debit],
    ["credit", credit],
  ] as const) {
    if (value && !AMOUNT.test(value)) {
      return { field, message: "entries.form.errors.amountInvalid" };
    }
  }

  for (const [field, value] of [
    ["debit", debit],
    ["credit", credit],
  ] as const) {
    if (!amountInRange(value)) {
      return { field, message: "entries.form.errors.amountTooBig" };
    }
  }

  const debitUnits = debit ? toUnits(debit) ?? 0n : 0n;
  const creditUnits = credit ? toUnits(credit) ?? 0n : 0n;

  if (debitUnits > 0n && creditUnits > 0n) {
    return { field: "credit", message: "entries.form.errors.bothSides" };
  }

  if (debitUnits === 0n && creditUnits === 0n) {
    return { field: "debit", message: "entries.form.errors.amountRequired" };
  }

  return null;
}

/*
 * The live totals bar: Σ debit, Σ credit,
 * debit − credit (exact).
 */
export function entryBalance(lines: readonly Pick<EntryFormLine, "debit" | "credit">[]): {
  debit: string;
  credit: string;
  difference: string;
  balanced: boolean;
} {
  const debit = sumUnits(lines.map((line) => line.debit || "0"));
  const credit = sumUnits(lines.map((line) => line.credit || "0"));

  return {
    debit: fromUnits(debit),
    credit: fromUnits(credit),
    difference: fromUnits(debit - credit),
    balanced: debit === credit && debit > 0n,
  };
}

const amount = (value: string) => Number(value.replace(",", "."));

export function toSaveEntryRequest(values: EntryFormValues): SaveEntryRequestDto {
  const body: SaveEntryRequestDto = {
    entry_date: values.date,
    ...(values.isOpening ? { is_opening: true } : {}),
    lines: values.lines.map((line) => {
      const out: SaveEntryRequestDto["lines"][number] = { account_id: line.accountId };
      const debit = toUnits(line.debit || "0") ?? 0n;

      if (debit > 0n) {
        out.debit = amount(line.debit);
      } else {
        out.credit = amount(line.credit);
      }

      if (line.branchId) out.branch_id = line.branchId;
      if (line.description.trim()) out.description = line.description.trim();

      return out;
    }),
  };

  if (values.description.trim()) {
    body.description = values.description.trim();
  }

  return body;
}

/*
 * A saved draft back into the form.
 */
export function entryToForm(entry: JournalEntry): EntryFormValues {
  const zero = (value: string) => (toUnits(value) ?? 0n) === 0n;
  const plain = (value: string) => String(Number(value));

  return {
    date: entry.date,
    description: entry.description ?? "",
    isOpening: entry.isOpening,
    lines: entry.lines.map((line) => ({
      ...emptyLine(),
      accountId: line.accountId,
      debit: zero(line.debit) ? "" : plain(line.debit),
      credit: zero(line.credit) ? "" : plain(line.credit),
      branchId: line.branchId ?? "",
      description: line.description ?? "",
    })),
  };
}

/*
 * Codes whose answer names a line (§7.8,
 * line_index from 0).
 */
export const LINE_ERROR_CODES = new Set([
  "INVALID_JOURNAL_LINE",
  "ACCOUNT_NOT_FOUND",
  "ACCOUNT_NOT_POSTABLE",
  "BRANCH_NOT_FOUND",
]);

/*
 * ==========================================
 * STATUS LOOK
 * ==========================================
 */
export const ENTRY_STATUS_TONE = {
  draft: "inactive",
  pending_approval: "warning",
  posted: "success",
  reversed: "error",
} as const satisfies Record<EntryStatus, string>;

export const PERIOD_STATE_TONE = {
  open: "success",
  closed: "warning",
  locked: "locked",
} as const satisfies Record<PeriodState, string>;

export const ENTRY_TYPE_ORDER: readonly EntryType[] = ["manual", "opening", "reversal", "inventory", "purchase", "receipt", "payment", "payroll", "advance", "closing"];

/*
 * Made by another module: corrected at its
 * source, never reversed here (§7.1).
 */
export function isAutomaticEntry(type: EntryType): boolean {
  return !["manual", "opening", "reversal"].includes(type);
}

/*
 * A ledger balance in its account's normal
 * direction: negative = against its nature
 * (Reports §2) → shown in red.
 */
export function isAgainstNature(balance: string): boolean {
  return (toUnits(balance) ?? 0n) < 0n;
}

/*
 * ==========================================
 * CHART OF ACCOUNTS — WHAT CAN BE DONE (§4)
 * ==========================================
 *
 * auto: names locked; a linked copy's
 * accounts come from the mother (changed
 * there); types, categories and system
 * accounts never deleted or turned off.
 * Turning on/off needs its own permission
 * (CFO). The mother link: a level-4 account
 * of a branch's own chart (not the mother,
 * not a copy).
 */
export const NAME_LANGUAGES = ["ar", "en", "zh", "de", "es", "pt", "it", "fr", "tr"] as const;

export interface ChartPermissions {
  configure: boolean;
  deactivate: boolean;
}

export function accountCaps(
  account: Pick<Account, "level" | "isSystem" | "fromMother" | "isActive">,
  book: Pick<Book, "mode" | "isMother" | "linkedToMother"> | null,
  can: ChartPermissions,
) {
  const unlocked = Boolean(book) && book?.mode !== "auto" && !account.fromMother;

  return {
    add: can.configure && unlocked && account.level === 3 && account.isActive,
    rename: can.configure && unlocked,
    toggle: can.deactivate && !account.isSystem && !account.fromMother,
    cashFlow: can.configure && account.level === 4,
    motherLink: can.configure && account.level === 4 && Boolean(book) && !book?.isMother && !book?.linkedToMother,
    remove: can.configure && unlocked && account.level === 4 && !account.isSystem,
  };
}

export type AccountCaps = ReturnType<typeof accountCaps>;

export const accountFormSchema = z
  .object({
    name: z.string().trim().min(1, "accounts.form.errors.nameRequired").max(200, "accounts.form.errors.tooLong"),
    names: z.record(z.string(), z.string().trim().max(200, "accounts.form.errors.tooLong")),
    isActive: z.boolean(),
    cashFlowClass: z.string(),
    motherCode: z.string().trim(),
    needsNature: z.boolean(),
    normalBalance: z.string(),
    statement: z.string(),
  })
  .superRefine((values, context) => {
    if (values.needsNature && !values.normalBalance) {
      context.addIssue({ code: "custom", path: ["normalBalance"], message: "accounts.form.errors.natureRequired" });
    }

    if (values.needsNature && !values.statement) {
      context.addIssue({ code: "custom", path: ["statement"], message: "accounts.form.errors.statementRequired" });
    }
  });

export type AccountFormValues = z.infer<typeof accountFormSchema>;

/*
 * A new account under "Other" (type other)
 * says its side and statement.
 */
export function accountFormValues(account: Account | null, parent: Account | null): AccountFormValues {
  return {
    name: account?.baseName ?? "",
    names: Object.fromEntries(NAME_LANGUAGES.map((lang) => [lang, account?.names[lang] ?? ""])),
    isActive: account?.isActive ?? true,
    cashFlowClass: account?.cashFlowClass ?? "",
    motherCode: account?.motherAccountCode ?? "",
    needsNature: !account && parent?.type === "other",
    normalBalance: "",
    statement: "",
  };
}

const cleanNames = (names: Record<string, string>) =>
  Object.fromEntries(Object.entries(names).map(([lang, value]) => [lang, value.trim()]).filter(([, value]) => value)) as AccountNames;

export function toCreateAccountBody(values: AccountFormValues, parentId: string): CreateAccountRequestDto {
  const names = cleanNames(values.names);

  return {
    parent_account_id: parentId,
    name: values.name.trim(),
    ...(Object.keys(names).length ? { names } : {}),
    ...(values.needsNature ? { normal_balance: values.normalBalance as NormalBalance, statement: values.statement as Statement } : {}),
  };
}

/*
 * Only what changed and what the user may
 * change. A new name always goes with its
 * translations (a name alone wipes them).
 */
export function toUpdateAccountBody(values: AccountFormValues, account: Account, caps: AccountCaps): UpdateAccountRequestDto {
  const body: UpdateAccountRequestDto = {};
  const names = cleanNames(values.names);
  const sameNames = JSON.stringify(Object.entries(names).sort()) === JSON.stringify(Object.entries(cleanNames(account.names as Record<string, string>)).sort());
  if (caps.rename && (values.name.trim() !== account.baseName || !sameNames)) {
    body.name = values.name.trim();
    body.names = names;
  }

  if (caps.toggle && values.isActive !== account.isActive) {
    body.is_active = values.isActive;
  }

  if (caps.cashFlow && (values.cashFlowClass || null) !== account.cashFlowClass) {
    body.cash_flow_class = (values.cashFlowClass || null) as CashFlowClass | null;
  }

  if (caps.motherLink && (values.motherCode || null) !== account.motherAccountCode) {
    body.mother_account_code = values.motherCode || null;
  }

  return body;
}

/*
 * Mother accounts a branch account may roll
 * into in the consolidated view: level 4,
 * same type.
 */
export function motherLinkChoices(account: Pick<Account, "type">, motherAccounts: readonly Account[]): Account[] {
  return motherAccounts.filter((item) => item.level === 4 && item.type === account.type && item.isActive);
}

/*
 * ?closing=before_closing in the address;
 * anything else = after closing (§11).
 */
export function closingModeOf(value: string | undefined): ClosingMode {
  return value === "before_closing" ? "before_closing" : "after_closing";
}

/*
 * One account per code. Asking for accounts
 * without a book lists every book's copy of
 * the chart (the mother's and each branch's),
 * so the same code came twice (testing note
 * 2026-11-23, «Add service»). The screens ask
 * for one book; this is the safety net when
 * the book can't be known.
 */
export function dedupeAccountsByCode<T extends { code: string }>(accounts: readonly T[]): T[] {
  const seen = new Set<string>();

  return accounts.filter((account) => {
    if (seen.has(account.code)) return false;

    seen.add(account.code);

    return true;
  });
}
