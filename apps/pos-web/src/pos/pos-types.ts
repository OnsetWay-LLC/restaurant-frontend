/*
 * ==========================================
 * POS — SHAPES FROM THE SERVER
 * ==========================================
 *
 * POS contract parts 1–2, the POS gaps
 * addendum v1.0 and CRM completion v1.0.
 * Money and quantities arrive as strings
 * ("12.5000"); never add them as floats.
 */
export type OrderType = "dine_in" | "takeaway" | "delivery" | "drive_thru" | "kiosk" | "qr_order";

/*
 * §14: only these three are built for the
 * counter today.
 */
export const COUNTER_ORDER_TYPES = ["dine_in", "takeaway", "drive_thru"] as const;

export type CounterOrderType = (typeof COUNTER_ORDER_TYPES)[number];

export type OrderStatus =
  | "draft"
  | "confirmed"
  | "in_kitchen"
  | "ready"
  | "served"
  | "parked"
  | "paid"
  | "closed"
  | "refunded"
  | "cancelled"
  | "merged"
  | "voided";

export type KitchenStatus = "pending" | "sent" | "ready" | "served";

export interface LineModifier {
  id: string;
  line_id: string;
  group_id: string;
  option_id: string;
  group_name: string | null;
  name: string;
  names?: Record<string, string> | null;
  price_delta: string;
}

export interface OrderLine {
  id: string;
  order_id: string;
  line_no: number;
  item_id: string;
  name: string;
  names?: Record<string, string> | null;
  quantity: string;
  unit_price: string;
  modifiers_total: string;
  discount_amount: string;
  status: "active" | "removed" | "voided";
  kitchen_status: KitchenStatus;
  course: number | null;
  notes: string | null;
  sent_at: string | null;
  void_reason_code: string | null;
  voided_from_line_id: string | null;
  created_at: string;
  modifiers: LineModifier[];

  /*
   * W6 §2: "promotion_gift" = a free gift the
   * system added (price 0, no discount).
   */
  price_source?: string | null;

  /*
   * W2 §6: held back from the kitchen until
   * fire_at (null = fired by hand). A failed
   * timed fire leaves the line held with
   * fire_error.
   */
  held?: boolean;
  fire_at?: string | null;
  held_by?: string | null;
  fire_error?: string | null;

  /*
   * W2 §4.
   */
  void_disposition?: "returned" | "waste" | null;
}

export type DiscountSource = "manual" | "promotion" | "vip_auto" | "comp";

export interface OrderDiscount {
  id: string;
  order_id: string;
  line_id: string | null;
  source: DiscountSource;
  kind: "percent" | "amount";
  value: string;
  amount: string;
  reason_code: string | null;
  reason: string | null;
  status: "active" | "removed";
  created_at: string;
}

export interface OrderTotals {
  currency_code: string;
  price_includes_tax: boolean;
  subtotal: string;
  service_charge: string;
  sales_tax: string;
  tip: string;
  grand_total: string;
  rounded_amount?: string;
  rounding_adjustment?: string;

  /*
   * X5 §2: special tax (excise) — part of the
   * taxable amount, shown on its own row.
   */
  special_tax?: string | null;
  taxable_amount?: string | null;
  lines: { line_no: number; net_amount: string; sales_tax_amount: string; special_tax_amount?: string | null; taxable_amount?: string | null; line_total: string }[];
}

export interface AllergyWarning {
  value: string;
  severity: string | null;
}

export interface CallNote {
  id: string;
  text: string;
  created_by?: string | null;
  created_by_name?: string | null;
  created_at: string;
}

export interface SplitShare {
  id: string;
  seat_no: number;
  amount: string;
  status: string;
  payment_id?: string | null;
}

export interface OrderDetail {
  id: string;
  branch_id: string;
  terminal_id: string;
  order_type: OrderType;
  status: OrderStatus;
  daily_no: number;
  table_id: string | null;
  guests: number | null;
  customer_id: string | null;
  responsible_user_id: string;
  currency_code: string;
  notes: string | null;
  locked_by: string | null;
  lock_expires_at: string | null;
  cancel_reason: string | null;
  payable_total: string | null;
  paid_at: string | null;
  invoice_id: string | null;
  refunded_total: string | null;
  parent_order_id: string | null;
  split_label: string | null;
  merged_into_order_id: string | null;
  created_at: string;
  table: { id: string; code: string; seats: number } | null;
  locked_by_me: boolean;
  lines: OrderLine[];
  discounts: OrderDiscount[];
  totals: OrderTotals | null;
  totals_error: string | null;
  call_notes?: CallNote[];
  split_shares?: SplitShare[];

