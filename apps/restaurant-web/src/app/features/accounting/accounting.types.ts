/*
 * ==========================================
 * ACCOUNTING (Accounting — full frontend
 * contract v4.0)
 * ==========================================
 *
 * One book per entity: the mother (head
 * office) + one per branch, each with its own
 * chart and entries (`book_branch_id`, the
 * mother by default). Amounts travel as
 * strings with 4 decimals ("500.0000") and
 * are summed exactly (lib/money.ts), never
 * as floats.
 */
export const ACCOUNT_TYPES = [
  "asset",
  "liability",
  "equity",
  "revenue",
  "expense",
  "other",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export type NormalBalance = "debit" | "credit";

export type Statement = "balance_sheet" | "income_statement";

export const CASH_FLOW_CLASSES = [
  "cash",
  "operating",
  "investing",
  "financing",
] as const;

export type CashFlowClass = (typeof CASH_FLOW_CLASSES)[number];

/*
 * names[lang] ?? name (§1).
 */
export type AccountNames = Partial<Record<string, string>>;

export interface AccountDto {
  id: string;
  book_branch_id?: string;
  code: string;
  name: string;
  names?: AccountNames | null;
  account_type: AccountType;
  normal_balance: NormalBalance;
  statement?: Statement | null;
  parent_account_id: string | null;
  level: number;
  is_postable: boolean;
  is_system: boolean;
  system_key?: string | null;
  type_code?: string | null;
  counterpart_branch_id?: string | null;
  is_other?: boolean;
  from_mother?: boolean;
  mother_account_code?: string | null;
  cash_flow_class?: CashFlowClass | null;
  is_active: boolean;
  balance?: string;
  created_at?: string;
  updated_at?: string | null;
  children?: AccountDto[];
}

export interface Account {
  id: string;
  bookId: string | null;
  code: string;

  /*
   * Already in the reader's language.
   */
  name: string;

  /*
   * The name as saved (names[lang] are its
   * translations).
   */
  baseName: string;
  names: AccountNames;
  type: AccountType;
  normalBalance: NormalBalance;
  parentId: string | null;
  level: number;

  /*
   * true = a leaf that takes entries; false
   * = a parent (the sum of what's under it).
   */
  isPostable: boolean;

  /*
   * Types and categories (levels 1–3) and
   * system accounts: never deleted or
   * turned off.
   */
  isSystem: boolean;
  systemKey: string | null;
  statement: Statement | null;

  /*
   * A mother's 1108 account: the branch it
   * stands for.
   */
  counterpartBranchId: string | null;
  isOther: boolean;

  /*
   * Comes from the mother (a linked copy):
   * changed in the mother's book only.
   */
  fromMother: boolean;
  motherAccountCode: string | null;
  cashFlowClass: CashFlowClass | null;
  isActive: boolean;
  balance: string | null;
}

export interface AccountListParams {
  bookId?: string;
  search?: string;
  type?: AccountType;
  isActive?: boolean;
  isPostable?: boolean;
}

/*
 * ---------- books (§3) ----------
 *
 * auto    full ready-made chart, locked
 * semi    full ready-made chart; add,
 *         rename, delete (not system ones)
 * scratch the types only, numbered by the
 *         owner; they build and map the rest
 * Picked once, never changed.
 */
export const BOOK_MODES = [
  "auto",
  "semi",
  "scratch",
] as const;

export type BookMode = (typeof BOOK_MODES)[number];

export type CashAccountMode = "per_branch" | "per_drawer";

/*
 * The 7 types a "from scratch" chart numbers
 * itself.
 */
export const ROOT_TYPES = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "9",
] as const;

export type RootType = (typeof ROOT_TYPES)[number];

export interface BookViewDto {
  branch_id: string;
  branch_name: string;
  is_mother: boolean;
  initialized: boolean;
  mode: BookMode | null;
  linked_to_mother: boolean;
  cash_account_mode: CashAccountMode | null;
  default_mode: BookMode;
  accounts_count: number;
  unmapped_keys: string[];
  ready_to_post: boolean;
}

