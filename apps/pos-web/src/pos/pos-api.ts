import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  asList,
} from "../qr/qr-api";

import type {
  ApproveResult,
  CashMovement,
  CashSession,
  CloseShiftResult,
  CountResult,
  CounterOrderType,
  CustomerSummary,
  Floor,
  FloorTable,
  Invoice,
  OrderDetail,
  OrderRow,
  OrderTrail,
  PaymentMethod,
  PaymentResult,
  PaymentsReply,
  PinLoginResult,
  Refund,
  RefundMethod,
  ReprintResult,
  Shift,
  ShiftReport,
  SplitShare,
  StaffMember,
  TableStatus,
  TerminalInfo,
  Variance,
  CallNote,
  FavoritesReply,
  QuickNote,
} from "./pos-types";

import {
  returnableFrom,
  type RefundTo,
  type ReturnDisposition,
} from "./returns";

import {
  isNetworkFailure,
  markNetworkDown,
  markNetworkUp,
} from "./offline/sync-store";

/*
 * ==========================================
 * POS API (POS contract parts 1–2, gaps
 * addendum v1.0, CRM completion §5/§13)
 * ==========================================
 *
 * Every request carries this tab's session —
 * the cashier's PIN session or the manager's
 * account — through the shared client.
 * PATCH / DELETE and the writes the contract
 * lists as idempotent send an Idempotency-Key;
 * creates also send client_generated_id.
 */
const IDEMPOTENCY_HEADER = "Idempotency-Key";

export function createIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  /*
   * randomUUID only exists on secure origins;
   * on a plain http LAN address build a v4
   * UUID from getRandomValues.
   */
  const bytes = crypto.getRandomValues(new Uint8Array(16));

  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

const client = () => getApiClient();

/*
 * Every answer says the network is up; no
 * answer says it's down (offline mode).
 */
async function watched<T>(request: () => Promise<T>): Promise<T> {
  try {
    const result = await request();

    markNetworkUp();

    return result;
  } catch (error) {
    if (isNetworkFailure(error)) {
      markNetworkDown();
    } else {
      markNetworkUp();
    }

    throw error;
  }
}

async function get<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  return watched(async () => (await client().get<T>(path, { params })).data);
}

interface SendOptions {
  /*
   * Same key on a retry after a network
   * failure; a new one per operation.
   */
  key?: string;
  idempotent?: boolean;
}

async function send<T>(method: "post" | "put" | "patch" | "delete", path: string, body?: unknown, options: SendOptions = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const needsKey = options.key || options.idempotent || method === "patch" || method === "delete";

  if (needsKey) {
    headers[IDEMPOTENCY_HEADER] = options.key ?? createIdempotencyKey();
  }

  if (method === "delete") {
    return watched(async () => (await client().delete<T>(path, { headers, data: body })).data);
  }

  return watched(async () => (await client()[method]<T>(path, body ?? {}, { headers })).data);
}

/*
 * ------------------------------------------
 * Terminal + PIN (§1) — X-Device-Token, no
 * cashier session yet.
 * ------------------------------------------
 */
export async function pinLogin(deviceToken: string, pin: string, userId?: string): Promise<PinLoginResult> {
  const { data } = await client().post<PinLoginResult>("/pos/auth/pin-login", userId ? { pin, user_id: userId } : { pin }, { headers: { "X-Device-Token": deviceToken } });

  return data;
}

/*
 * Checks a manager PIN only (no token back).
 * Never call it with a remote code: the code
 * would be used up (§1.2).
 */
export async function approvePin(deviceToken: string, pin: string, permission: string): Promise<ApproveResult> {
  const { data } = await client().post<ApproveResult>("/pos/auth/approve", { pin, permission }, { headers: { "X-Device-Token": deviceToken } });

  return data;
}

/*
 * Registers this device (needs
 * pos.terminal.manage on the branch). The
 * reply's device_token is shown only once: the
 * caller stores it right away.
 */
