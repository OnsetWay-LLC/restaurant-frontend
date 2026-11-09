import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  createDefaultBranding,
  mapBranding,
  type BranchMenuDto,
  type CartState,
  type MenuBranding,
  type MenuBrandingVersionDto,
  type MenuT,
} from "@onsetway/menu-renderer";

/*
 * ==========================================
 * GUEST CALLS (QR v1.0 §1 + proposed public
 * menu and kiosk endpoints)
 * ==========================================
 *
 * Public, no token. The guest is known by the
 * session token in the path and a device id
 * kept in this browser.
 */
export interface TableSession {
  session_token: string;
  table: { code: string };
  branch_id: string;
  order_mode: "assisted" | "direct";
  allow_phone_entry: boolean;

  /*
   * Asked of the backend: a table without an
   * open order still gets calls and the menu;
   * ordering waits. Missing = can order.
   */
  can_order?: boolean;
  restaurant_name?: string;
  branding?: MenuBrandingVersionDto | null;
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

export interface PublicMenu {
  branch_code: string;
  branch_name: string;
  restaurant_name: string;
  branding: MenuBrandingVersionDto | null;
  menu: BranchMenuDto;
}

export interface KioskSetup extends PublicMenu {
  payments: ("card" | "counter")[];
  idle_seconds: number;
}

export interface KioskOrder {
  id: string;
  order_no: string;
  status: "awaiting_payment" | "confirmed" | "payment_declined" | "cancelled";
}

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

/*
 * A failed call, said for a guest. Unknown
 * codes get the general line.
 */
export function guestError(t: MenuT, error: unknown): string {
  const code = errorCode(error);
  const known = ["QR_TABLE_NOT_FOUND", "QR_DISABLED", "QR_TABLE_NOT_OCCUPIED", "QR_RATE_LIMITED", "QR_SESSION_EXPIRED", "QR_DRAFT_EMPTY", "QR_DRAFT_FULL", "QR_TOO_MANY_PENDING", "QR_ITEM_OPEN_PRICE", "QR_ITEM_NOT_FOUND", "POS_ITEM_UNAVAILABLE", "POS_ITEM_NOT_SOLD", "POS_ITEM_NO_PRICE"];

  return t(code && known.includes(code) ? `guestErrors.${code}` : "guestErrors.general");
}

/*
 * The restaurant's published design, wherever
 * the reply puts it: a version itself, or
 * { published }, or { branding }. Nothing (or
 * something unreadable) → the default look.
 */
export function brandingDto(value: unknown): MenuBrandingVersionDto | null {
  if (!value || typeof value !== "object") return null;

  const box = value as Record<string, unknown>;

  if (box.published !== undefined) return brandingDto(box.published);
  if (box.branding !== undefined && !("template" in box)) return brandingDto(box.branding);

  return "template" in box || "colors" in box ? (box as unknown as MenuBrandingVersionDto) : null;
}

export function brandingOf(value: unknown): MenuBranding {
  const dto = brandingDto(value);

  try {
    return dto ? mapBranding(dto) : createDefaultBranding();
  } catch {
    return createDefaultBranding();
  }
}

/*
 * A public menu reply: { menu, branding, … } as
 * proposed, or the branch menu itself with the
 * branding and the name beside its categories.
 */
export function readPublicMenu(data: unknown): PublicMenu {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = box.menu && typeof box.menu === "object" ? (box.menu as Record<string, unknown>) : null;
  const menu = (inner ?? box) as unknown as BranchMenuDto;
  const restaurant = box.restaurant && typeof box.restaurant === "object" ? (box.restaurant as Record<string, unknown>) : null;

  return {
    branch_code: String(box.branch_code ?? ""),
    branch_name: String(box.branch_name ?? ""),
    restaurant_name: String(box.restaurant_name ?? restaurant?.name ?? inner?.restaurant_name ?? ""),
    branding: brandingDto(box.branding ?? inner?.branding ?? null),
    menu: { ...menu, categories: Array.isArray(menu.categories) ? menu.categories : [], combos: Array.isArray(menu.combos) ? menu.combos : [], menu_languages: Array.isArray(menu.menu_languages) && menu.menu_languages.length ? menu.menu_languages : ["ar"] },
  };
}

const get = async <T>(path: string) => (await getApiClient().get<T>(path)).data;
const post = async <T>(path: string, body: unknown = {}) => (await getApiClient().post<T>(path, body)).data;

// ---------- table QR (§1) ----------
export const openTable = (token: string) => get<TableSession>(`/public/qr/t/${encodeURIComponent(token)}/session`);
const s = (session: string) => `/public/qr/s/${encodeURIComponent(session)}`;
/*
 * The table's menu; it may carry the branding
 * too (used when the session has none).
 */
export const tableMenu = async (session: string) => readPublicMenu(await get<unknown>(`${s(session)}/menu`));
export const myRequests = async (session: string): Promise<ServiceRequest[]> => {
  const data = await get<unknown>(`${s(session)}/requests`);
  const inner = data && typeof data === "object" && !Array.isArray(data) ? (data as { items?: unknown; requests?: unknown }).items ?? (data as { requests?: unknown }).requests : data;

  return Array.isArray(inner) ? (inner as ServiceRequest[]) : [];
};
export const sendRequest = (session: string, body: { type: RequestType; sub_type?: ServiceKind; note?: string }) => post<ServiceRequest>(`${s(session)}/requests`, { ...body, device_id: deviceId() });
export const cancelRequest = async (session: string, id: string) => (await getApiClient().delete<ServiceRequest>(`${s(session)}/requests/${id}`)).data;

/*
 * The cart goes into the shared draft line by
 * line, then the draft is sent. Combos can't be
 * ordered from QR (contract §1.3).
 */
export function draftLines(cart: CartState): { item_id: string; quantity: number; modifiers: { group_id: string; option_id: string }[] }[] {
  return cart.lines
    .filter((line) => line.kind !== "combo")
    .map((line) => ({ item_id: line.itemId, quantity: line.qty, modifiers: line.options.filter((option) => !option.groupId.includes("::")).map((option) => ({ group_id: option.groupId, option_id: option.optionId })) }));
}

export async function sendTableOrder(session: string, cart: CartState, note: string): Promise<void> {
  const device = deviceId();

  for (const line of draftLines(cart)) await post(`${s(session)}/draft/items`, { device_id: device, ...line });

  await post(`${s(session)}/draft/submit`, { device_id: device, ...(note ? { note } : {}) });
}

// ---------- proposed: public menu and kiosk ----------
export const publicMenu = async (branchCode: string) => readPublicMenu(await get<unknown>(`/public/menu/${encodeURIComponent(branchCode)}`));
export const kioskSetup = async (branchCode: string): Promise<KioskSetup> => {
  const data = await get<Record<string, unknown>>(`/public/kiosk/${encodeURIComponent(branchCode)}`);

  return { ...readPublicMenu(data), payments: Array.isArray(data.payments) && data.payments.length ? (data.payments as KioskSetup["payments"]) : ["card"], idle_seconds: Number(data.idle_seconds) || 60 };
};
export const kioskOrder = (branchCode: string, body: Record<string, unknown>) => post<KioskOrder>(`/public/kiosk/${encodeURIComponent(branchCode)}/orders`, body);
export const kioskOrderStatus = (branchCode: string, id: string) => get<KioskOrder>(`/public/kiosk/${encodeURIComponent(branchCode)}/orders/${id}`);