export interface Book {
  branchId: string;
  branchName: string;
  isMother: boolean;
  initialized: boolean;
  mode: BookMode | null;
  linkedToMother: boolean;
  cashAccountMode: CashAccountMode | null;

  /*
   * What a branch takes when nothing is
   * picked (the mother's).
   */
  defaultMode: BookMode;
  accountsCount: number;
  unmappedKeys: string[];

  /*
   * Every system account mapped: automatic
   * entries go through.
   */
  readyToPost: boolean;
}

/*
 * ?tree=true without a book: every open book
 * the user sees, each with its tree (§4).
 */
export interface BookTreeDto {
  branch_id: string;
  branch_name: string;
  is_mother: boolean;
  mode: BookMode;
  linked_to_mother: boolean;
  accounts: AccountDto[];
}

export interface BookTree {
  bookId: string;
  bookName: string;
  isMother: boolean;
  mode: BookMode;
  linkedToMother: boolean;
  accounts: Account[];
}

export interface InitializeBookRequestDto {
  mode?: BookMode;
  root_codes?: Record<RootType, string>;
  copy_from_mother?: boolean;
}

export interface CreateAccountRequestDto {
  parent_account_id: string;
  name: string;
  names?: AccountNames;
  normal_balance?: NormalBalance;
  statement?: Statement;
}

export interface UpdateAccountRequestDto {
  name?: string;
  names?: AccountNames;
  is_active?: boolean;
  cash_flow_class?: CashFlowClass | null;
  mother_account_code?: string | null;
}

/*
 * ---------- system accounts (§5) ----------
 */
export const MAPPING_GROUPS = {
  cash: ["cash_drawer", "cash_main", "card_clearing", "wallet_clearing", "delivery_app_clearing"],
  assets: ["accounts_receivable", "employee_advances", "inventory_food", "inventory_beverage", "inventory_packaging", "inventory_in_transit", "input_vat"],
  liabilities: ["accounts_payable", "vat_payable", "salaries_payable", "tips_payable", "social_security_payable", "gift_cards", "customer_deposits", "head_office_current", "income_tax_payable"],
  equity: ["retained_earnings", "current_year_profit", "opening_balances"],
  sales: ["sales_food_dine_in", "sales_food_takeaway", "sales_food_delivery", "sales_beverage_dine_in", "sales_beverage_takeaway_delivery", "service_charge", "delivery_fee_income"],
  discounts: ["discount_promotions", "discount_staff", "discount_hospitality", "returns_after_shift"],
  cashDifferences: ["cash_over", "cash_short"],
  costs: ["cogs_food", "cogs_beverage", "cogs_packaging", "waste_expense", "inventory_adjustment", "staff_meals", "salaries_expense", "delivery_commission", "card_commission", "fx_gain_loss", "income_tax_expense"],
} as const;

export type MappingGroup = keyof typeof MAPPING_GROUPS;

export type MappingKey = (typeof MAPPING_GROUPS)[MappingGroup][number];

export const MAPPING_KEYS: readonly MappingKey[] = Object.values(MAPPING_GROUPS).flat();

/*
 * The account type a key takes ("other"
 * always fits).
 */
export function mappingKeyType(key: MappingKey): AccountType {
  if (([...MAPPING_GROUPS.cash, ...MAPPING_GROUPS.assets] as string[]).includes(key)) return "asset";
  if ((MAPPING_GROUPS.liabilities as readonly string[]).includes(key)) return "liability";
  if ((MAPPING_GROUPS.equity as readonly string[]).includes(key)) return "equity";
  if (key === "cash_short" || (MAPPING_GROUPS.costs as readonly string[]).includes(key)) return "expense";

  return "revenue";
}

export interface MappedAccountDto {
  account_id: string;
  account_code: string;
  account_name: string;
}

export interface MappingsDto {
  book_branch_id: string;
  mode: BookMode;
  editable: boolean;
  unmapped_keys: string[];
  items: {
    mapping_key: string;
    label: string;
    account: MappedAccountDto | null;
  }[];
}

export interface MappedAccount {
  accountId: string;
  code: string;
  name: string;
}

