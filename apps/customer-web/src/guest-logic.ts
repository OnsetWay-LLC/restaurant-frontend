import type {
  BranchMenuDto,
  CartState,
  MenuBrandingVersionDto,
} from "@onsetway/menu-renderer";

/*
 * ==========================================
 * GUEST — PURE LOGIC (no network, no React)
 * ==========================================
 *
 * Q1 v1.0 (empty-table QR, public menu, kiosk),
 * QR v1.0, C1 DRC §8–§9 (service calls,
 * reservations). Kept apart so it can be tested
 * on its own.
 */
export interface PublicMenu {
  branch_code: string;
  branch_name: string;
  restaurant_name: string;
  branding: MenuBrandingVersionDto | null;
  menu: BranchMenuDto;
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

/*
 * A public menu reply (Q1 §3): { menu, branding,
 * restaurant_name, branch_code, branch_name, … }
 * at the top. The table menu (`/s/:s/menu`) is
 * the branch menu itself with the branding and
 * the name beside its categories; both read the
 * same here.
 */
export function readPublicMenu(data: unknown): PublicMenu {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = box.menu && typeof box.menu === "object" ? (box.menu as Record<string, unknown>) : null;
  const menu = (inner ?? box) as unknown as BranchMenuDto;
  const branch = box.branch && typeof box.branch === "object" ? (box.branch as Record<string, unknown>) : null;

  return {
    branch_code: String(box.branch_code ?? branch?.code ?? ""),
    branch_name: String(box.branch_name ?? branch?.name ?? ""),
    restaurant_name: String(box.restaurant_name ?? inner?.restaurant_name ?? ""),
    branding: brandingDto(box.branding ?? inner?.branding ?? null),
    menu: { ...menu, categories: Array.isArray(menu.categories) ? menu.categories : [], combos: Array.isArray(menu.combos) ? menu.combos : [], menu_languages: Array.isArray(menu.menu_languages) && menu.menu_languages.length ? menu.menu_languages : ["ar"] },
  };
}

/*
 * Order lines for the QR draft and the kiosk:
 * items only (no combos, QR §1.3), with their
 * picked options.
 */
export function draftLines(cart: CartState): { item_id: string; quantity: number; modifiers: { group_id: string; option_id: string }[] }[] {
  return cart.lines
    .filter((line) => line.kind !== "combo")
    .map((line) => ({ item_id: line.itemId, quantity: line.qty, modifiers: line.options.filter((option) => !option.groupId.includes("::")).map((option) => ({ group_id: option.groupId, option_id: option.optionId })) }));
}

/*
 * Where a printed menu QR hangs (Q1 §3): only
 * these values; anything else is dropped (the
 * server answers 400 to others).
 */
export const MENU_SOURCES = ["door", "window", "social", "flyer", "table", "other"] as const;

export type MenuSource = (typeof MENU_SOURCES)[number];

export function menuSource(value: string | null | undefined): MenuSource | null {
  return (MENU_SOURCES as readonly string[]).includes(value ?? "") ? (value as MenuSource) : null;
}

// ---------- kiosk (Q1 §4) ----------
export const KIOSK_TOKEN_KEY = "onsetway:kiosk:device";

/*
 * The pairing link carries the device token in
 * the #fragment (never sent to any server, not
 * in logs): "#device=<token>".
 */
export function tokenFromHash(hash: string): string | null {
  const value = new URLSearchParams(hash.replace(/^#/, "")).get("device")?.trim() ?? "";

  return value.length >= 8 && value.length <= 512 && !/\s/.test(value) ? value : null;
}

export type KioskStatus = "awaiting_payment" | "confirmed" | "payment_declined" | "cancelled";

export type KioskPayment = "card" | "counter";

export interface KioskOrder {
  id: string;
  order_no: string;
  status: KioskStatus;
  payment: KioskPayment;
  order_type: "dine_in" | "takeaway";
  name: string | null;
  total: string;
  currency_code: string;
  decline_reason: string | null;
  attempts: number;
  can_retry: boolean;
  created_at: string;
  tracker_token: string | null;
}

/*
 * The payments a kiosk can offer right now: the
 * owner's list, without the card while the card
 * reader isn't ready (`card_available: false`).
 */
export function kioskPayments(payments: readonly string[] | undefined, cardAvailable: boolean): KioskPayment[] {
  const list = (payments ?? []).filter((value): value is KioskPayment => value === "card" || value === "counter");

  return (list.length ? list : (["card"] as KioskPayment[])).filter((value) => value !== "card" || cardAvailable);
}

/*
 * How long to wait before asking again: every
 * second for two minutes (Q1 §4.2), then every
 * three seconds until the server settles it.
 */
export function kioskPollDelay(elapsedMs: number): number {
  return elapsedMs < 120_000 ? 1000 : 3000;
}

export const kioskSettled = (status: KioskStatus) => status === "confirmed" || status === "cancelled";

/*
 * "9.5000" JOD → "JOD 9.500" in the guest's
 * language (the currency's own decimals).
 */
export function formatMoney(amount: string | number, currency: string, language: string): string {
  const value = Number(amount);

  if (!Number.isFinite(value)) return String(amount);

  try {
    return new Intl.NumberFormat(language, { style: "currency", currency: currency || "JOD" }).format(value);
  } catch {
    return `${value.toFixed(3)} ${currency}`;
  }
}

// ---------- service calls (C1 §8) ----------
export interface ServiceCatalogItem {
  id: string;
  code: string;
  names: Record<string, string>;
  icon_key: string | null;
  group_key: string | null;
  default_qty: number;
  max_qty: number;
}

export interface ServiceCatalog {
  allow_note: boolean;
  items: ServiceCatalogItem[];
}

export function readCatalog(data: unknown): ServiceCatalog {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const items = Array.isArray(box.items) ? (box.items as Partial<ServiceCatalogItem>[]) : [];

  return {
    allow_note: box.allow_note !== false,
    items: items
      .filter((item) => item && item.id)
      .map((item) => ({ id: String(item.id), code: String(item.code ?? ""), names: item.names ?? {}, icon_key: item.icon_key ?? null, group_key: item.group_key ?? null, default_qty: Math.max(1, Number(item.default_qty) || 1), max_qty: Math.min(99, Math.max(1, Number(item.max_qty) || 99)) })),
  };
}

/*
 * A name in the guest's language, else Arabic,
 * else English, else any.
 */
export function pickNames(names: Record<string, string> | null | undefined, language: string): string {
  const box = names ?? {};

  return box[language] || box.ar || box.en || Object.values(box).find(Boolean) || "";
}

/*
 * Picked quantities → the call's lines (only
 * what is above zero, capped at max_qty).
 */
export function serviceLines(picked: Record<string, number>, catalog: readonly ServiceCatalogItem[]): { catalog_id: string; quantity: number }[] {
  return catalog.flatMap((item) => {
    const quantity = Math.min(item.max_qty, Math.floor(picked[item.id] ?? 0));

    return quantity > 0 ? [{ catalog_id: item.id, quantity }] : [];
  });
}

// ---------- reservations (C1 §9) ----------
export interface Slot {
  time: string;
  starts_at: string;
  seats_left: number;
  available: boolean;
}

export function readSlots(data: unknown): Slot[] {
  const box = (data && typeof data === "object" ? data : {}) as { slots?: unknown };
  const list = Array.isArray(box.slots) ? box.slots : Array.isArray(data) ? data : [];

  return (list as Partial<Slot>[])
    .filter((slot) => slot && slot.starts_at)
    .map((slot) => ({ time: String(slot.time ?? ""), starts_at: String(slot.starts_at), seats_left: Number(slot.seats_left) || 0, available: slot.available !== false && Number(slot.seats_left) > 0 }));
}

/*
 * Today and the next days the guest may book
 * (YYYY-MM-DD in the guest's own calendar).
 */
export function bookingDays(from: Date, count: number): string[] {
  return Array.from({ length: Math.max(1, count) }, (_, index) => {
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + index);

    return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
  });
}

export const PHONE_OK = /^\+?[0-9 ()-]{6,20}$/;

/*
 * "Table 5" from a code like "5"; a table named
 * in words ("طاولة 1", "Terrace 2") shows as is.
 */
export function tableLabel(code: string, t: (key: string, options?: Record<string, unknown>) => string): string {
  return /\s/.test(code.trim()) ? code.trim() : t("guest.table", { code });
}