export const registerTerminal = (body: { branch_id: string; name: string }) => send<TerminalInfo & { device_token: string; status?: string }>("post", "/pos/terminals", body);

export const listTerminals = async (branchId: string) =>
  asList<TerminalInfo & { status: string }>(await get<unknown>("/pos/terminals", { branch_id: branchId, status: "active", limit: 100 })).filter((row) => row.status !== "revoked");

/*
 * ------------------------------------------
 * Work periods (§2, addendum §8–§9)
 * ------------------------------------------
 */
export const listOpenShifts = async (branchId: string) => asList<Shift>(await get<unknown>("/work-periods", { branch_id: branchId, status: "open", limit: 100 }));

export const getShift = (shiftId: string) => get<Shift>(`/work-periods/${shiftId}`);

export const openShift = (terminalId: string) => send<Shift>("post", "/work-periods", { terminal_id: terminalId, client_generated_id: createIdempotencyKey() }, { idempotent: true });

export const openCashSession = (shiftId: string, openingFloat: number) =>
  send<CashSession>("post", `/work-periods/${shiftId}/cash-sessions`, { opening_float: openingFloat, client_generated_id: createIdempotencyKey() }, { idempotent: true });

export const getCashSession = (sessionId: string) => get<CashSession>(`/work-periods/cash-sessions/${sessionId}`);

export const addCashMovement = (sessionId: string, body: { movement_type: "cash_in" | "cash_out"; amount: number; reason_code: string; reason_note?: string }) =>
  send<CashMovement>("post", `/work-periods/cash-sessions/${sessionId}/cash-movements`, { ...body, client_generated_id: createIdempotencyKey() }, { idempotent: true });

export const approveCashMovement = (id: string) => send<CashMovement>("post", `/work-periods/cash-movements/${id}/actions/approve`);

export const rejectCashMovement = (id: string, reason: string) => send<CashMovement>("post", `/work-periods/cash-movements/${id}/actions/reject`, { reason });

export const countDrawer = (sessionId: string, breakdown: { denomination: number; count: number }[]) =>
  send<CountResult>("post", `/work-periods/cash-sessions/${sessionId}/counts`, { denomination_breakdown: breakdown, client_generated_id: createIdempotencyKey() }, { idempotent: true });

export const getVariance = (sessionId: string) => get<Variance>(`/work-periods/cash-sessions/${sessionId}/variance`);

export const approveVariance = (sessionId: string, note: string) => send<Variance>("post", `/work-periods/cash-sessions/${sessionId}/variance/actions/approve`, { resolution_note: note }, { idempotent: true });

export const getXReport = (shiftId: string) => get<ShiftReport>(`/work-periods/${shiftId}/reports/x`);

export const getZReport = (shiftId: string) => get<ShiftReport>(`/work-periods/${shiftId}/reports/z`);

/*
 * B15: ready-to-print HTML; needs the token,
 * so it is fetched, never linked.
 */
export async function getZReportHtml(shiftId: string): Promise<string> {
  const { data } = await client().get<string>(`/work-periods/${shiftId}/reports/z/print`, {
    headers: { Accept: "text/html" },
    responseType: "text",
    transformResponse: (raw: unknown) => raw,
  });

  return String(data);
}

export const closeShift = (shiftId: string) => send<CloseShiftResult>("post", `/work-periods/${shiftId}/actions/close`, undefined, { idempotent: true });

export const openDrawerNoSale = (terminalId: string, reason: string) => send<{ id: string; opened_at: string }>("post", "/pos/drawer/no-sale", { terminal_id: terminalId, reason });

/*
 * ------------------------------------------
 * Floor (§3)
 * ------------------------------------------
 */
export const getFloor = (branchId: string) => get<Floor>("/pos/tables/floor", { branch_id: branchId });

export const setTableStatus = (tableId: string, status: Exclude<TableStatus, "occupied">) => send<FloorTable>("put", `/pos/tables/${tableId}/status`, { status });