export interface Mapping {
  key: string;

  /*
   * English from the server: shown only for
   * a key we don't translate yet.
   */
  label: string;
  account: MappedAccount | null;
}

export interface Mappings {
  bookId: string;
  mode: BookMode;

  /*
   * Only a "from scratch" book that isn't a
   * copy; elsewhere read-only.
   */
  editable: boolean;
  unmappedKeys: string[];
  items: Mapping[];
}

/*
 * ---------- settings & periods (§5, §6) ----------
 */
export interface AccountingSettingsDto {
  is_configured: boolean;
  fiscal_year_start_month: number | null;
  posting_grace_months: number;
  allow_self_approval: boolean;
  payroll_posting_mode?: PayrollPostingMode;
  protect_current_accounts?: boolean;
  current_fiscal_year: number | null;
  updated_at: string | null;
}

/*
 * Where payroll expense lands: each
 * employee's branch book, or the mother.
 */
export type PayrollPostingMode = "branch" | "mother";

export interface AccountingSettings {
  isConfigured: boolean;
  startMonth: number | null;
  graceMonths: number;
  allowSelfApproval: boolean;
  payrollPostingMode: PayrollPostingMode;

  /*
   * Manual entries can't touch the current
   * accounts (1108 / 2105), opening entries
   * aside.
   */
  protectCurrentAccounts: boolean;
  currentFiscalYear: number | null;
  updatedAt: string | null;
}

export interface UpdateAccountingSettingsDto {
  fiscal_year_start_month?: number;
  allow_self_approval?: boolean;
  payroll_posting_mode?: PayrollPostingMode;
  protect_current_accounts?: boolean;
}

export interface PeriodDto {
  id: string;
  fiscal_year: number;
  period_number: number;
  start_date: string;
  end_date: string;
  status: "open" | "closed";
  closed_at: string | null;
  reopened_at: string | null;
  reopen_reason: string | null;
  editable_until: string;
  is_locked: boolean;
}

/*
 * What people see (§6.1):
 *   open    (status open, not locked)
 *   closed  (status closed, can reopen)
 *   locked  (past editable_until, final)
 */
export type PeriodState = "open" | "closed" | "locked";

export interface Period {
  id: string;
  fiscalYear: number;
  number: number;
  startDate: string;
  endDate: string;
  state: PeriodState;
  closedAt: string | null;
  reopenedAt: string | null;
  reopenReason: string | null;
  editableUntil: string;
}

export interface PeriodYearDto {
  fiscal_year: number;
  start_date: string;
  end_date: string;
  periods: PeriodDto[];
}

export interface PeriodYear {
  fiscalYear: number;
  startDate: string;
  endDate: string;
  periods: Period[];
}

/*
 * ---------- journal entries (§7) ----------
 */
export const ENTRY_STATUSES = [
  "draft",
  "pending_approval",
  "posted",
  "reversed",
] as const;

export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export const ENTRY_TYPES = [
  "manual",
  "reversal",
  "inventory",
  "payroll",
  "advance",
  "receipt",
  "payment",
  "purchase",
  "opening",
  "closing",
] as const;

export type EntryType = (typeof ENTRY_TYPES)[number];

export interface EntryLineDto {
  id: string;
  line_no: number;
  account_id: string;
  account_code: string;
  account_name: string;
  branch_id: string | null;
  branch_name: string | null;
  debit: string;
  credit: string;
  description: string | null;
  /*
   * ACC-FX §3: a line from a branch in
   * another currency keeps what it was and
   * at what rate (debit / credit are always
   * in the restaurant's currency). null = in
   * the restaurant's currency.
   */
  currency_code?: string | null;
  original_debit?: string | null;
  original_credit?: string | null;
  fx_rate?: string | null;
}

/*
 * "53.70 SAR × 0.18906665" under the amount.
 */
export interface LineFx {
  currency: string;
  originalDebit: string;
  originalCredit: string;
  rate: string;
  isStale: boolean;
}

