/*
 * ==========================================
 * POS — SERVER SHAPES (management side)
 * ==========================================
 *
 * POS contract parts 1 + 2 and the gaps addendum
 * v1.0. Amounts and numbers from the database
 * come back as strings ("12.5000").
 */
export type TerminalStatus = "active" | "revoked";

export interface Terminal {
  id: string;
  branch_id: string;
  branch_name?: string | null;
  terminal_code: string;
  name: string;
  status: TerminalStatus;
  token_rotated_at: string | null;
  last_seen_at: string | null;
  last_ip: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
  registered_by: string | null;
  created_at: string;
  device_token?: string;
}

export interface RemoteCode {
  code: string;
  permission: string;
  branch_id: string;
  expires_at: string;
}

// ---------- settings ----------
export type TipMode = "individual" | "shared_by_hours";

export interface BranchSettings {
  branch_id: string;
  sales_warehouse_id: string | null;
  cheque_approval_threshold?: string | number | null;
  cheque_alert_days?: number | null;
  tip_mode?: TipMode | null;
  qr_same_price?: boolean | null;
}

export interface WorkPolicy {
  branch_id: string;
  threshold_amount: string;
  payout_approval_threshold: string;
  large_cash_in_threshold: string;
  is_default: boolean;
}

export interface PolicyDefault {
  role_code: string;
  max_discount_percent: string | number | null;
  comp_daily_limit: string | number | null;
}

export interface PolicyRow extends PolicyDefault {
  id?: string;
  branch_id: string | null;
}

export interface DiscountPolicy {
  defaults: PolicyDefault[];
  note?: string | null;
  items: PolicyRow[];
}

// ---------- kitchen ----------
export interface Station {
  id: string;
  branch_id: string;
  code: string;
  name: string;
  is_active: boolean;
}

export interface KitchenRoute {
  id: string;
  branch_id: string;
  station_id: string;
  item_id: string | null;
  category_id: string | null;
  is_default: boolean;
}

// ---------- shifts, drawers, days ----------
export type ShiftStatus = "open" | "closed";
export type SessionStatus = "open" | "closed" | "variance_flagged" | "reconciled";
export type MovementStatus = "applied" | "pending_approval" | "rejected";
export type VarianceStatus = "within_tolerance" | "flagged" | "approved";
export type HandoverStatus = "pending_deposit" | "deposited";

export interface CashSession {
  id: string;
  shift_id: string;
  branch_id: string;
  terminal_id: string;
  cashier_user_id: string;
  opening_float: string;
  currency_code: string;
  status: SessionStatus;
  opened_at: string;
  closed_at: string | null;
}

export interface CashMovement {
  id: string;
  cash_session_id: string;
  movement_type: "cash_in" | "cash_out";
  amount: string;
  reason_code: string;
  reason_note: string | null;
  status: MovementStatus;
  flagged_for_review: boolean;
  performed_by: string;
  performed_at: string;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
}

export interface CashSessionDetail extends CashSession {
  expected_amount: string | null;
  movements: CashMovement[];
}

export interface Variance {
  id: string;
  cash_session_id: string;
  expected_amount: string;
  counted_amount: string;
  variance_amount: string;
  threshold_amount: string;
  variance_status: VarianceStatus;
  resolution_note?: string | null;
}

export interface Shift {
  id: string;
  branch_id: string;
  terminal_id: string;
  terminal_code?: string;
  terminal_name?: string;
  business_date: string;
  status: ShiftStatus;
  opened_by: string;
  opened_at: string;
  closed_by: string | null;
  closed_at: string | null;
}

export interface ShiftDetail extends Shift {
  cash_sessions: CashSession[];
}

export interface ReportSession {
  cash_session_id: string;
  cashier_user_id: string;
  status: SessionStatus;
  opening_float: string;
  cash_in_total: string;
  cash_out_total: string;
  pending_cash_out_count: number;
  expected_amount: string | null;
  counted_amount: string | null;
  variance_amount: string | null;
  variance_status: VarianceStatus | null;
}