export const mergeTables = (primaryId: string, tableIds: string[]) => send<unknown>("post", "/pos/tables/merge", { primary_table_id: primaryId, table_ids: tableIds });

export const unmergeTable = (tableId: string) => send<unknown>("post", `/pos/tables/${tableId}/unmerge`);

/*
 * ------------------------------------------
 * Menu (§3: GET /menu/branch-menu, channel =
 * the order type)
 * ------------------------------------------
 */
export const getBranchMenu = (branchId: string, channel: string) => get<BranchMenuDto>("/menu/branch-menu", { branch_id: branchId, channel, include_unavailable: true });

/*
 * ------------------------------------------
 * Orders (§4)
 * ------------------------------------------
 */
export const listOrders = async (branchId: string) => asList<OrderRow>(await get<unknown>("/pos/orders", { branch_id: branchId, limit: 200 }));

export const getOrder = (orderId: string) => get<OrderDetail>(`/pos/orders/${orderId}`);

export interface NewOrder {
  terminal_id: string;
  order_type: CounterOrderType;
  table_id?: string;
  guests?: number;
  customer_id?: string;

  /*
   * X1: confirm a reservation coming up on the
   * table (after POS_TABLE_RESERVED), or seat
   * that reservation (needs table_id).
   */
  acknowledge_table_hold?: boolean;
  reservation_id?: string;
}

/*
 * X1: the answer may carry `table_hold` (a
 * reservation soon on this table) and
 * `customer_warning` (blocked customer, warn
 * mode).
 */
export type OrderWithWarnings = OrderDetail & { table_hold?: unknown; customer_warning?: unknown };

export const createOrder = (body: NewOrder, key: string) => send<OrderWithWarnings>("post", "/pos/orders", { ...body, client_generated_id: key }, { key });

export const updateOrder = (orderId: string, body: { customer_id?: string; guests?: number; notes?: string }) => send<OrderWithWarnings>("patch", `/pos/orders/${orderId}`, body);

export interface NewLine {
  item_id: string;
  quantity: number;
  modifiers?: { group_id: string; option_id: string }[];
  open_price?: number;
  course?: number;
  notes?: string;
}

export const addLine = (orderId: string, body: NewLine) => send<OrderDetail>("post", `/pos/orders/${orderId}/lines`, body, { idempotent: true });

export const updateLine = (orderId: string, lineId: string, body: { quantity?: number; course?: number; notes?: string }) => send<OrderDetail>("patch", `/pos/orders/${orderId}/lines/${lineId}`, body);

export const removeLine = (orderId: string, lineId: string, reason?: string) => send<OrderDetail>("delete", `/pos/orders/${orderId}/lines/${lineId}`, reason ? { reason } : undefined);

export const confirmOrder = (orderId: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/confirm`);

export const parkOrder = (orderId: string, reason?: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/park`, reason ? { reason } : {});

export const resumeOrder = (orderId: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/resume`);

export const cancelOrder = (orderId: string, reason: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/cancel`, { reason });

/*
 * W2 §6: `course` sends that course only;
 * `line_ids` sends those lines (held ones
 * too). Nothing = every pending, not-held line.
 */
export const sendToKitchen = (orderId: string, scope: { course?: number; line_ids?: string[] } = {}) =>
  send<OrderDetail & { send?: { batch: number; without_recipe: string[] } }>("post", `/pos/orders/${orderId}/actions/send`, scope, { idempotent: true });

export const closeOrder = (orderId: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/close`);

/*
 * Addendum §1: no idempotency; the server
 * decides whether undo is still allowed.
 */
export const undoLast = (orderId: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/undo`);

export const lockOrder = (orderId: string) => send<{ order_id: string; locked_by: string; lock_expires_at: string }>("post", `/pos/orders/${orderId}/lock`);

export const heartbeatOrder = (orderId: string) => send<{ order_id: string; lock_expires_at: string }>("post", `/pos/orders/${orderId}/lock/heartbeat`);

