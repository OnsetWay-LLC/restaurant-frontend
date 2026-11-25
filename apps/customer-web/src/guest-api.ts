import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  createDefaultBranding,
  mapBranding,
  type CartState,
  type MenuBranding,
  type MenuBrandingVersionDto,
  type MenuT,
} from "@onsetway/menu-renderer";

import {
  brandingDto,
  draftLines,
  KIOSK_TOKEN_KEY,
  readCatalog,
  readKioskOrder,
  readPublicMenu,
  readSlots,
  type KioskOrder,
  type KioskPayment,
  type MenuSource,
  type PublicMenu,
  type ServiceCatalog,
  type Slot,
  readBookingRules,
  type BookingRules,
} from "./guest-logic";

import {
  readKioskReceipt,
  type KioskReceipt,
} from "./kiosk-logic";

import {
  readSubmitReply,
  type PickupKind,
  type TrackerStatus,
} from "./order-progress-logic";

import {
  browserStore,
  createDirectSession,
} from "./direct-session";

import type {
  TableBatch,
  TableBatchItem,
} from "./table-pager-logic";

export {
  brandingDto,
  draftLines,
  readPublicMenu,
};

export type {
  KioskOrder,
  PublicMenu,
};

/*
 * ==========================================
 * GUEST CALLS — QR v1.0 §1, Q1 v1.0 (empty
 * table, public menu, kiosk), C1 DRC §8–§9,
 * X1 §5 (table reserved soon)
 * ==========================================
 *
 * Table QR and menu: public, no token; the guest
 * is known by the session token in the path and
 * a device id kept in this browser. Kiosk: the
 * device token header. Booking: a guest session
 * (Bearer drc_…).
 */
export type TableQrMode = "menu_and_call" | "order";

export type OrderStart = "after_waiter_opens" | "anytime";

export interface TableSession {
  session_token: string;
  table: { code: string };
  branch_id: string;
  order_mode: "assisted" | "direct";
  allow_phone_entry: boolean;

  /*
   * Q1 §1: a table without an open order still
   * gets calls and the menu; ordering waits.
   */
  can_order?: boolean;

  /*
   * What the owner lets the table QR do
   * (docs/backend-requests/table-qr-mode-2026-11-19.md):
   * menu_and_call = waiter calls + the menu to
   * look at (can_order false); order = ordering
   * too, right away (anytime) or once the
   * waiter opens the table. Missing = order,
   * after the waiter opens it.
   */
  table_qr_mode?: TableQrMode;
  order_start?: OrderStart | null;
  restaurant_name?: string | null;
  branding?: MenuBrandingVersionDto | null;

  /*
   * X1 §5: an empty table booked soon.
   */
  reserved_soon?: boolean;
  reserved_from?: string | null;
}

export type RequestType = "call_waiter" | "order_more" | "bill" | "need_service" | "help_complaint";
export type ServiceKind = "water" | "napkins" | "other";

export interface ServiceRequest {
  id: string;
  type: RequestType;
  sub_type: ServiceKind | null;
  note: string | null;
  status: "pending" | "acknowledged" | "resolved" | "cancelled";
  press_count: number;
  repeated?: boolean;
}

/*
 * An open call from the service panel (C1 §8),
 * with what was asked for.
 */
export interface ServiceCall {
  id: string;
  type: string;
  status: ServiceRequest["status"];
  note: string | null;
  lines: { code: string; names: Record<string, string>; icon_key: string | null; quantity: number }[];
  created_at: string;
  acknowledged_at: string | null;
  answered_by: string | null;
}

export interface KioskSetup extends PublicMenu {
  currency_code: string;
  payments: KioskPayment[];
  card_available: boolean;
  idle_seconds: number;

  /*
   * Start screen texts per language (not in Q1
   * yet — empty until the server sends them).
   */
  kiosk_welcome_text: Record<string, string>;
  kiosk_start_label: Record<string, string>;

  /*
   * The kiosk's receipt printer and its layout
   * (proposed printer-setup-2026-11-23 §5);
   * null = the kiosk prints its default ticket
   * from the browser, as before.
   */
  receipt: KioskReceipt | null;
}

const localizedTexts = (value: unknown, max: number): Record<string, string> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([language, text]) => (typeof text === "string" && text.trim() ? [[language, text.trim().slice(0, max)]] : [])),
  );
};

const DEVICE_KEY = "onsetway:guest:device";

/*
 * One id per browser (^[A-Za-z0-9_-]{8,64}$):
 * the draft's lines belong to the phone that
 * added them.
 */