export interface ReportSales {
  orders_count: number;
  by_payment_method: { method: string; count: number; amount: string; tips: string }[];
  refunds_by_method: { method: string; count: number; amount: string }[];
  grand_total: string;
  discounts_total: string;
  voids_total: string;
  tax_total: string;
  orders_opened_this_shift?: number;
  collected_this_shift?: string;
  carried_over_orders?: { count: number; total: string };
  collected_from_previous_shifts?: string;
}

export interface ShiftReport {
  report_type: "x" | "z";
  title?: string;
  sequence_no?: number;
  generated_at?: string;
  payload?: { cash_sessions?: ReportSession[]; sales?: ReportSales };
  cash_sessions?: ReportSession[];
  sales?: ReportSales;
}

export interface BusinessDay {
  id: string;
  branch_id: string;
  business_date: string;
  status: "closed";
  total_shifts_included: number;
  total_net_sales: string;
  total_approved_variance: string;
  late_close: boolean;
  closed_by: string;
  closed_at: string;
}

export interface Handover {
  id: string;
  branch_id: string;
  cash_session_id: string | null;
  business_day_id: string | null;
  handed_by: string;
  received_by: string;
  counted_amount: string;
  amount: string;
  difference_reason: string | null;
  currency_code: string;
  handover_at: string;
  status: HandoverStatus;
  bank_deposit_id: string | null;
  deposited_at: string | null;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

// ---------- sales documents ----------
export interface InvoiceSummary {
  id: string;
  order_id: string;
  invoice_no: string;
  business_date: string;
  issued_at: string;
  currency_code: string;
  grand_total: string;
  tip_total: string;
  status: "issued" | "refunded";
}

export interface SnapshotLine {
  id: string;
  line_no?: number;
  name?: string;
  names?: Record<string, string> | null;
  quantity: string | number;
  unit_price?: string;
  modifiers_total?: string;
  status?: string;
  modifiers?: { name?: string; names?: Record<string, string> | null }[];
  tax?: { line_total?: string; net_amount?: string; sales_tax_amount?: string } | null;
}

export interface Invoice extends InvoiceSummary {
  branch_id: string;
  issued_by: string;
  customer_id: string | null;
  subtotal: string;
  discount_total: string;
  service_charge: string;
  sales_tax: string;
  rounding_adjustment: string;
  // EIN §6: the e-invoice beside the invoice
  einvoice?: unknown;
  snapshot: {
    order?: { id?: string; daily_no?: number; order_type?: string };
    lines?: SnapshotLine[];
    payments?: { id: string; method: string; amount: string; tip_amount?: string | null }[];
  } | null;
}

export interface Reprint {
  invoice: Invoice;
  copy_no: number;
  stamp: string;
}

export interface Refund {
  id: string;
  refund_no: string;
  order_id: string;
  invoice_id: string;
  branch_id: string;
  business_date: string;
  method: string;
  amount: string;
  net_amount: string;
  tax_amount: string;
  service_charge_amount: string;
  currency_code: string;
  reason_code: string;
  reason: string | null;
  reference: string | null;
  status: string;
  approved_by: string | null;
  created_by: string;
  created_at: string;
  lines?: { refund_id: string; order_line_id: string; quantity: string; net_amount: string; tax_amount: string; service_charge_amount: string }[];
}

export type ChequeStatus = "received" | "pending_deposit" | "deposited" | "cleared" | "bounced" | "replaced" | "written_off";
export type ChequeAction = "schedule-deposit" | "deposit" | "clear" | "bounce" | "replace" | "write-off";

export interface Cheque {
  id: string;
  payment_id: string;
  order_id: string;
  branch_id: string;
  cheque_no: string;
  bank_name: string;
  drawer_name: string | null;
  due_date: string;
  amount: string;
  currency_code: string;
  customer_id: string | null;
  customer_name?: string | null;
  status: ChequeStatus;
  replaced_by_cheque_no: string | null;
  received_by: string;
  received_at: string;
  status_changed_by: string | null;
  status_changed_at: string | null;
  bucket?: "overdue" | "due_soon";
  debt_status?: string | null;
}

export interface ChequeDetail extends Cheque {
  events: { cheque_id: string; from_status: ChequeStatus | null; to_status: ChequeStatus; actor_user_id: string; note: string | null; created_at: string }[];
}

export type ChequeGroup = "status" | "due_date" | "customer" | "branch";

export interface CreditLimit {
  customer_id: string;
  credit_limit: string | null;
  is_active: boolean;
  open_balance: string;
  available: string | null;
}

export interface TipsReport {
  branch_id: string;
  date_from: string | null;
  date_to: string | null;
  grand_total: string;
  tip_mode?: TipMode;
  items: { user_id: string; full_name: string; total: string; by_method: { method: string; tips: string; payments: number }[] }[];
}

// ---------- W2 POS: waste, kitchen acks, quick notes, PLU ----------
export interface AckSettings {
  branch_id?: string;
  ack_escalate_seconds: number;
}

export interface QuickNote {
  id: string;
  branch_id: string | null;
  text: string;
  sort_order: number;
  is_active: boolean;
}

export interface PluCode {
  id: string;
  branch_id: string;
  item_id: string;
  code: string;
  item_name?: string | null;
  item_names?: Record<string, string> | null;
}

// ---------- W3: tip distribution (§5) ----------
export type TipMethod = "equal" | "by_hours_worked" | "by_role_weight";
export type TipDistributionStatus = "draft" | "approved" | "cancelled";

export interface TipSettings {
  branch_id: string;
  method: TipMethod;
  include_service_charge: boolean;
  role_weights: { position_id: string; weight_percent: string | number }[];
}

export interface TipShare {
  employee_id?: string;
  user_id?: string;
  employee_name?: string | null;
  full_name?: string | null;
  position_title?: string | null;
  hours_worked?: string | number | null;
  weight_percent?: string | number | null;
  share_amount?: string;
  amount?: string;
  applied_at?: string | null;
}

export interface TipDistribution {
  id: string;
  branch_id: string;
  period_start: string;
  period_end: string;
  payroll_month: string | null;
  method?: TipMethod;
  include_service_charge?: boolean;
  tips_total?: string;
  service_charge_total?: string;
  total_amount?: string;
  status: TipDistributionStatus;
  notes: string | null;
  shares?: TipShare[];
  warnings?: (string | { code?: string; employee_id?: string; employee_name?: string })[];
  approved_by?: string | null;
  approved_at?: string | null;
  created_at?: string;
}

// ---------- W3: operating periods (§7) ----------
export type PeriodType = "daily" | "weekly" | "monthly";
export type PeriodStatus = "open" | "closed" | "reopened";

export interface OperatingPeriod {
  id: string;
  branch_id: string | null;
  period_type: PeriodType;
  name: string | null;
  start_date: string;
  end_date: string;
  status: PeriodStatus;
  closed_by?: string | null;
  closed_at?: string | null;
  reopened_by?: string | null;
  reopened_at?: string | null;
  reopen_reason?: string | null;
}

export interface PeriodReadiness {
  ready: boolean;
  unclosed_days: string[];
  unresolved_variances: number;
  period_ended: boolean;
}

export interface LockedException {
  id: string;
  branch_id?: string | null;
  period_id?: string | null;
  period_name?: string | null;
  operation?: string | null;
  business_date?: string | null;
  client_generated_id?: string | null;
  status?: string | null;
  created_at?: string;
  resolved_at?: string | null;
  resolution_note?: string | null;
}

// ---------- W3: electronic settlements (§8) ----------
export type SettlementMethod = "card" | "wallet" | "bank_transfer";
export type SettlementStatus = "draft" | "matched" | "partially_matched" | "disputed";

export interface SettlementPayment {
  id?: string;
  pos_payment_id?: string;
  amount?: string;
  tip_amount?: string | null;
  reference?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
}

export interface SettlementMatch {
  id?: string;
  pos_payment_id: string;
  bank_reference: string;
  amount?: string;
  matched_at?: string | null;
}

export interface Settlement {
  id: string;
  branch_id: string;
  payment_method: SettlementMethod;
  period_start: string;
  period_end: string;
  expected_amount: string;
  settled_amount: string | null;
  fee_amount: string | null;
  tolerance_amount: string | null;
  variance_amount: string | null;
  unexplained_amount: string | null;
  bank_reference: string | null;
  notes: string | null;
  status: SettlementStatus;
  payments_count?: number;
  matches?: SettlementMatch[];
  unmatched_payments?: SettlementPayment[];
  created_at?: string;
}