  /*
   * W6 §4: the customer's allergies, most
   * serious first (empty without a customer).
   */
  allergy_warnings?: AllergyWarning[];

  /*
   * Pager request: the guest's "track your
   * order" token (printed as a QR on the
   * receipt). Not sent by the server yet.
   */
  tracker_token?: string | null;

  /*
   * Q1 §4.6: "kiosk" for kiosk orders.
   */
  source_channel?: string | null;

  /*
   * Front-only: made or changed while
   * offline, not synced yet. Totals are then
   * a local estimate (no tax engine).
   */
  offline_label?: string;
  provisional?: boolean;
}

/*
 * GET /pos/orders — order fields only.
 */
export interface OrderRow {
  id: string;
  order_type: OrderType;
  status: OrderStatus;
  daily_no: number;
  table_id: string | null;
  guests: number | null;
  customer_id: string | null;
  payable_total: string | null;
  invoice_id: string | null;
  split_label: string | null;
  currency_code?: string;
  created_at: string;

  /*
   * Q1 §4.6: "kiosk" for kiosk orders, with the
   * note «KIOSK <code> | name» (+ «PAY AT
   * COUNTER»). Optional: the list may not send
   * them yet (asked in
   * docs/backend-requests/kiosk-tracking-2026-11-19.md).
   */
  source_channel?: string | null;
  notes?: string | null;
  paid_at?: string | null;
}

export type PaymentMethod = "cash" | "card" | "wallet" | "bank_transfer" | "cheque" | "on_account" | "credit";

export interface Payment {
  id: string;
  method: PaymentMethod;
  amount: string;
  tendered: string | null;
  change_given: string | null;
  tip_amount: string | null;
  reference: string | null;
  status: "completed" | "voided";
  created_at: string;
}

export interface PaymentsReply {
  items: Payment[];
  paid: string;
}

export interface PaymentResult extends PaymentsReply {
  payment_id: string;
  order: OrderDetail;
}

export interface SnapshotLine extends OrderLine {
  tax?: { line_no: number; net_amount: string; sales_tax_amount: string; service_charge_amount?: string; special_tax_amount?: string | null; taxable_amount?: string | null; line_total: string };
}

/*
 * O1 §4: who issues the invoice (the
 * franchise's legal entity, or the
 * restaurant). Printed in the receipt header.
 */
export interface InvoiceSeller {
  legal_name: string | null;
  tax_number: string | null;
  commercial_register: string | null;
  contract_type?: string | null;
  source?: "branch_tax_identity" | "restaurant_profile" | "missing" | null;
}

export interface Invoice {
  id: string;
  order_id: string;
  invoice_no: string;
  business_date: string;
  issued_at: string;
  currency_code: string;
  subtotal: string;
  discount_total: string;
  service_charge: string;
  sales_tax: string;

  /*
   * X5 §2: special tax on the invoice.
   */
  special_tax?: string | null;
  tip_total: string;
  grand_total: string;
  status: "issued" | "refunded";
  seller?: InvoiceSeller | null;
  snapshot: {
    order: { id: string; daily_no: number; order_type: OrderType; table_id: string | null; customer_id: string | null };
    lines: SnapshotLine[];
    tax?: unknown;
    payments: { id: string; method: PaymentMethod; amount: string; tip_amount: string | null; reference: string | null }[];
  };
}

export interface ReprintResult {
  invoice: Invoice;
  copy_no: number;
  stamp: string;
}

export type RefundMethod = "cash" | "card" | "wallet" | "bank_transfer" | "on_account" | "credit";

export interface Refund {
  id: string;
  refund_no: string;
  method: RefundMethod;
  amount: string;
  reason_code: string;
  created_at: string;

  /*
   * X5 §2.
   */
  special_tax_amount?: string | null;
}

export interface TrailEvent {
  id: string;
  seq: number;
  event_type: string;
  reason: string | null;
  actor_user_id: string | null;
  created_at: string;
}

export interface OrderTrail {
  order_id: string;
  integrity: { valid: boolean; events: number; broken_at_seq: number | null };
  events: TrailEvent[];
}

/*
 * ------------------------------------------
 * Terminal and PIN (§1)
 * ------------------------------------------
 */
export interface TerminalInfo {
  id: string;
  terminal_code?: string;
  name: string;
  branch_id: string;
}

