/*
 * ==========================================
 * ACCOUNTING (Accounting — Core v1.0,
 * Accounting — Reports v1.1)
 * ==========================================
 *
 * Head office only: every endpoint is
 * restaurant-wide (a branch-scoped role gets
 * 403). Amounts travel as strings with 4
 * decimals ("500.0000") and are summed
 * exactly (lib/money.ts), never as floats.
 */
export const ACCOUNT_TYPES = [
  "asset",
  "liability",
  "equity",
  "revenue",
  "expense",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export type NormalBalance = "debit" | "credit";

export interface AccountDto {
  id: string;
  code: string;
  name: string;
  account_type: AccountType;
  normal_balance: NormalBalance;
  parent_account_id: string | null;
  level: number;
  is_postable: boolean;
  is_system: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string | null;
  children?: AccountDto[];
}

export interface Account {
  id: string;
  code: string;
  name: string;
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
   * The five roots: renamed only.
   */
  isSystem: boolean;
  isActive: boolean;
}

export interface AccountListParams {
  search?: string;
  type?: AccountType;
  isActive?: boolean;
  isPostable?: boolean;
}

export const MAPPING_KEYS = [
  "inventory",
  "inventory_in_transit",
  "accounts_payable",
  "cogs",
  "waste_expense",
  "inventory_adjustment",
  "opening_balances",
  "retained_earnings",
  "salaries_expense",
  "social_security_payable",
  "salaries_payable",
  "employee_advances",
  // ACC-FX §3: currency differences
  "fx_gain_loss",
] as const;

export type MappingKey = (typeof MAPPING_KEYS)[number];

export interface ChartStatusDto {
  initialized: boolean;
  accounts_count: number;
  unmapped_keys: string[];
}

export interface ChartStatus {
  initialized: boolean;
  accountsCount: number;
  unmappedKeys: string[];
}

export interface CreateAccountRequestDto {
  parent_account_id: string;
  name: string;
  code?: string;
  account_type?: AccountType;
}

export interface UpdateAccountRequestDto {
  name?: string;
  is_active?: boolean;
}

/*
 * ---------- mappings (§4) ----------
 */
export interface MappedAccountDto {
  account_id: string;
  account_code: string;
  account_name: string;
}

export interface MappingDto {
  mapping_key: string;
  label: string;
  default: MappedAccountDto | null;
  branch_overrides: (MappedAccountDto & { branch_id: string })[];
}

export interface MappedAccount {
  accountId: string;
  code: string;
  name: string;
}

export interface Mapping {
  key: string;
  label: string;
  default: MappedAccount | null;
  branchOverrides: (MappedAccount & { branchId: string })[];
}

/*
 * ---------- settings & periods (§5, §6) ----------
 */
export interface AccountingSettingsDto {
  is_configured: boolean;
  fiscal_year_start_month: number | null;
  posting_grace_months: number;
  allow_self_approval: boolean;
  current_fiscal_year: number | null;
  updated_at: string | null;
}

export interface AccountingSettings {
  isConfigured: boolean;
  startMonth: number | null;
  graceMonths: number;
  allowSelfApproval: boolean;
  currentFiscalYear: number | null;
  updatedAt: string | null;
}

export interface UpdateAccountingSettingsDto {
  fiscal_year_start_month?: number;
  allow_self_approval?: boolean;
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
  description?: string;
  lines: EntryLineRequestDto[];
}

/*
 * ---------- reports (Reports v1.1) ----------
 */
export interface LedgerParams {
  accountId: string;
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

export interface TrialBalanceDto {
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