export const unlockOrder = (orderId: string) => send<{ released: boolean }>("delete", `/pos/orders/${orderId}/lock`);

export interface Approval {
  approver_pin: string;
  approver_user_id?: string;
}

export const addDiscount = (orderId: string, body: { line_id?: string; kind: "percent" | "amount"; value: number; reason?: string }, approval?: Approval) =>
  send<OrderDetail>("post", `/pos/orders/${orderId}/discounts`, { ...body, ...approval });

export const addComp = (orderId: string, body: { line_id?: string; reason_code: string; reason: string }, approval?: Approval) => send<OrderDetail>("post", `/pos/orders/${orderId}/comps`, { ...body, ...approval });

export const removeDiscount = (orderId: string, discountId: string) => send<OrderDetail>("delete", `/pos/orders/${orderId}/discounts/${discountId}`);

export type Disposition = "returned" | "waste";

export const voidLine = (orderId: string, lineId: string, body: { reason_code: string; reason: string; quantity?: number; disposition?: Disposition }, approval?: Approval) =>
  send<OrderDetail>("post", `/pos/orders/${orderId}/lines/${lineId}/actions/void`, { ...body, ...approval }, { idempotent: true });

export const getTrail = (orderId: string) => get<OrderTrail>(`/pos/orders/${orderId}/trail`);

export const listCallNotes = async (orderId: string) => asList<CallNote>(await get<unknown>(`/pos/orders/${orderId}/notes`));

export const addCallNote = async (orderId: string, text: string) => asList<CallNote>(await send<unknown>("post", `/pos/orders/${orderId}/notes`, { text }));

/*
 * ------------------------------------------
 * Payments (§6, addendum §3–§4, CRM §5)
 * ------------------------------------------
 */
export const listPayments = (orderId: string) => get<PaymentsReply>(`/pos/orders/${orderId}/payments`);

export interface NewPayment {
  terminal_id: string;
  method: PaymentMethod;
  amount: number;
  tip_amount?: number;
  tip_user_id?: string;
  reference?: string;
  customer_id?: string;
  cheque_no?: string;
  bank_name?: string;
  due_date?: string;
  drawer_name?: string;
  share_id?: string;
}

/*
 * `key` doubles as client_generated_id: a
 * retry after a lost answer is not charged
 * twice.
 */
export const payOrder = (orderId: string, body: NewPayment, key: string, approval?: Approval) =>
  send<PaymentResult>("post", `/pos/orders/${orderId}/payments`, { ...body, client_generated_id: key, ...(approval ? { approver_pin: approval.approver_pin } : {}) }, { key });

export const reversePayment = (orderId: string, paymentId: string, body: { terminal_id: string; reason: string }, approval?: Approval) =>
  send<OrderDetail>("post", `/pos/orders/${orderId}/payments/${paymentId}/actions/reverse`, { ...body, ...(approval ? { approver_pin: approval.approver_pin } : {}) });

export const previewSplitEqual = (orderId: string, parts: number) => get<{ order_id: string; total: string; parts: { part_no: number; amount: string }[] }>(`/pos/orders/${orderId}/split-equal`, { parts });

export const createShares = async (orderId: string, parts: number) => asList<SplitShare>(await send<unknown>("post", `/pos/orders/${orderId}/split-equal/actions/create`, { parts }));

export const listShares = async (orderId: string) => asList<SplitShare>(await get<unknown>(`/pos/orders/${orderId}/split-equal/shares`));

export const splitByItems = (orderId: string, parts: { label: string; lines: { line_id: string; quantity?: number }[] }[]) =>
  send<{ parent: OrderDetail; parts: OrderDetail[] }>("post", `/pos/orders/${orderId}/actions/split`, { parts });

/*
 * ------------------------------------------
 * After the sale (§8)
 * ------------------------------------------
 */