export function deviceId(): string {
  try {
    const kept = localStorage.getItem(DEVICE_KEY);

    if (kept && /^[A-Za-z0-9_-]{8,64}$/.test(kept)) return kept;

    const made = (crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`).replace(/[^A-Za-z0-9_-]/g, "");

    localStorage.setItem(DEVICE_KEY, made);

    return made;
  } catch {
    return "guest-device-0001";
  }
}

/*
 * The server's code for a failed call (e.g.
 * QR_SESSION_EXPIRED), or null.
 */
export function errorCode(error: unknown): string | null {
  return toApiError(error).code ?? null;
}

const GUEST_CODES = [
  "QR_TABLE_NOT_FOUND",
  "QR_DISABLED",
  "QR_TABLE_NOT_OCCUPIED",
  "QR_ORDERING_DISABLED",
  "QR_RATE_LIMITED",
  "QR_SESSION_EXPIRED",
  "QR_DRAFT_EMPTY",
  "QR_DRAFT_FULL",
  "QR_TOO_MANY_PENDING",
  "QR_ITEM_OPEN_PRICE",
  "QR_ITEM_NOT_FOUND",
  "POS_ITEM_UNAVAILABLE",
  "POS_ITEM_NOT_SOLD",
  "POS_ITEM_NO_PRICE",
  "POS_MODIFIER_INVALID",
  "POS_MODIFIER_DUPLICATE",
  "POS_MODIFIER_COUNT",
  "BRANCH_NOT_FOUND",
  "DRC_ONLINE_DISABLED",
  "KIOSK_DEVICE_INVALID",
  "KIOSK_CART_EMPTY",
  "KIOSK_PAYMENT_METHOD_NOT_ALLOWED",
  "KIOSK_PAYMENT_UNAVAILABLE",
  "KIOSK_NOT_CONFIGURED",
  "KIOSK_ORDER_NOT_FOUND",
  "KIOSK_ORDER_NOT_CANCELLABLE",
  "KIOSK_ORDER_NOT_RETRYABLE",
  "KIOSK_RETRY_LIMIT",
  "KIOSK_ORDER_NO_TOTAL",
  "POS_NO_OPEN_SHIFT",
  "POS_NO_OPEN_CASH_SESSION",
  "DRC_SERVICE_EMPTY",
  "DRC_SERVICE_ITEM_NOT_FOUND",
  "DRC_RESERVATIONS_DISABLED",
  "DRC_PARTY_TOO_LARGE",
  "DRC_SLOT_INVALID",
  "DRC_SLOT_FULL",
  "DRC_RESERVATION_NOT_FOUND",
  "DRC_RESERVATION_NOT_CANCELLABLE",
  "DRC_RATE_LIMITED",
  "DRC_SESSION_EXPIRED",
  "DRC_UNAUTHENTICATED",
  "DRC_CUSTOMER_BLOCKED",
  "CRM_INVALID_PHONE",
];

/*
 * A failed call, said for a guest. Unknown
 * codes get the general line.
 */
/*
 * QR_DISABLED comes with the server's `reason`
 * (QR v1.0 §0); a known one gets its own line.
 */
const QR_DISABLED_REASONS: Record<string, string> = {
  hall_screen_only: "guestErrors.QR_DISABLED_HALL_SCREEN_ONLY",
};

export function disabledReason(error: unknown): string | null {
  const data = toApiError(error).data as Record<string, unknown>;
  const details = data.details && typeof data.details === "object" ? (data.details as Record<string, unknown>) : {};
  const reason = data.reason ?? details.reason;

  return typeof reason === "string" && reason ? reason : null;
}

export function guestError(t: MenuT, error: unknown): string {
  const code = errorCode(error);

  if (code === "QR_DISABLED") {
    const key = QR_DISABLED_REASONS[disabledReason(error) ?? ""];

    if (key) return t(key);
  }

  return t(code && GUEST_CODES.includes(code) ? `guestErrors.${code}` : "guestErrors.general");
}

export function brandingOf(value: unknown): MenuBranding {
  const dto = brandingDto(value);

  try {
    return dto ? mapBranding(dto) : createDefaultBranding();
  } catch {
    return createDefaultBranding();
  }
}

type Headers = Record<string, string>;

const get = async <T>(path: string, params?: Record<string, unknown>, headers?: Headers) => (await getApiClient().get<T>(path, { params, headers })).data;
const post = async <T>(path: string, body: unknown = {}, headers?: Headers) => (await getApiClient().post<T>(path, body, { headers })).data;

// ---------- table QR (QR §1, Q1 §1) ----------
export const openTable = (token: string) => get<TableSession>(`/public/qr/t/${encodeURIComponent(token)}/session`);
const s = (session: string) => `/public/qr/s/${encodeURIComponent(session)}`;
/*
 * The session's state (QR §1.1 + Q1 §1): only
 * `can_order` and the table QR mode are read
 * here.
 */
export const tableState = (session: string) => get<Pick<TableSession, "can_order" | "table_qr_mode" | "order_start">>(s(session));
/*
 * The table's menu; it carries the branding too
 * (used when the session has none).
 */
/*
 * The table's sent orders (QR §1.1: GET
 * /public/qr/s/:session → sent_drafts[]):
 * submitted → with the waiter, converted → the
 * waiter sent it on, rejected → refused. Lets a
 * guest who left come back and follow it.
 */
/*
 * One order the table sent (`sent_drafts[]`):
 * the draft, plus the kitchen's progress when
 * the server tracks it (all optional; see
 * docs/backend-requests/pager-order-ready-2026-11-19.md).
 */
export interface SentTableOrder extends TableBatch {
  tracker_token?: string | null;
}

export const tableOrders = async (session: string): Promise<SentTableOrder[]> => {
  const data = await get<{ sent_drafts?: unknown }>(s(session));
  const rows = data && Array.isArray(data.sent_drafts) ? (data.sent_drafts as SentTableOrder[]) : [];

  return rows.filter((row) => row && typeof row.id === "string");
};
export const tableMenu = async (session: string) => readPublicMenu(await get<unknown>(`${s(session)}/menu`));
export const myRequests = async (session: string): Promise<ServiceRequest[]> => {
  const data = await get<unknown>(`${s(session)}/requests`);
  const inner = data && typeof data === "object" && !Array.isArray(data) ? (data as { items?: unknown; requests?: unknown }).items ?? (data as { requests?: unknown }).requests : data;

  return Array.isArray(inner) ? (inner as ServiceRequest[]) : [];
};
export const sendRequest = (session: string, body: { type: RequestType; sub_type?: ServiceKind; note?: string }) => post<ServiceRequest>(`${s(session)}/requests`, { ...body, device_id: deviceId() });
export const cancelRequest = async (session: string, id: string) => (await getApiClient().delete<ServiceRequest>(`${s(session)}/requests/${id}`)).data;

/*
 * The reply may carry the order's tracker token
 * and number (the pager) — the server doesn't
 * send them yet, so both are null for now.
 */
export async function sendTableOrder(session: string, cart: CartState, note: string): Promise<{ trackerToken: string | null; orderNo: string | null }> {
  const device = deviceId();

  for (const line of draftLines(cart)) await post(`${s(session)}/draft/items`, { device_id: device, ...line });

  return readSubmitReply(await post<unknown>(`${s(session)}/draft/submit`, { device_id: device, ...(note ? { note } : {}) }));
}

// ---------- service panel (C1 §8) ----------
export const serviceCatalog = async (session: string): Promise<ServiceCatalog> => readCatalog(await get<unknown>(`${s(session)}/service-catalog`));
export const serviceCalls = async (session: string): Promise<ServiceCall[]> => {
  const data = await get<unknown>(`${s(session)}/service-calls`);
  const list = Array.isArray(data) ? data : Array.isArray((data as { calls?: unknown })?.calls) ? (data as { calls: unknown[] }).calls : [];

  return (list as ServiceCall[]).map((call) => ({ ...call, lines: Array.isArray(call.lines) ? call.lines : [] }));
};
export const sendServiceCall = (session: string, body: { items?: { catalog_id: string; quantity: number }[]; call_waiter?: boolean; note?: string }) =>
  post<{ created: { request_id: string; type: string; repeated: boolean }[] }>(`${s(session)}/service-calls`, { ...body, device_id: deviceId() });
export const cancelServiceCall = async (session: string, id: string) => (await getApiClient().delete(`${s(session)}/service-calls/${id}`)).data;

// ---------- menu only (Q1 §3) ----------
export const publicMenu = async (branchCode: string, src: MenuSource | null) =>
  readPublicMenu(await get<unknown>(`/public/menu/${encodeURIComponent(branchCode)}`, { channel: "qr_order", ...(src ? { src } : {}) }));

// ---------- kiosk (Q1 §4, device token) ----------
export function keptKioskToken(): string | null {
  try {
    return localStorage.getItem(KIOSK_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function keepKioskToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(KIOSK_TOKEN_KEY, token);
    else localStorage.removeItem(KIOSK_TOKEN_KEY);
  } catch {
    // a kiosk without storage asks for the code on each start
  }
}

const device = (token: string): Headers => ({ "X-Device-Token": token });

export const kioskSetup = async (token: string): Promise<KioskSetup> => {
  const data = await get<Record<string, unknown>>("/public/kiosk/setup", undefined, device(token));
  const base = readPublicMenu(data);
  const cardAvailable = data.card_available !== false;

  return {
    ...base,
    currency_code: String(data.currency_code ?? base.menu.currency_code ?? "JOD"),
    payments: (Array.isArray(data.payments) ? data.payments : ["card"]).filter((value): value is KioskPayment => value === "card" || value === "counter"),
    card_available: cardAvailable,
    idle_seconds: Math.min(600, Math.max(30, Number(data.idle_seconds) || 60)),
    kiosk_welcome_text: localizedTexts(data.kiosk_welcome_text, 80),
    kiosk_start_label: localizedTexts(data.kiosk_start_label, 30),
    receipt: readKioskReceipt(data.receipt),
  };
};
export const kioskOrder = async (token: string, body: Record<string, unknown>, key: string) => readKioskOrder(await post<unknown>("/public/kiosk/orders", body, { ...device(token), "Idempotency-Key": key }));
export const kioskOrderStatus = async (token: string, id: string) => readKioskOrder(await get<unknown>(`/public/kiosk/orders/${id}`, undefined, device(token)));
export const kioskCancel = async (token: string, id: string) => readKioskOrder(await post<unknown>(`/public/kiosk/orders/${id}/cancel`, {}, device(token)));
export const kioskRetry = async (token: string, id: string, payment: KioskPayment) => readKioskOrder(await post<unknown>(`/public/kiosk/orders/${id}/retry-payment`, { payment }, device(token)));

// ---------- order tracker (QR §1.4) ----------
export interface Tracker {
  order_no: string;
  status: TrackerStatus;
  ready_at: string | null;
  vibrate: boolean;
  poll_after_seconds: number;

  /*
   * Pager request: who brings the ready order
   * (a table's waiter, or the counter). Not
   * sent yet — the counter is assumed.
   */
  pickup?: PickupKind | null;

  /*
   * Proposed (kiosk-tracking §tracker fields):
   * the order's dishes with each one's kitchen
   * status, dine-in or takeaway, and when it was
   * placed. All optional — the card shows what
   * comes.
   */
  items?: TableBatchItem[] | null;
  order_type?: "dine_in" | "takeaway" | string | null;
  created_at?: string | null;

  /*
   * Proposed (kiosk-tracking §11): the
   * restaurant's menu look (the same branding
   * object as the public menu) and names, so the
   * page looks like the restaurant's own, like
   * the table's pager.
   */
  branding?: unknown;
  restaurant_name?: string | null;
  branch_code?: string | null;
}

export const trackOrder = (token: string) => get<Tracker>(`/public/qr/o/${encodeURIComponent(token)}`);

// ---------- the direct session (C1 §2): booking and online order ----------
/*
 * One session for this browser, shared by the
 * table booking and the online store.
 */
export const directSession = createDirectSession({
  transport: { post: (path, body, headers) => post(path, body, headers) },
  storage: browserStore,
  deviceId,
});

// ---------- table booking (C1 §9, guest session) ----------
export interface Reservation {
  id: string;
  code: string;
  status: string;
  party_size: number;
  starts_at: string;
  ends_at: string;
}

export const availability = async (branchCode: string, date: string, partySize: number): Promise<{ slots: Slot[]; rules: BookingRules }> => {
  const data = await get<unknown>("/public/direct/reservations/availability", { branch_code: branchCode, date, party_size: partySize });

  return { slots: readSlots(data), rules: readBookingRules(data) };
};

/*
 * An ended session is renewed and the call runs
 * once more (direct-session).
 */
export const book = (body: { branch_code: string; starts_at: string; party_size: number; name?: string; phone?: string; notes?: string }) =>
  directSession.run((headers) => post<Reservation>("/public/direct/reservations", body, headers));

export const cancelBooking = (code: string, phone: string) =>
  directSession.run((headers) => post<Reservation>(`/public/direct/reservations/${encodeURIComponent(code)}/cancel`, phone ? { phone } : {}, headers));
