import {
  getApiClient,
} from "@onsetway/api-client";

import {
  isValidMapPoint,
  parseMapLink,
  roundCoordinate,
  type MapPoint,
} from "@onsetway/ui/map-link";

import {
  directSession,
  errorCode,
} from "../guest-api";

import type {
  AuthHeaders,
} from "../direct-session";

import {
  readAddresses,
  readBranches,
  readCart,
  readCoverage,
  readFavorites,
  readLoyalty,
  readNearest,
  readOffers,
  readOrder,
  readOrderPage,
  readProfile,
  readReorder,
  readReservations,
  readStoreMenu,
  readTrack,
  type Cart,
  type CartAddress,
  type OrderType,
  type Profile,
  type StoreMenu,
} from "./store-logic";

/*
 * ==========================================
 * ONLINE STORE — CALLS (C1 DRC §2–§6)
 * ==========================================
 *
 * Open calls go without a token; cart, checkout
 * and orders run in the direct session (guest or
 * customer, renewed on 401); the account calls
 * are customer-only (a guest gets 403
 * DRC_LOGIN_REQUIRED → sign in).
 */
const client = () => getApiClient();

const open = async <T = unknown>(path: string, params?: Record<string, unknown>) => (await client().get<T>(path, { params })).data;

const withSession = <T>(call: (headers: AuthHeaders) => Promise<{ data: T }>) => directSession.run(async (headers) => (await call(headers)).data);

const sGet = (path: string, params?: Record<string, unknown>) => withSession<unknown>((headers) => client().get(path, { headers, params }));
const sPost = (path: string, body: unknown = {}) => withSession<unknown>((headers) => client().post(path, body, { headers }));
const sPut = (path: string, body: unknown = {}) => withSession<unknown>((headers) => client().put(path, body, { headers }));
const sPatch = (path: string, body: unknown = {}) => withSession<unknown>((headers) => client().patch(path, body, { headers }));
const sDelete = (path: string) => withSession<unknown>((headers) => client().delete(path, { headers }));

const D = "/public/direct";
const id = (value: string) => encodeURIComponent(value);

// ---------- menu, branches, coverage, offers (open, §3) ----------
const menus = new Map<string, Promise<StoreMenu>>();

/*
 * The store's menu (channel delivery) with the
 * restaurant's published look. The plain menu
 * (no filters) is kept for this page load so
 * every page shows the same look at once.
 */
export function storeMenu(branchCode: string, filters: { excludeAllergens?: readonly string[]; src?: string | null } = {}): Promise<StoreMenu> {
  const exclude = [...(filters.excludeAllergens ?? [])].sort().join(",");
  const src = filters.src ?? "";
  const key = `${branchCode}|${exclude}|${src}`;
  const kept = menus.get(key);

  if (kept) return kept;

  const made = open(`/public/menu/${id(branchCode)}`, { channel: "delivery", ...(exclude ? { exclude_allergens: exclude } : {}), ...(src ? { src } : {}) }).then((data) => readStoreMenu(data, branchCode));

  menus.set(key, made);
  made.catch(() => menus.delete(key));

  return made;
}

export const branches = async () => readBranches(await open(`${D}/branches`));
export const nearestBranches = async (latitude: number, longitude: number) => readNearest(await open(`${D}/branches/nearest`, { latitude, longitude }));
export const coverage = async (latitude: number, longitude: number, branchCode?: string) => readCoverage(await open(`${D}/coverage`, { latitude, longitude, ...(branchCode ? { branch_code: branchCode } : {}) }));
export const offers = async (branchCode: string) => readOffers(await open(`${D}/offers`, { branch_code: branchCode }));

// ---------- cart (session, §4) ----------
export interface CartChange {
  branch_code?: string;
  order_type?: OrderType;
  address_id?: string;
  address?: Omit<CartAddress, "label" | "line2" | "city" | "area" | "building" | "notes"> & Partial<CartAddress>;
  scheduled_for?: string | null;
  coupon_code?: string | null;
  notes?: string;
}

export const getCart = async (currency?: string): Promise<Cart> => readCart(await sGet(`${D}/cart`), currency);
export const updateCart = async (change: CartChange, currency?: string): Promise<Cart> => readCart(await sPut(`${D}/cart`, change), currency);
export const clearCart = async (currency?: string): Promise<Cart> => readCart(await sDelete(`${D}/cart`), currency);
export const addLine = async (line: { item_id: string; quantity: number; modifiers: { group_id: string; option_id: string }[]; notes?: string }, currency?: string) =>
  readCart(await sPost(`${D}/cart/lines`, line), currency);