export const transferOrder = (orderId: string, body: { table_id?: string | null; responsible_user_id?: string }) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/transfer`, body);

export const moveLines = (orderId: string, targetOrderId: string, lineIds: string[]) =>
  send<OrderDetail>("post", `/pos/orders/${orderId}/actions/move-lines`, { target_order_id: targetOrderId, line_ids: lineIds });

export const mergeOrders = (orderId: string, sourceOrderId: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/merge`, { source_order_id: sourceOrderId });

export const getOrderInvoice = (orderId: string) => get<Invoice>(`/pos/orders/${orderId}/invoice`);

export const reprintInvoice = (invoiceId: string, terminalId: string) => send<ReprintResult>("post", `/pos/invoices/${invoiceId}/reprints`, { terminal_id: terminalId });

export interface NewRefund {
  terminal_id: string;
  method: RefundMethod;
  lines?: { line_id: string; quantity: number }[];
  amount?: number;
  reason_code: string;
  reason?: string;
  reference?: string;
}

export const refundOrder = (orderId: string, body: NewRefund, key: string, approval?: Approval) =>
  send<Refund>("post", `/pos/orders/${orderId}/refunds`, { ...body, client_generated_id: key, ...(approval ? { approver_pin: approval.approver_pin } : {}) }, { key });

export const listRefunds = (orderId: string) => get<{ items: Refund[]; refunded_total: string }>(`/pos/orders/${orderId}/refunds`);

/*
 * N4 RET: returns — what can still go back,
 * then the return itself (money out of the
 * drawer, stock back or booked as waste).
 */
export const getReturnable = async (orderId: string) => returnableFrom(await get<unknown>(`/pos/orders/${orderId}/returnable`));

export interface NewReturn {
  terminal_id: string;
  refund_to: RefundTo;
  lines?: { line_id: string; quantity: number; disposition?: ReturnDisposition }[];
  amount?: number;
  default_disposition?: ReturnDisposition;
  reason_code: string;
  reason?: string;
  reference?: string;
}

export const returnOrder = (orderId: string, body: NewReturn, key: string, approval?: Approval) =>
  send<Refund & { return_effects?: unknown; refund_method?: string; refund_to?: string; split_refunds?: unknown; tender_restore?: unknown }>("post", `/pos/orders/${orderId}/returns`, { ...body, client_generated_id: key, ...(approval ? { approver_pin: approval.approver_pin } : {}) }, { key });

/*
 * N4 RTG §2.2: the order's rating link (made
 * by the server within a minute of payment).
 */
export interface RatingLink {
  order_id: string;
  token: string;
  url: string;
  qr_payload_url: string;
  expires_at: string | null;
  expired: boolean;
  used: boolean;
}

export const getRatingLink = (orderId: string) => get<RatingLink>(`/ratings/orders/${orderId}/link`);

export const createRatingLink = (orderId: string, renew = false) => send<RatingLink>("post", "/ratings/links", { order_id: orderId, ...(renew ? { renew: true } : {}) }, { idempotent: true });

export interface StaffRating {
  order_id: string;
  overall: number;
  food?: number;
  service?: number;
  ambiance?: number;
  waiter?: number;
  comment?: string;
  customer_id?: string;
}

export const recordRating = (body: StaffRating, key: string) => send<{ rating_id?: string; id?: string }>("post", "/ratings", body, { key });

/*
 * ------------------------------------------
 * Customers (CRM) — the reply shape isn't in
 * the POS contract, so read it defensively.
 * ------------------------------------------
 */
function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function allergyNames(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((entry) => {
    if (typeof entry === "string") {
      return [entry];
    }

    const box = (entry ?? {}) as Record<string, unknown>;
    const name = text(box.value) ?? text(box.name) ?? text(box.allergen) ?? text(box.label) ?? text(box.code);

    return name ? [name] : [];
  });
}