export interface EntryLine {
  id: string;
  lineNo: number;
  accountId: string;
  accountCode: string;
  accountName: string;
  branchId: string | null;
  branchName: string | null;
  debit: string;
  credit: string;
  description: string | null;
  /*
   * ACC-FX §3: null = in the restaurant's
   * currency.
   */
  fx: LineFx | null;
}

export interface JournalEntryDto {
  id: string;
  book_branch_id?: string;
  book_branch_name?: string | null;
  posting_group_id?: string | null;
  source_event_id?: string | null;
  is_opening?: boolean;
  group_entries?: { id: string; entry_number: string; book_branch_id: string; book_branch_name: string | null }[];
  entry_number: string;
  entry_date: string;
  period_id: string | null;
  entry_type: EntryType;
  status: EntryStatus;
  description: string | null;
  source_module: string | null;
  total_debit: string;
  total_credit: string;
  reverses_entry_id: string | null;
  reversed_by_entry_id: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  posted_at: string | null;
  reversed_at: string | null;
  reversal_reason: string | null;
  reverses_entry_number?: string | null;
  reversed_by_entry_number?: string | null;
  // ACC-FX §3
  has_fx?: boolean;
  fx_is_stale?: boolean;
  currency_code?: string | null;
  lines?: EntryLineDto[];
}

export interface JournalEntry {
  id: string;
  bookId: string | null;
  bookName: string | null;

  /*
   * The same operation's entries in the
   * other books (details only, §7.3).
   */
  groupEntries: { id: string; number: string; bookName: string | null }[];
  isOpening: boolean;
  number: string;
  date: string;
  type: EntryType;
  status: EntryStatus;
  description: string | null;
  sourceModule: string | null;
  totalDebit: string;
  totalCredit: string;
  reversesId: string | null;
  reversesNumber: string | null;
  reversedById: string | null;
  reversedByNumber: string | null;
  createdAt: string;
  createdBy: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  postedAt: string | null;
  reversedAt: string | null;
  reversalReason: string | null;

  /*
   * ACC-FX §3: some lines came from another
   * currency; at an older rate (no rate for
   * that day).
   */
  hasFx: boolean;
  fxIsStale: boolean;

  /*
   * Details only (not in the list).
   */
  lines: EntryLine[];
}

export interface EntryListParams {
  bookId?: string;
  page: number;
  limit: number;
  status?: EntryStatus;
  type?: EntryType;
  from?: string;
  to?: string;
  accountId?: string;
  branchId?: string;
  search?: string;
  hasFx?: boolean;
  fxStale?: boolean;
}

export interface EntryLineRequestDto {
  account_id: string;
  debit?: number;
  credit?: number;
  branch_id?: string;
  description?: string;
}

export interface SaveEntryRequestDto {
  entry_date: string;
  is_opening?: boolean;
  description?: string;
  lines: EntryLineRequestDto[];
}

/*
 * ---------- reports (Reports v1.1) ----------
 */
/*
 * after_closing (default): the year-closing
 * entry counts, so revenue / expenses are 0
 * at the end of a closed year.
 * before_closing: as if it weren't closed.
 */
export type ClosingMode = "after_closing" | "before_closing";

export interface LedgerParams {
  accountId: string;
  closingMode?: ClosingMode;
  from?: string;
  to?: string;
  branchId?: string;
  page: number;
  limit: number;
}

export interface LedgerRowDto {
  entry_id: string;
  entry_number: string;
  entry_date: string;
  entry_type: EntryType;
  entry_status: EntryStatus;
  entry_description: string | null;
  line_id: string;
  line_description: string | null;
  account_id: string;
  account_code: string;
  account_name: string;
  branch_id: string | null;
  branch_name: string | null;
  debit: string;
  credit: string;
  running_balance: string;
  // ACC-FX §3
  currency_code?: string | null;
  original_debit?: string | null;
  original_credit?: string | null;
  fx_rate?: string | null;
  fx_is_stale?: boolean;
  document_number?: string | null;
  source?: { module: string; number: string | null; available: boolean; path: string | null; can_open: boolean } | null;
  counter?: { kind: "none" | "single" | "multiple"; count: number; account: { id: string; code: string; name: string } | null } | null;
}