export const changeLine = async (lineId: string, change: { quantity?: number; notes?: string }, currency?: string) => readCart(await sPatch(`${D}/cart/lines/${id(lineId)}`, change), currency);
export const removeLine = async (lineId: string, currency?: string) => readCart(await sDelete(`${D}/cart/lines/${id(lineId)}`), currency);
export const requote = async (currency?: string): Promise<Cart> => readCart(await sPost(`${D}/cart/quote`), currency);

// ---------- checkout, orders, tracking (§5) ----------
export const checkout = async (body: Record<string, unknown>) => readOrder(await sPost(`${D}/checkout`, body));
export const orderDetail = async (orderId: string) => readOrder(await sGet(`${D}/orders/${id(orderId)}`));
export const cancelOrder = async (orderId: string, reason?: string) => readOrder(await sPost(`${D}/orders/${id(orderId)}/cancel`, reason ? { reason } : {}));
export const trackPublic = async (token: string) => readTrack(await open(`${D}/orders/track/${id(token)}`));

// ---------- account (customer only, §6) ----------
export const myProfile = async (): Promise<Profile> => readProfile(await sGet(`${D}/me`));
export const saveProfile = async (change: Partial<Record<"name" | "email" | "dob" | "gender", string>>) => readProfile(await sPatch(`${D}/me`, change));
export const myAddresses = async () => readAddresses(await sGet(`${D}/me/addresses`));
export const addAddress = async (address: Partial<CartAddress> & { line1: string; latitude: number; longitude: number }) => sPost(`${D}/me/addresses`, address);
export const editAddress = async (addressId: string, address: Partial<CartAddress>) => sPatch(`${D}/me/addresses/${id(addressId)}`, address);
export const deleteAddress = async (addressId: string) => sDelete(`${D}/me/addresses/${id(addressId)}`);
export const defaultAddress = async (addressId: string) => sPost(`${D}/me/addresses/${id(addressId)}/default`);
export const myOrders = async (page: number, limit = 10) => readOrderPage(await sGet(`${D}/me/orders`, { page, limit }));
export const reorder = async (orderId: string, currency?: string) => readReorder(await sPost(`${D}/me/orders/${id(orderId)}/reorder`), currency);
export const myFavorites = async (branchCode: string | null) => readFavorites(await sGet(`${D}/me/favorites`, branchCode ? { branch_code: branchCode } : undefined));
export const addFavorite = async (itemId: string) => sPut(`${D}/me/favorites/${id(itemId)}`);
export const removeFavorite = async (itemId: string) => sDelete(`${D}/me/favorites/${id(itemId)}`);
export const myLoyalty = async () => readLoyalty(await sGet(`${D}/me/loyalty`));
export const myReservations = async () => readReservations(await sGet(`${D}/me/reservations`));

// ---------- a Google Maps link → the delivery pin ----------
export type MapLinkFailure = "invalid" | "noCoordinates" | "ambiguous" | "outOfRange" | "unreachable";

/*
 * A pasted Google Maps link (or "31.95, 35.91"):
 * a full link is read here; a short one
 * (maps.app.goo.gl, shared from the phone) goes
 * through POST /geo/resolve-map-link (proposed;
 * the dev gateway mocks it).
 */
export async function pointOfMapLink(raw: string): Promise<{ point: MapPoint } | { failure: MapLinkFailure }> {
  const parsed = parseMapLink(raw);

  if (parsed.kind === "point") return { point: { latitude: parsed.latitude, longitude: parsed.longitude } };
  if (parsed.kind !== "short") return { failure: parsed.kind === "empty" ? "invalid" : parsed.kind };

  try {
    const { data } = await client().post<{ latitude?: unknown; longitude?: unknown; resolved_url?: unknown }>("/geo/resolve-map-link", { url: parsed.url });
    const latitude = Number(data?.latitude ?? Number.NaN);
    const longitude = Number(data?.longitude ?? Number.NaN);

    if (isValidMapPoint(latitude, longitude)) return { point: { latitude: roundCoordinate(latitude), longitude: roundCoordinate(longitude) } };

    const again = typeof data?.resolved_url === "string" ? parseMapLink(data.resolved_url) : null;

    return again?.kind === "point" ? { point: { latitude: again.latitude, longitude: again.longitude } } : { failure: "noCoordinates" };
  } catch (error) {
    const code = errorCode(error);

    return { failure: code === "MAP_LINK_INVALID" ? "invalid" : code === "MAP_LINK_NO_COORDINATES" ? "noCoordinates" : "unreachable" };
  }
}