export function toCustomer(raw: unknown): CustomerSummary | null {
  const box = (raw ?? {}) as Record<string, unknown>;
  const id = text(box.id);

  if (!id) {
    return null;
  }

  const first = text(box.first_name);
  const last = text(box.last_name);
  const vip = (box.vip_tier ?? box.vip) as Record<string, unknown> | string | null | undefined;

  return {
    id,
    name: text(box.full_name) ?? text(box.name) ?? text(box.display_name) ?? ([first, last].filter(Boolean).join(" ") || text(box.phone) || ""),
    phone: text(box.phone) ?? text(box.phone_number),
    isBlacklisted: box.is_blacklisted === true,
    blacklistReason: text(box.blacklist_reason),
    allergies: allergyNames(box.allergies ?? box.allergens),
    // CRM C2 §3: severe or life-threatening allergy → red banner
    allergyAlert: box.allergy_alert === true,
    vipTier: typeof vip === "string" ? text(vip) : (text(vip?.tier_name) ?? text(vip?.name) ?? text(box.vip_tier_name)),
  };
}

/*
 * A phone number → lookup first; anything
 * else (or no hit) → the list search.
 */
export async function searchCustomers(query: string): Promise<CustomerSummary[]> {
  const term = query.trim();
  const found: CustomerSummary[] = [];

  if (/^[+\d][\d\s-]{5,}$/.test(term)) {
    try {
      const data = await get<unknown>("/customers/lookup", { phone: term.replace(/[\s-]/g, "") });
      const list = Array.isArray(data) || (data && typeof data === "object" && !("id" in data)) ? asList<unknown>(data) : [data];

      found.push(...list.map(toCustomer).filter((row): row is CustomerSummary => row !== null));
    } catch {
      // no hit by phone → try the search below
    }
  }

  if (!found.length) {
    /*
     * CRM C2 §3: the search param is `q`; the list
     * still returns anonymized / merged profiles
     * (gap 10), which can't be attached.
     */
    const data = await get<unknown>("/customers", { q: term, limit: 20 });
    const active = asList<Record<string, unknown>>(data).filter((row) => !row?.anonymized_at && !row?.merged_into);

    found.push(...active.map(toCustomer).filter((row): row is CustomerSummary => row !== null));
  }

  return found;
}

export const getCustomer = async (customerId: string) => toCustomer(await get<unknown>(`/customers/${customerId}`));

/*
 * Staff to hand an order to. Not part of the
 * POS contract (/security/users needs
 * sec.user.view): an empty list when not
 * allowed.
 */
export async function listStaff(): Promise<StaffMember[]> {
  try {
    const data = await get<unknown>("/security/users", { status: "active", limit: 100 });

    return asList<Record<string, unknown>>(data).flatMap((row) => {
      const id = text(row.id);
      const name = text(row.full_name) ?? text(row.username);

      return id && name ? [{ id, name }] : [];
    });
  } catch {
    return [];
  }
}

/*
 * ------------------------------------------
 * W2 — line changes after adding (§1–§3)
 * ------------------------------------------
 *
 * A sent line needs a reason and a manager
 * (VOID_APPROVAL_REQUIRED → the approval
 * dialog sends the same request again).
 */
export interface ModifierPick {
  group_id: string;
  option_id: string;
}

export const editLineModifiers = (orderId: string, lineId: string, body: { modifiers: ModifierPick[]; reason?: string }, approval?: Approval) =>
  send<OrderDetail & { modifiers_edit?: { sent_line: boolean } }>("put", `/pos/orders/${orderId}/lines/${lineId}/modifiers`, { ...body, ...approval });

export interface SwapBody {
  item_id: string;
  quantity?: number;
  modifiers?: ModifierPick[];
  open_price?: number;
  reason: string;
  reason_code?: string;
  disposition?: Disposition;
}

export const swapLine = (orderId: string, lineId: string, body: SwapBody, approval?: Approval) =>
  send<OrderDetail & { swap?: { old_line_id: string; new_line_id: string; sent_line: boolean; disposition: Disposition | null } }>("post", `/pos/orders/${orderId}/lines/${lineId}/actions/swap`, { ...body, ...approval });

