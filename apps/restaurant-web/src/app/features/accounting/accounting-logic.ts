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

import type {
  Account,
  AccountDto,
  AccountingSettings,
  AccountingSettingsDto,
  ChartStatus,
  ChartStatusDto,
  EntryLine,
  EntryStatus,
  EntryType,
  JournalEntry,
  JournalEntryDto,
  Ledger,
  LedgerDto,
  LineFx,
  Mapping,
  MappingDto,
  Period,
  PeriodDto,
  PeriodState,
  PeriodYear,
  PeriodYearDto,
  SaveEntryRequestDto,
} from "./accounting.types";

/*
 * ==========================================
 * MAPPERS
 * ==========================================
 */
export function mapAccount(dto: AccountDto): Account {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    type: dto.account_type,
    normalBalance: dto.normal_balance,
    parentId: dto.parent_account_id ?? null,
    level: dto.level,
    isPostable: Boolean(dto.is_postable),
    isSystem: Boolean(dto.is_system),
    isActive: dto.is_active !== false,
  };
}

/*
 * ?tree=true nests `children`; we keep one
 * flat list in code order (the TreeList
 * draws the tree from parentId).
 */
export function flattenAccounts(dtos: readonly AccountDto[]): Account[] {
  const out: Account[] = [];

  const walk = (list: readonly AccountDto[]) => {
    for (const dto of [...list].sort((a, b) => a.code.localeCompare(b.code))) {
      out.push(mapAccount(dto));
      walk(dto.children ?? []);
    }
  };

  walk(dtos);

  return out;
}

export function mapChartStatus(dto: ChartStatusDto): ChartStatus {
  return {
    initialized: Boolean(dto.initialized),
    accountsCount: dto.accounts_count ?? 0,
    unmappedKeys: dto.unmapped_keys ?? [],
  };
}

export function mapMapping(dto: MappingDto): Mapping {
  return {
    key: dto.mapping_key,
    label: dto.label,
    default: dto.default
      ? { accountId: dto.default.account_id, code: dto.default.account_code, name: dto.default.account_name }
      : null,
    branchOverrides: (dto.branch_overrides ?? []).map((row) => ({
      branchId: row.branch_id,
      accountId: row.account_id,
      code: row.account_code,
      name: row.account_name,
    })),
  };
}

export function mapAccountingSettings(dto: AccountingSettingsDto): AccountingSettings {
  return {
    isConfigured: Boolean(dto.is_configured),
    startMonth: dto.fiscal_year_start_month ?? null,
    graceMonths: dto.posting_grace_months ?? 2,
    allowSelfApproval: Boolean(dto.allow_self_approval),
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

export function mapEntry(dto: JournalEntryDto): JournalEntry {
  return {
    id: dto.id,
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
    if (account.code.includes(query) || account.name.toLowerCase().includes(query)) {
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
  const reversible = entry.status === "posted" && entry.type === "manual";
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

export const ENTRY_TYPE_ORDER: readonly EntryType[] = ["manual", "reversal", "inventory"];

/*
 * A ledger balance in its account's normal
 * direction: negative = against its nature
 * (Reports §2) → shown in red.
 */
export function isAgainstNature(balance: string): boolean {
  return (toUnits(balance) ?? 0n) < 0n;
}
