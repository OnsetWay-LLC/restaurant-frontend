/*
 * ==========================================
 * BANKING (BNK) + ISSUED CHEQUES (CHQ) — TYPES
 * ==========================================
 *
 * W1 Banking contract. Amounts are strings
 * with 4 decimals, days are YYYY-MM-DD. Fields
 * the contract doesn't spell out are optional
 * and read defensively.
 */

// ---------- §2 bank accounts ----------
export interface BankAccount {
  id: string;
  bank_name: string;
  account_name?: string | null;
  account_number: string;
  iban?: string | null;
  swift_bic?: string | null;
  currency_code: string;
  gl_account_id: string;
  gl_account_code?: string | null;
  gl_account_name?: string | null;
  fee_account_id?: string | null;
  interest_account_id?: string | null;
  cheques_payable_account_id?: string | null;
  is_active?: boolean;
  pending_items?: number | null;
  reconciled_through?: string | null;
}

export interface GatewayAccount {
  id: string;
  gateway_code: string;
  name: string;
  bank_account_id: string;
  payment_method_code?: string | null;
  statement_keyword?: string | null;
  settlement_days?: number | null;
  is_active?: boolean;
}

// ---------- §3 cash deposits ----------
export type DepositStatus = "draft" | "posted" | "voided";
export type DepositSource = "cash_session" | "treasury";

export interface DepositSourceRow {
  id?: string;
  cash_session_id?: string | null;
  source_account_id?: string | null;
  amount: string;
}

export interface CashDeposit {
  id: string;
  bank_account_id: string;
  bank_name?: string | null;
  bank_account_name?: string | null;
  deposit_date: string;
  receipt_no: string;
  source_type: DepositSource;
  amount?: string | null;
  total_amount?: string | null;
  status: DepositStatus;
  journal_entry_id?: string | null;
  void_entry_id?: string | null;
  void_requested_by?: string | null;
  void_reason?: string | null;
  created_by?: string | null;
  approved_by?: string | null;
  sources?: DepositSourceRow[];
}

// ---------- §4 statement imports ----------
export type ImportStatus = "completed" | "completed_with_warnings" | "voided";
export type LineMatchStatus = "unmatched" | "matched" | "partially_matched";

export interface StatementLine {
  id: string;
  line_date?: string | null;
  transaction_date?: string | null;
  value_date?: string | null;
  description?: string | null;
  reference?: string | null;
  amount: string;
  balance?: string | null;
  match_status?: LineMatchStatus;
}

export interface StatementImport {
  id: string;
  bank_account_id: string;
  file_name?: string | null;
  file_format?: string | null;
  status: ImportStatus;
  warnings?: unknown[];
  period_start?: string | null;
  period_end?: string | null;
  opening_balance?: string | null;
  closing_balance?: string | null;
  line_count?: number | null;
  lines_preview?: StatementLine[];
  created_at?: string | null;
}

export interface AutoMatchResult {
  processed: number;
  matched: number;
  suggested: number;
  ambiguous: number;
  unmatched: number;
}

// ---------- §5 matches ----------
export type MatchMethod = "auto_exact" | "auto_fuzzy" | "manual" | "adjustment";
export type MatchStatus = "confirmed" | "suggested" | "cancelled";

export interface ReconciliationMatch {
  id: string;
  statement_line_id: string;
  journal_line_id?: string | null;
  journal_entry_id?: string | null;
  match_method: MatchMethod;
  confidence_score?: number | string | null;
  status: MatchStatus;
  [key: string]: unknown;
}

export interface MatchCandidate {
  journal_line_id: string;
  journal_entry_id?: string | null;
  entry_number?: string | null;
  entry_date?: string | null;
  description?: string | null;
  amount?: string | null;
  score?: number | string | null;
}

// ---------- §6 unmatched items ----------
export type ItemType = "bank_fee" | "interest" | "unidentified_deposit" | "timing_difference" | "error";