export const duplicateLine = (orderId: string, lineId: string, quantity?: number, key?: string) =>
  send<OrderDetail & { duplicate?: { new_line_id: string } }>("post", `/pos/orders/${orderId}/lines/${lineId}/actions/duplicate`, quantity ? { quantity } : {}, { key, idempotent: true });

export interface CopyResult {
  copied: number;
  skipped: { name: string; code: string }[];
}

export const copyFromOrder = (orderId: string, sourceId: string, includeNotes: boolean) =>
  send<OrderDetail & { copy?: CopyResult }>("post", `/pos/orders/${orderId}/actions/copy-from/${sourceId}`, { include_notes: includeNotes });

/*
 * ------------------------------------------
 * W2 §6 — hold and fire
 * ------------------------------------------
 *
 * No time = fire by hand. `fire_at` (ISO) or
 * `minutes` (1..720), never both.
 */
export type HoldWhen = { fire_at: string } | { minutes: number } | Record<string, never>;

export const holdLine = (orderId: string, lineId: string, when: HoldWhen, key?: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/lines/${lineId}/actions/hold`, when, { key });

export const releaseLine = (orderId: string, lineId: string, key?: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/lines/${lineId}/actions/release`, {}, { key });

export const fireLine = (orderId: string, lineId: string) => send<OrderDetail>("post", `/pos/orders/${orderId}/lines/${lineId}/actions/fire`, {}, { idempotent: true });

export const holdCourse = (orderId: string, course: number, when: HoldWhen) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/hold-course`, { course, ...when });

export const fireCourse = (orderId: string, course: number) => send<OrderDetail>("post", `/pos/orders/${orderId}/actions/fire-course`, { course }, { idempotent: true });

/*
 * ------------------------------------------
 * W2 §7–§9 — quick notes, favorites, PLU
 * ------------------------------------------
 */
export const listQuickNotes = async (branchId: string) => asList<QuickNote>(await get<unknown>("/pos/quick-notes", { branch_id: branchId })).filter((row) => row.is_active !== false);

export const getFavorites = (branchId: string, channel: string) => get<FavoritesReply>("/pos/menu/favorites", { branch_id: branchId, channel });

export const pinFavorite = (branchId: string, itemId: string) => send<unknown>("post", "/pos/menu/favorites", { branch_id: branchId, item_id: itemId });

export const unpinFavorite = (branchId: string, itemId: string) => send<unknown>("delete", `/pos/menu/favorites/${itemId}?branch_id=${encodeURIComponent(branchId)}`);

export const lookupPlu = (branchId: string, channel: string, code: string) => get<{ code: string; item: { id: string; name?: string } }>(`/pos/menu/plu/${encodeURIComponent(code)}`, { branch_id: branchId, channel });

/*
 * ------------------------------------------
 * Online orders (C1 DRC) at the POS
 * ------------------------------------------
 * GET /direct/orders (drc.order.view) and
 * /reject; /accept is proposed (the dev gateway
 * mocks it): the POS order this cashier made for
 * it, so the server stops pushing it.
 */
export const listDirectOrders = (branchId: string) => get<unknown>("/direct/orders", { branch_id: branchId, page: 1, limit: 50 });

export const getDirectOrder = (orderId: string) => get<unknown>(`/direct/orders/${orderId}`);

export const linkDirectOrder = (orderId: string, body: { pos_order_id: string; terminal_id: string }) => send<unknown>("post", `/direct/orders/${orderId}/accept`, body, { idempotent: true });

export const rejectDirectOrder = (orderId: string, reason: string) => send<unknown>("post", `/direct/orders/${orderId}/reject`, reason ? { reason } : {});

/*
 * C1 DRC §9: the day's table bookings for the
 * host desk (drc.reservation.manage).
 */
export const listReservations = (branchId: string, date: string) => get<unknown>("/direct/reservations", { branch_id: branchId, date });