export interface PinLoginResult {
  access_token: string;
  refresh_token: string;
  expires_at: string;
  session_id: string;
  terminal: TerminalInfo;
  user: { id: string; full_name: string };
}

export interface ApproveResult {
  approver_user_id: string;
  approver_name: string;
  permission: string;
  approved_at: string;
}

/*
 * ------------------------------------------
 * Work periods (§2)
 * ------------------------------------------
 */
export interface Shift {
  id: string;
  branch_id: string;
  terminal_id: string;
  business_date: string;
  status: "open" | "closed";
  opened_at: string;
  closed_at: string | null;
  warnings?: string[];
  cash_sessions?: CashSession[];
}

export type CashSessionStatus = "open" | "closed" | "variance_flagged" | "reconciled";

export interface CashMovement {
  id: string;
  cash_session_id: string;
  movement_type: "cash_in" | "cash_out";
  amount: string;
  reason_code: string;
  reason_note: string | null;
  status: "applied" | "pending_approval" | "rejected";
  flagged_for_review: boolean;
  performed_at: string;
}

export interface CashSession {
  id: string;
  shift_id: string;
  terminal_id: string;
  opening_float: string;
  currency_code: string;
  status: CashSessionStatus;
  opened_at: string;
  closed_at: string | null;
  expected_amount?: string | null;
  movements?: CashMovement[];
}

export interface Variance {
  id: string;
  expected_amount: string;
  counted_amount: string;
  variance_amount: string;
  threshold_amount: string;
  variance_status: "within_tolerance" | "flagged" | "approved";
}

export interface CountResult {
  count: { id: string; counted_total: string };
  variance: Variance;
  session_status: "closed" | "variance_flagged";
}

export interface ReportPayload {
  business_date: string;
  opened_at: string;
  closed_at: string | null;
  cash_sessions: {
    cash_session_id: string;
    status: string;
    opening_float: string;
    cash_in_total: string;
    cash_out_total: string;
    expected_amount: string | null;
    counted_amount: string | null;
    variance_amount: string | null;
  }[];
  sales: {
    orders_count: number;
    by_payment_method: { method: string; count: number; amount: string; tips: string }[];
    refunds_by_method: { method: string; count: number; amount: string }[];
    grand_total: string;
    discounts_total: string;
    voids_total: string;
    tax_total: string;
  };
}

export interface ShiftReport {
  report_type: "x" | "z";
  title: string;
  generated_at: string;
  sequence_no?: number;
  payload?: ReportPayload;
}

export interface CloseShiftResult {
  shift: Shift;
  z_report: { id: string; sequence_no: number; generated_at: string };
}

/*
 * ------------------------------------------
 * Floor (§3)
 * ------------------------------------------
 */
export type TableStatus = "available" | "occupied" | "cleaning" | "blocked";

export interface FloorTable {
  id: string;
  section_id: string;
  code: string;
  seats: number;
  status: TableStatus;
  is_active: boolean;
  merged_into: string | null;
  order: { id: string; daily_no: number; status: OrderStatus; guests: number | null; responsible_user_id: string; created_at: string } | null;

  /*
   * X1 §4: a reservation coming up on this
   * table (shape read in table-hold.ts).
   */
  reservation_hold?: unknown;
}

export interface FloorSection {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  tables: FloorTable[];
}

export interface Floor {
  branch_id: string;
  sections: FloorSection[];
}

/*
 * ------------------------------------------
 * Customers (CRM) — read defensively
 * ------------------------------------------
 */
export interface CustomerSummary {
  id: string;
  name: string;
  phone: string | null;
  isBlacklisted: boolean;
  blacklistReason: string | null;
  allergies: string[];
  allergyAlert: boolean;
  vipTier: string | null;
}

export interface StaffMember {
  id: string;
  name: string;
}

/*
 * ------------------------------------------
 * W2 §7–§8
 * ------------------------------------------
 */
export interface QuickNote {
  id: string;
  text: string;
  branch_id: string | null;
  sort_order?: number;
  is_active?: boolean;
}

/*
 * Items have the branch-menu item shape; only
 * the id is needed (the item is taken from the
 * loaded menu).
 */
export interface FavoriteItem {
  id: string;
  name?: string;
  sold_quantity?: string | number;
}

export interface FavoritesReply {
  channel: string;
  pinned: FavoriteItem[];
  best_sellers: FavoriteItem[];
  recent: FavoriteItem[];
  window_days?: number;
}