export interface UnmatchedItem {
  statement_line_id: string;
  item_id?: string | null;
  item_type?: ItemType | null;
  resolution_status?: string | null;
  counter_account_id?: string | null;
  notes?: string | null;
  age_days?: number | null;
  amount: string;
  description?: string | null;
  reference?: string | null;
  line_date?: string | null;
  transaction_date?: string | null;
  bank_account_id?: string | null;
  journal_entry_id?: string | null;
  posting_requested_at?: string | null;
  posting_requested_by?: string | null;
}

// ---------- §7 reconciliation reports ----------
export type ReportStatus = "draft" | "approved" | "reopened";
export type ReportItemType = "deposit_in_transit" | "outstanding_payment" | "unrecorded_bank_item";

export interface ReportItem {
  type: ReportItemType;
  date?: string | null;
  description?: string | null;
  reference?: string | null;
  amount: string;
}

export interface ReconciliationReport {
  id: string;
  bank_account_id: string;
  period_start: string;
  period_end: string;
  status: ReportStatus;
  statement_ending_balance?: string | null;
  book_ending_balance?: string | null;
  adjusted_bank_balance?: string | null;
  adjusted_book_balance?: string | null;
  variance_amount?: string | null;
  items?: { items?: unknown[]; warnings?: unknown[] } | null;
  approved_by?: string | null;
  approved_at?: string | null;
}

// ---------- §8 cheque books ----------
export type BookStatus = "active" | "exhausted" | "cancelled";

export interface ChequeBook {
  id: string;
  bank_account_id: string;
  name?: string | null;
  series_start_no: number | string;
  series_end_no: number | string;
  current_no: number | string;
  status: BookStatus;
  notes?: string | null;
}

// ---------- §9 issued cheques ----------
/*
 * Z2 §2: statuses grew (deposited / bounced /
 * replaced); an unknown one shows as "other".
 */
export type IssuedChequeStatus = "pending" | "deposited" | "cleared" | "bounced" | "replaced" | "cancelled";

export interface ChequeHistoryRow {
  action?: string | null;
  event?: string | null;
  from_status?: string | null;
  to_status?: string | null;
  note?: string | null;
  reason?: string | null;
  actor_user_id?: string | null;
  created_by?: string | null;
  created_at?: string | null;
}

export interface IssuedCheque {
  id: string;
  cheque_no: number | string;
  cheque_book_id: string;
  bank_account_id?: string | null;
  payment_voucher_id: string;
  supplier_id?: string | null;
  supplier_name?: string | null;
  amount: string;
  currency_code?: string | null;
  issue_date: string;
  due_date: string;
  is_post_dated?: boolean;
  status: IssuedChequeStatus;
  cleared_on?: string | null;
  cancel_reason?: string | null;
  stop_payment_reason?: string | null;
  bank_reference_no?: string | null;
  issue_entry_id?: string | null;
  clear_entry_id?: string | null;
  next_step?: string | null;
  history?: ChequeHistoryRow[];
  bounce_reason_code?: string | null;
  bounced_on?: string | null;
  reopen_mode?: "reopen" | "park" | null;
  lifecycle_next_step?: string | null;
  reopened_invoices?: ReopenedInvoice[];
}

export interface ReopenedInvoice {
  allocation_id?: string;
  invoice_id: string;
  invoice_number?: string | null;
  amount: string;
}

// ---------- Z2 §3 cheque alerts ----------
export interface ChequeAlert {
  id: string;
  cheque_id?: string | null;
  cheque_no?: number | string | null;
  alert_type?: string | null;
  due_date?: string | null;
  created_at?: string | null;
  channels?: string | null;
  email_status?: "queued" | "not_configured" | "no_recipients" | "failed" | null;
  email_error?: string | null;
  email_delivery?: { sent?: number; failed?: number } | null;
}

export interface ChequeAlertRun {
  processed?: number;
  created?: number;
  failed?: number;
  email_queued?: number;
  email_not_configured?: number;
  email_no_recipients?: number;
}