export interface LedgerDto {
  account: AccountDto;
  includes_sub_accounts: boolean;
  from: string | null;
  to: string | null;
  opening_balance: string;
  period_debit: string;
  period_credit: string;
  closing_balance: string;
  items: LedgerRowDto[];
  total: number;
}

export interface LedgerRow {
  entryId: string;
  entryNumber: string;
  entryDate: string;
  entryType: EntryType;
  entryStatus: EntryStatus;
  entryDescription: string | null;
  lineId: string;
  lineDescription: string | null;
  accountCode: string;
  accountName: string;
  branchName: string | null;
  debit: string;
  credit: string;
  runningBalance: string;
  fx: LineFx | null;

  /*
   * The document behind it (GRN-…, PV-…) and
   * the other side of the entry: one account,
   * or "several" (a compound entry).
   */
  documentNumber: string | null;
  sourcePath: string | null;
  counter: { kind: "none" | "single" | "multiple"; count: number; account: { code: string; name: string } | null } | null;
}

export interface Ledger {
  account: Account;
  includesSubAccounts: boolean;
  openingBalance: string;
  periodDebit: string;
  periodCredit: string;
  closingBalance: string;
  items: LedgerRow[];
  total: number;
}

export interface TrialBalanceParams {
  bookId?: string;
  closingMode?: ClosingMode;
  from?: string;
  to?: string;
  branchId?: string;
  hideZero?: boolean;
}

export interface TrialBalanceRowDto {
  account_id: string;
  code: string;
  name: string;
  account_type: AccountType;
  parent_account_id: string | null;
  level: number;
  is_postable: boolean;
  is_active: boolean;
  opening_debit: string;
  opening_credit: string;
  period_debit: string;
  period_credit: string;
  closing_debit: string;
  closing_credit: string;
}

export interface TrialBalanceTotals {
  opening_debit: string;
  opening_credit: string;
  period_debit: string;
  period_credit: string;
  closing_debit: string;
  closing_credit: string;
}

export interface TrialBalanceDto extends Partial<ReportNoticeDto> {
  from: string | null;
  to: string;
  branch_id: string | null;
  accounts: TrialBalanceRowDto[];
  totals: TrialBalanceTotals;
  is_balanced: boolean;
  difference: string;
}

export const TB_COLUMNS = [
  "opening_debit",
  "opening_credit",
  "period_debit",
  "period_credit",
  "closing_debit",
  "closing_credit",
] as const satisfies readonly (keyof TrialBalanceTotals)[];

/*
 * ---------- general ledger overview (§10.1) ----------
 */
export interface LedgerOverviewParams {
  bookId?: string;
  from?: string;
  to?: string;
  branchId?: string;
  hideZero?: boolean;
  closingMode?: ClosingMode;
}

export interface LedgerOverviewRowDto {
  account_id: string;
  code: string;
  name: string;
  names?: AccountNames | null;
  account_type: AccountType;
  normal_balance: NormalBalance;
  level: number;
  is_postable: boolean;
  is_active: boolean;
  parent_account_id: string | null;
  opening_balance: string;
  opening_side: "debit" | "credit" | "zero";
  period_debit: string;
  period_credit: string;
  closing_balance: string;
  closing_side: "debit" | "credit" | "zero";
  is_reverse_balance: boolean;
  has_movement: boolean;
  has_children: boolean;
  is_match: boolean;
}

export interface ReportNoticeDto {
  report_kind: "book" | "branch_analysis";
  closing_mode: ClosingMode;
  requested_to: string | null;
  to_clamped: boolean;
  is_balanced: boolean;
  balance_expected: boolean;
  balance_note: string | null;
  difference: string;
  warnings: { code: string; message: string }[];
}

export interface LedgerOverviewDto extends ReportNoticeDto {
  from: string | null;
  to: string;
  accounts: LedgerOverviewRowDto[];
  total: number;
  counts: { all_accounts: number; zero_accounts: number; shown: number; hidden_by_filters: number };
  totals: Record<string, string>;
}
