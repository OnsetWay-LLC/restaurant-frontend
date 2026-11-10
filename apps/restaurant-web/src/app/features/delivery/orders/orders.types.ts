/*
 * ==========================================
 * DELIVERY ORDERS · DISPATCH (D1_DLV §2–§3)
 * ==========================================
 *
 * Amounts arrive as text with 4 decimals.
 * The reply shapes beyond the contract's
 * field list are read tolerantly (see
 * orders-logic).
 */
export const ORDER_STATUSES = [
  "new",
  "confirmed",
  "preparing",
  "ready_for_dispatch",
  "assigned",
  "picked_up",
  "out_for_delivery",
  "delivered",
  "failed_delivery",
  "returned",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const TERMINAL_STATUSES = ["delivered", "returned", "cancelled"] as const satisfies readonly OrderStatus[];

/*
 * Columns of the live board (the open
 * orders); finished ones are in the list.
 */
export const BOARD_STATUSES = [
  "new",
  "confirmed",
  "preparing",
  "ready_for_dispatch",
  "assigned",
  "picked_up",
  "out_for_delivery",
  "failed_delivery",
] as const satisfies readonly OrderStatus[];

/*
 * Not spelled out by the contract ("cod_cash /
 * prepaid / ...").
 */
export const PAYMENT_MODES = ["cod_cash", "cod_card", "prepaid"] as const;

export type PaymentMode = (typeof PAYMENT_MODES)[number];

/*
 * reason_code values are not listed in the
 * contract; these are the usual ones.
 */
export const FAIL_REASONS = ["customer_unreachable", "wrong_address", "customer_refused", "payment_issue", "vehicle_issue", "other"] as const;

export type FailReason = (typeof FAIL_REASONS)[number];

export const FAIL_DECISIONS = ["retry", "return_to_store", "cancel"] as const;

export type FailDecision = (typeof FAIL_DECISIONS)[number];

export type SlaTone = "on_time" | "at_risk" | "late" | "none";

export interface OrderAddress {
  line1: string;
  area: string | null;
  lat: number | null;
  lng: number | null;
}

export interface OrderHistoryEntry {
  key: string;
  from: string | null;
  to: string;
  at: string | null;
  reason: string | null;
  by: string | null;
}

export interface DeliveryOrder {
  id: string;
  orderNo: string;
  status: OrderStatus;
  branchId: string | null;
  branchName: string | null;
  recipientName: string;
  recipientPhone: string;
  address: OrderAddress | null;
  promisedAt: string | null;
  originalPromisedAt: string | null;
  deliveryFee: string | null;
  cashToCollect: string | null;
  subtotal: string | null;
  paymentMode: string | null;
  sla: SlaTone;
  driver: { id: string; name: string; phone: string | null } | null;
  attempts: number;
  history: OrderHistoryEntry[];
  createdAt: string | null;
}

export interface OrderListParams {
  branchId?: string;
  status?: string;
  driverId?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

export interface CreateOrderBody {
  branch_id: string;
  customer_id?: string;
  address_id?: string;
  address?: { line1: string; area?: string; lat: number; lng: number };
  recipient_name: string;
  recipient_phone: string;
  subtotal: string;
  discount_total: string;
  payment_mode: string;
  source: string;
}

export interface Candidate {
  driverId: string;
  name: string;
  distanceKm: number | null;
  etaMinutes: number | null;
  activeOrders: number | null;
  capacity: number | null;
}

export interface Suggestion {
  key: string;
  driverId: string | null;
  driverName: string | null;
  orders: { id: string; orderNo: string }[];
  note: string | null;
}

export interface DispatchBoard {
  unassigned: DeliveryOrder[];
  drivers: { id: string; name: string; status: string | null; orders: DeliveryOrder[] }[];
}

// ---------- map (D2 §2, §5, §6) ----------
export interface GeocodeResult {
  label: string;
  lat: number;
  lng: number;
  area: string | null;
  city: string | null;
}

export interface GeocodeReply {
  results: GeocodeResult[];
  limited: boolean;
}

export interface TrackingLink {
  url: string;
  status: string | null;
  expiresAt: string | null;
}

export interface ProofStatus {
  policy: string;
  satisfied: boolean;
  evidence: string[];
}

export interface Proof {
  id: string;
  kind: string;
  capturedAt: string | null;
  recipientName: string | null;
  fileApi: string | null;
}
