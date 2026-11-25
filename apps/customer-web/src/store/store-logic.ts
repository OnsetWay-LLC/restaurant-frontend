import {
  toApiError,
} from "@onsetway/api-client";

import {
  readPublicMenu,
  type PublicMenu,
} from "../guest-logic";

/*
 * ==========================================
 * ONLINE STORE — PURE LOGIC (C1 DRC §3–§6)
 * ==========================================
 *
 * Reading the server's replies, the cart and its
 * quote (all prices come from the server; this
 * file never adds a price up), what blocks the
 * checkout, and the checkout's idempotency key.
 * No network, no React.
 */
type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const num = (value: unknown): number | null => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value));
const amount = (value: unknown): string => (num(value) === null ? "0" : String(value));

export type OrderType = "delivery" | "pickup" | "dine_in";

export const ORDER_TYPES: readonly OrderType[] = ["delivery", "pickup", "dine_in"];

// ---------- the branch's store (§3 #6) ----------
export interface StoreBranch {
  id: string;
  code: string;
  name: string;
  currency: string;
  latitude: number | null;
  longitude: number | null;
  accepts: { delivery: boolean; pickup: boolean; dine_in: boolean; scheduled: boolean };
  minPrepMinutes: number;
  payment: { cod: boolean; codMax: string | null; online: boolean };
  guestCheckout: boolean;
}

export interface SeoText {
  title: string | null;
  description: string | null;
  noindex: boolean;
}

export interface StoreMenu extends PublicMenu {
  branch: StoreBranch;
  seo: Record<string, Record<string, SeoText>>;
  jsonLd: unknown;
  allergenDisclosure: { required: boolean; notice: string | null };
}

function readBranch(value: unknown, fallbackCode: string, fallbackCurrency: string): StoreBranch {
  const row = box(value);
  const accepts = box(row.accepts);
  const payment = box(row.payment);

  return {
    id: String(row.id ?? ""),
    code: String(row.code ?? fallbackCode),
    name: String(row.name ?? ""),
    currency: String(row.currency_code ?? fallbackCurrency ?? "JOD") || "JOD",
    latitude: num(row.latitude),
    longitude: num(row.longitude),
    accepts: { delivery: accepts.delivery !== false, pickup: accepts.pickup !== false, dine_in: accepts.dine_in === true, scheduled: accepts.scheduled === true },
    minPrepMinutes: num(row.min_prep_minutes) ?? 0,
    payment: { cod: payment.cod !== false, codMax: num(payment.cod_max_amount) === null ? null : String(payment.cod_max_amount), online: payment.online === true },
    guestCheckout: row.guest_checkout !== false,
  };
}

function readSeo(value: unknown): StoreMenu["seo"] {
  const out: StoreMenu["seo"] = {};

  for (const [entity, languages] of Object.entries(box(value))) {
    out[entity] = {};

    for (const [language, entry] of Object.entries(box(languages))) {
      const row = box(entry);

      out[entity][language] = { title: text(row.title), description: text(row.description), noindex: row.noindex === true };
    }
  }

  return out;
}

export function readStoreMenu(data: unknown, branchCode: string): StoreMenu {
  const root = box(data);
  const base = readPublicMenu(data);
  const disclosure = box(root.allergen_disclosure);
  const notice = disclosure.notice;

  return {
    ...base,
    branch_code: base.branch_code || branchCode,
    branch: readBranch(root.branch, base.branch_code || branchCode, String(base.menu.currency_code ?? "JOD")),
    seo: readSeo(root.seo),
    jsonLd: root.json_ld ?? null,
    allergenDisclosure: { required: disclosure.required === true, notice: typeof notice === "string" ? notice : null },
  };
}

/*
 * The order types this branch takes, in order.
 */
export function orderTypesOf(branch: StoreBranch): OrderType[] {
  return ORDER_TYPES.filter((type) => branch.accepts[type]);
}

/*
 * The page's title and description for the
 * guest's language (else Arabic, else English).
 */
export function seoFor(seo: StoreMenu["seo"], entityId: string, language: string): SeoText | null {
  const entry = seo[entityId];

  if (!entry) return null;

  return entry[language] ?? entry.ar ?? entry.en ?? Object.values(entry)[0] ?? null;
}

/*
 * JSON-LD as text for a <script> (textContent):
 * "</" is broken so it can never close the tag.
 */
export function jsonLdText(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;

  try {
    const raw = typeof value === "string" ? JSON.stringify(JSON.parse(value)) : JSON.stringify(value);

    return raw ? raw.replace(/<\//g, "<\\/") : null;
  } catch {
    return null;
  }
}

// ---------- branches, coverage, offers (§3 #7–#10) ----------
export interface BranchCard {
  code: string;
  name: string;
  address: string | null;
  distanceM: number | null;
  latitude: number | null;
  longitude: number | null;
}

function readBranchCard(value: unknown): BranchCard | null {
  const row = box(value);
  const code = text(row.code) ?? text(row.branch_code);

  if (!code) return null;

  return {
    code,
    name: String(row.name ?? row.branch_name ?? code),
    address: text(row.address) ?? text(row.address_line) ?? text(row.city),
    distanceM: num(row.distance_m),
    latitude: num(row.latitude),
    longitude: num(row.longitude),
  };
}

export function readBranches(data: unknown): BranchCard[] {
  const root = box(data);
  const rows = Array.isArray(data) ? data : list(root.items ?? root.branches);

  return rows.map(readBranchCard).filter((row): row is BranchCard => row !== null);
}

export function readNearest(data: unknown): { nearest: BranchCard | null; branches: BranchCard[] } {
  const root = box(data);

  return { nearest: readBranchCard(root.nearest), branches: readBranches(root.branches) };
}

export interface Coverage {
  covered: boolean;
  branch: { code: string; distanceM: number | null; fee: string | null; etaMinutes: number | null; minOrder: string | null; zone: string | null } | null;
  pickup: BranchCard | null;
  branches: BranchCard[];
}

export function readCoverage(data: unknown): Coverage {
  const root = box(data);
  const branch = box(root.branch);
  const fallback = box(root.fallback);
  const code = text(branch.code);

  return {
    covered: root.covered === true,
    branch: code
      ? {
          code,
          distanceM: num(branch.distance_m),
          fee: num(branch.delivery_fee) === null ? null : String(branch.delivery_fee),
          etaMinutes: num(branch.eta_minutes),
          minOrder: num(branch.min_order_amount) === null ? null : String(branch.min_order_amount),
          zone: text(branch.zone_name),
        }
      : null,
    pickup: fallback.type === "pickup" ? readBranchCard(fallback.branch) : null,
    branches: readBranches(root.branches),
  };
}

export interface Offer {
  code: string;
  names: { ar: string | null; en: string | null };
  description: string | null;
  validTo: string | null;
}

export function readOffers(data: unknown): Offer[] {
  const rows = Array.isArray(data) ? data : list(box(data).items);

  return rows
    .map((value) => {
      const row = box(value);

      return { code: String(row.code ?? ""), names: { ar: text(row.name_ar), en: text(row.name_en) }, description: text(row.description), validTo: text(row.valid_to) };
    })
    .filter((offer) => offer.names.ar || offer.names.en);
}

export const offerName = (offer: Offer, language: string) => (language === "ar" ? offer.names.ar ?? offer.names.en : offer.names.en ?? offer.names.ar) ?? "";

// ---------- cart and quote (§4) ----------
export interface CartIssue {
  code: string;
  lineId: string | null;
  itemId: string | null;
  extra: Box;
}

export interface QuoteLine {
  lineId: string;
  itemId: string;
  name: string;
  names: Record<string, string>;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
  modifiers: { groupId: string; optionId: string; name: string }[];
  notes: string | null;
  imageUrl: string | null;
  allergens: string[];
  available: boolean;
}

export interface PaymentOptions {
  cod: { available: boolean; reason: string | null; max: string | null };
  online: { available: boolean; reason: string | null };
}

export interface Quote {
  currency: string;
  orderType: OrderType | null;
  lines: QuoteLine[];
  subtotal: string;
  discountTotal: string;
  deliveryFee: string;
  deliveryFeeDiscount: string;
  total: string;
  promotions: string[];
  coupon: { code: string; valid: boolean; reason: string | null } | null;
  delivery: { zone: string | null; etaMinutes: number | null; minOrder: string | null; belowMin: boolean; missing: string | null } | null;
  needsAddress: boolean;
  allergens: string[];
  payment: PaymentOptions;
  issues: CartIssue[];
  warnings: CartIssue[];
  hash: string;
}

export interface CartAddress {
  label: string | null;
  line1: string;
  line2: string | null;
  city: string | null;
  area: string | null;
  building: string | null;
  notes: string | null;
  latitude: number;
  longitude: number;
}

export interface Cart {
  id: string;
  branchCode: string | null;
  orderType: OrderType | null;
  addressId: string | null;
  address: CartAddress | null;
  scheduledFor: string | null;
  couponCode: string | null;
  notes: string | null;
  quote: Quote;
}

function readIssues(value: unknown): CartIssue[] {
  return list(value)
    .map((entry) => {
      const row = box(entry);
      const { code, line_id, item_id, ...extra } = row;

      return { code: String(code ?? ""), lineId: text(line_id), itemId: text(item_id), extra };
    })
    .filter((issue) => issue.code);
}

const orderTypeOf = (value: unknown): OrderType | null => (ORDER_TYPES as readonly unknown[]).includes(value) ? (value as OrderType) : null;

export function readQuote(value: unknown, fallbackCurrency = "JOD"): Quote {
  const row = box(value);
  const coupon = box(row.coupon);
  const delivery = box(row.delivery);
  const payment = box(row.payment_options);
  const cod = box(payment.cod);
  const online = box(payment.online);

  return {
    currency: String(row.currency_code ?? fallbackCurrency) || fallbackCurrency,
    orderType: orderTypeOf(row.order_type),
    lines: list(row.lines).map((entry) => {
      const line = box(entry);

      return {
        lineId: String(line.line_id ?? line.id ?? ""),
        itemId: String(line.item_id ?? ""),
        name: String(line.name ?? ""),
        names: box(line.names) as Record<string, string>,
        quantity: Math.max(0, Number(line.quantity) || 0),
        unitPrice: amount(line.unit_price),
        lineTotal: amount(line.line_total),
        modifiers: list(line.modifiers).map((modifier) => {
          const option = box(modifier);

          return { groupId: String(option.group_id ?? ""), optionId: String(option.option_id ?? ""), name: String(option.name ?? "") };
        }),
        notes: text(line.notes),
        imageUrl: text(line.image_url),
        allergens: list(line.allergens).map(String),
        available: line.available !== false,
      };
    }),
    subtotal: amount(row.subtotal),
    discountTotal: amount(row.discount_total),
    deliveryFee: amount(row.delivery_fee),
    deliveryFeeDiscount: amount(row.delivery_fee_discount),
    total: amount(row.total),
    promotions: list(row.applied_promotions)
      .map((entry) => (typeof entry === "string" ? entry : text(box(entry).name) ?? text(box(entry).name_ar) ?? text(box(entry).name_en) ?? ""))
      .filter(Boolean),
    coupon: text(coupon.code) ? { code: String(coupon.code), valid: coupon.valid === true, reason: text(coupon.reason_code) } : null,
    delivery: Object.keys(delivery).length
      ? {
          zone: text(delivery.zone_name),
          etaMinutes: num(delivery.eta_minutes),
          minOrder: num(delivery.min_order_amount) === null ? null : String(delivery.min_order_amount),
          belowMin: delivery.below_min_order === true,
          missing: num(delivery.amount_missing) === null ? null : String(delivery.amount_missing),
        }
      : null,
    needsAddress: row.needs_address === true,
    allergens: list(row.allergens).map(String),
    payment: {
      cod: { available: cod.available === true, reason: text(cod.reason), max: num(cod.max_amount) === null ? null : String(cod.max_amount) },
      online: { available: online.available === true, reason: text(online.reason) },
    },
    issues: readIssues(row.issues),
    warnings: readIssues(row.warnings),
    hash: String(row.quote_hash ?? ""),
  };
}

function readAddress(value: unknown): CartAddress | null {
  const row = box(value);
  const latitude = num(row.latitude);
  const longitude = num(row.longitude);

  if (!text(row.line1) || latitude === null || longitude === null) return null;

  return {
    label: text(row.label),
    line1: String(row.line1),
    line2: text(row.line2),
    city: text(row.city),
    area: text(row.area),
    building: text(row.building),
    notes: text(row.notes),
    latitude,
    longitude,
  };
}

export function readCart(data: unknown, fallbackCurrency = "JOD"): Cart {
  const row = box(data);

  return {
    id: String(row.id ?? ""),
    branchCode: text(row.branch_code),
    orderType: orderTypeOf(row.order_type),
    addressId: text(row.address_id),
    address: readAddress(row.address),
    scheduledFor: text(row.scheduled_for),
    couponCode: text(row.coupon_code),
    notes: text(row.notes),
    quote: readQuote(row.quote, fallbackCurrency),
  };
}

/*
 * How many things are in the cart (the bar's
 * badge): the quote's quantities.
 */
export const cartCount = (quote: Quote | null | undefined) => (quote ? quote.lines.reduce((sum, line) => sum + line.quantity, 0) : 0);

/*
 * The modifiers of an added line, as the cart
 * call wants them: items only, no combo slots
 * (no combos online, §4).
 */
export function lineModifiers(options: readonly { groupId: string; optionId: string }[]): { group_id: string; option_id: string }[] {
  return options.filter((option) => !option.groupId.includes("::")).map((option) => ({ group_id: option.groupId, option_id: option.optionId }));
}

// ---------- what the guest reads about the cart ----------
export const ISSUE_CODES = [
  "DRC_ITEM_UNAVAILABLE",
  "DRC_ITEM_NOT_SOLD",
  "DRC_MODIFIER_COUNT",
  "DRC_MODIFIER_INVALID",
  "DRC_MODIFIER_DUPLICATE",
  "DRC_ADDRESS_OUT_OF_ZONE",
  "DRC_BELOW_MIN_ORDER",
  "DRC_ORDER_TYPE_DISABLED",
  "DRC_SCHEDULING_DISABLED",
  "DRC_SCHEDULE_TOO_SOON",
  "DRC_SCHEDULE_TOO_FAR",
  "DRC_ONLINE_DISABLED",
] as const;

/*
 * Where the guest fixes it.
 */
export type IssueArea = "line" | "address" | "order_type" | "schedule" | "cart";

export interface IssueView {
  key: string;
  area: IssueArea;
  lineId: string | null;
  textKey: string;
  values: Record<string, string | number>;
}

const AREA: Record<string, IssueArea> = {
  DRC_ITEM_UNAVAILABLE: "line",
  DRC_ITEM_NOT_SOLD: "line",
  DRC_MODIFIER_COUNT: "line",
  DRC_MODIFIER_INVALID: "line",
  DRC_MODIFIER_DUPLICATE: "line",
  DRC_ADDRESS_OUT_OF_ZONE: "address",
  DRC_BELOW_MIN_ORDER: "cart",
  DRC_ORDER_TYPE_DISABLED: "order_type",
  DRC_SCHEDULING_DISABLED: "schedule",
  DRC_SCHEDULE_TOO_SOON: "schedule",
  DRC_SCHEDULE_TOO_FAR: "schedule",
  DRC_ONLINE_DISABLED: "cart",
};

/*
 * A blocking issue → the text to show (in
 * customer/store `issue.*`) with the line's name
 * and the money values already formatted. An
 * unknown code reads "issue.general" — the raw
 * code is never shown.
 */
export function issueView(issue: CartIssue, quote: Quote, money: (value: string) => string): IssueView {
  const known = (ISSUE_CODES as readonly string[]).includes(issue.code);
  const line = quote.lines.find((entry) => (issue.lineId && entry.lineId === issue.lineId) || (!issue.lineId && issue.itemId && entry.itemId === issue.itemId)) ?? null;
  const values: Record<string, string | number> = { name: line?.name ?? "" };

  if (issue.code === "DRC_BELOW_MIN_ORDER") {
    const missing = num(issue.extra.amount_missing) ?? num(quote.delivery?.missing);
    const minimum = num(issue.extra.min_order_amount) ?? num(quote.delivery?.minOrder);

    values.missing = missing === null ? "" : money(String(missing));
    values.minimum = minimum === null ? "" : money(String(minimum));
  }

  return {
    key: `${issue.code}|${line?.lineId ?? issue.itemId ?? ""}`,
    area: AREA[issue.code] ?? (line ? "line" : "cart"),
    lineId: line?.lineId ?? null,
    textKey: known ? `issue.${issue.code}${issue.code.startsWith("DRC_ITEM") || issue.code.startsWith("DRC_MODIFIER") ? (line ? "" : "_any") : ""}` : "issue.general",
    values,
  };
}

/*
 * Why cash or online payment can't be used.
 */
export function paymentReasonKey(reason: string | null): string {
  switch (reason) {
    case "COD_CAP_EXCEEDED":
      return "pay.codCap";
    case "COD_DISABLED":
      return "pay.codOff";
    case "NO_BRANCH":
      return "pay.noBranch";
    default:
      return "pay.unavailable";
  }
}

export interface Totals {
  key: "subtotal" | "discount" | "delivery" | "deliveryDiscount";
  amount: string;
  negative: boolean;
}

/*
 * The summary rows straight from the quote:
 * zero discounts are left out; the delivery fee
 * shows only for delivery.
 */
export function totalsOf(quote: Quote): Totals[] {
  const rows: Totals[] = [{ key: "subtotal", amount: quote.subtotal, negative: false }];

  if (Number(quote.discountTotal) > 0) rows.push({ key: "discount", amount: quote.discountTotal, negative: true });
  if (quote.orderType === "delivery") rows.push({ key: "delivery", amount: quote.deliveryFee, negative: false });
  if (Number(quote.deliveryFeeDiscount) > 0) rows.push({ key: "deliveryDiscount", amount: quote.deliveryFeeDiscount, negative: true });

  return rows;
}

/*
 * Can the guest place the order now? Every
 * reason that stops it, as text keys.
 */
export function checkoutBlockers({
  quote,
  orderType,
  hasAddress,
  isGuest,
  guestCheckout,
  guestName,
  guestPhone,
  allergenAckNeeded,
  allergenAck,
  method,
}: {
  quote: Quote | null;
  orderType: OrderType | null;
  hasAddress: boolean;
  isGuest: boolean;
  guestCheckout: boolean;
  guestName: string;
  guestPhone: string;
  allergenAckNeeded: boolean;
  allergenAck: boolean;
  method: "cod" | "online" | null;
}): string[] {
  const out: string[] = [];

  if (!quote || quote.lines.length === 0) return ["block.empty"];
  if (quote.issues.length) out.push("block.issues");
  if (!orderType) out.push("block.orderType");
  if (orderType === "delivery" && (!hasAddress || quote.needsAddress)) out.push("block.address");
  if (isGuest && !guestCheckout) out.push("block.signIn");
  if (isGuest && guestCheckout && (!guestName.trim() || !PHONE_RE.test(guestPhone.trim()))) out.push("block.contact");
  if (allergenAckNeeded && !allergenAck) out.push("block.allergens");
  if (!method) out.push("block.payment");
  else if (method === "cod" && !quote.payment.cod.available) out.push("block.payment");
  else if (method === "online" && !quote.payment.online.available) out.push("block.payment");

  return out;
}

export const PHONE_RE = /^\+?[0-9 ()-]{6,20}$/;

export function allergenAckNeeded(required: boolean, quote: Quote | null): boolean {
  return Boolean(quote && quote.lines.length && (required || quote.allergens.length > 0));
}

/*
 * The first payment the guest can use.
 */
export function defaultMethod(quote: Quote | null): "cod" | "online" | null {
  if (!quote) return null;
  if (quote.payment.cod.available) return "cod";
  if (quote.payment.online.available) return "online";

  return null;
}

// ---------- checkout (§5) ----------
const KEY_RE = /^[A-Za-z0-9_-]{8,64}$/;

export function newIdempotencyKey(random: () => string = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`): string {
  const made = `web-${random()}`.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64);

  return KEY_RE.test(made) ? made : `web-${Date.now()}`;
}

/*
 * One key per checkout attempt, kept across
 * retries (a lost reply, a changed price the
 * guest confirms, a declined card tried again)
 * so the same order is never made twice. It is
 * dropped once the order is made, or when the
 * guest changes what is in the cart.
 */
export interface CheckoutKeeper {
  key: (cartId: string) => string;
  done: () => void;
  cartChanged: () => void;
}

export const CHECKOUT_KEY = "onsetway:store:checkout";

export function createCheckoutKeeper(storage: { get: (key: string) => string | null; set: (key: string, value: string | null) => void }, make: () => string = () => newIdempotencyKey()): CheckoutKeeper {
  const read = (): { cart: string; key: string } | null => {
    try {
      const value = JSON.parse(storage.get(CHECKOUT_KEY) ?? "null") as { cart?: unknown; key?: unknown } | null;

      return value && typeof value.cart === "string" && typeof value.key === "string" && KEY_RE.test(value.key) ? { cart: value.cart, key: value.key } : null;
    } catch {
      return null;
    }
  };

  return {
    key(cartId) {
      const kept = read();

      if (kept && kept.cart === cartId) return kept.key;

      const key = make();

      storage.set(CHECKOUT_KEY, JSON.stringify({ cart: cartId, key }));

      return key;
    },
    done: () => storage.set(CHECKOUT_KEY, null),
    cartChanged: () => storage.set(CHECKOUT_KEY, null),
  };
}

export interface CheckoutInput {
  method: "cod" | "online";
  paymentToken: string | null;
  key: string;
  quote: Quote;
  guest: { name: string; phone: string } | null;
  allergenAck: boolean;
}

/*
 * The checkout body. `expected_total` is the
 * quote's own total read back to the server (it
 * answers DRC_PRICE_CHANGED when it moved); no
 * price is worked out here.
 */
export function checkoutBody({ method, paymentToken, key, quote, guest, allergenAck }: CheckoutInput): Box {
  return {
    payment_method: method,
    ...(method === "online" && paymentToken ? { payment_token: paymentToken } : {}),
    idempotency_key: key,
    expected_total: Number(quote.total),
    ...(guest ? { guest: { name: guest.name.trim(), phone: guest.phone.trim() } } : {}),
    allergen_ack: allergenAck,
  };
}

export type CheckoutOutcome =
  | { kind: "price_changed"; quote: Quote | null }
  | { kind: "issues"; issues: CartIssue[] }
  | { kind: "allergens"; allergens: string[] }
  | { kind: "cod_cap"; max: string | null; total: string | null }
  | { kind: "declined" }
  | { kind: "sign_in" }
  | { kind: "contact" }
  | { kind: "address" }
  | { kind: "empty" }
  | { kind: "network" }
  | { kind: "message"; code: string | null };

/*
 * A failed checkout → what the page does next.
 */
export function checkoutOutcome(error: unknown, currency = "JOD"): CheckoutOutcome {
  const failure = toApiError(error);
  const data = failure.data;

  if (failure.kind === "network") return { kind: "network" };

  switch (failure.code) {
    case "DRC_PRICE_CHANGED":
      return { kind: "price_changed", quote: data.quote ? readQuote(data.quote, currency) : null };
    case "DRC_CART_INVALID":
      return { kind: "issues", issues: readIssues(data.issues) };
    case "DRC_ALLERGEN_ACK_REQUIRED":
      return { kind: "allergens", allergens: list(data.allergens).map(String) };
    case "DRC_COD_CAP_EXCEEDED":
      return { kind: "cod_cap", max: num(data.max_amount) === null ? null : String(data.max_amount), total: num(data.total) === null ? null : String(data.total) };
    case "DRC_PAYMENT_DECLINED":
      return { kind: "declined" };
    case "DRC_LOGIN_REQUIRED":
      return { kind: "sign_in" };
    case "DRC_GUEST_CONTACT_REQUIRED":
      return { kind: "contact" };
    case "DRC_ADDRESS_REQUIRED":
      return { kind: "address" };
    case "DRC_CART_EMPTY":
      return { kind: "empty" };
    default:
      return { kind: "message", code: failure.code };
  }
}

// ---------- orders (§5 #18–#20, §6 #24–#25) ----------
export const ORDER_STATUSES = ["awaiting_payment", "received", "accepted", "preparing", "ready", "completed", "cancelled", "rejected", "payment_failed"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface StoreOrderLine {
  name: string;
  quantity: number;
  lineTotal: string | null;
  modifiers: string[];
  itemId: string | null;
}

export interface StoreOrder {
  id: string;
  orderNo: string;
  status: OrderStatus;
  branch: { code: string; name: string } | null;
  orderType: OrderType | null;
  scheduledFor: string | null;
  etaMinutes: number | null;
  currency: string;
  subtotal: string;
  discountTotal: string;
  deliveryFee: string;
  total: string;
  couponCode: string | null;
  paymentMethod: "cod" | "online" | null;
  paymentStatus: string | null;
  address: string | null;
  notes: string | null;
  trackerToken: string | null;
  createdAt: string | null;
  lines: StoreOrderLine[];
  invoice: { number: string | null; url: string | null } | null;
}

const statusOf = (value: unknown): OrderStatus => ((ORDER_STATUSES as readonly unknown[]).includes(value) ? (value as OrderStatus) : "received");

function addressLine(value: unknown): string | null {
  if (typeof value === "string") return value || null;

  const row = box(value);
  const parts = [row.label, row.line1, row.line2, row.building, row.area, row.city].map(text).filter(Boolean);

  return parts.length ? parts.join("، ") : null;
}

/*
 * Only a plain web link (never a script URL).
 */
export const safeLink = (value: unknown): string | null => (typeof value === "string" && /^https?:\/\//i.test(value) ? value : null);

export function readOrder(data: unknown): StoreOrder {
  const row = box(data);
  const branch = box(row.branch);
  const invoice = row.invoice && typeof row.invoice === "object" ? box(row.invoice) : null;

  return {
    id: String(row.id ?? ""),
    orderNo: String(row.order_no ?? ""),
    status: statusOf(row.status),
    branch: text(branch.code) ? { code: String(branch.code), name: String(branch.name ?? "") } : null,
    orderType: orderTypeOf(row.order_type),
    scheduledFor: text(row.scheduled_for),
    etaMinutes: num(row.eta_minutes),
    currency: String(row.currency_code ?? "JOD") || "JOD",
    subtotal: amount(row.subtotal),
    discountTotal: amount(row.discount_total),
    deliveryFee: amount(row.delivery_fee),
    total: amount(row.total),
    couponCode: text(row.coupon_code),
    paymentMethod: row.payment_method === "cod" || row.payment_method === "online" ? row.payment_method : null,
    paymentStatus: text(row.payment_status),
    address: addressLine(row.delivery_address),
    notes: text(row.notes),
    trackerToken: text(row.tracker_token),
    createdAt: text(row.created_at),
    lines: list(row.lines).map((entry) => {
      const line = box(entry);

      return {
        name: String(line.name ?? ""),
        quantity: Number(line.quantity) || 1,
        lineTotal: num(line.line_total) === null ? null : String(line.line_total),
        modifiers: list(line.modifiers).map((modifier) => String(box(modifier).name ?? "")).filter(Boolean),
        itemId: text(line.item_id),
      };
    }),
    invoice: invoice ? { number: text(invoice.invoice_no) ?? text(invoice.number) ?? text(invoice.document_no), url: safeLink(invoice.url ?? invoice.pdf_url) } : null,
  };
}

export function readOrderPage(data: unknown): { page: number; limit: number; total: number; items: StoreOrder[] } {
  const row = box(data);

  return { page: Number(row.page) || 1, limit: Number(row.limit) || 20, total: Number(row.total) || 0, items: list(row.items).map(readOrder) };
}

/*
 * The steps the guest sees. Cancelled, rejected
 * and failed payments are shown apart.
 */
export const ORDER_STEPS = ["received", "accepted", "preparing", "ready", "completed"] as const;

export function orderStep(status: OrderStatus): number {
  if (status === "awaiting_payment") return 0;

  return ORDER_STEPS.indexOf(status as (typeof ORDER_STEPS)[number]);
}

export const isFinished = (status: OrderStatus) => status === "completed" || status === "cancelled" || status === "rejected" || status === "payment_failed";

/*
 * Cancelling is offered before the kitchen
 * starts (the server has the last word: 409
 * DRC_CANNOT_CANCEL).
 */
export const canCancel = (status: OrderStatus) => status === "awaiting_payment" || status === "received" || status === "accepted";

export interface TrackInfo {
  orderNo: string;
  status: OrderStatus;
  orderType: OrderType | null;
  scheduledFor: string | null;
  etaMinutes: number | null;
  branchName: string | null;
  createdAt: string | null;
  pollAfterSeconds: number;
}

export function readTrack(data: unknown): TrackInfo {
  const row = box(data);
  const branch = row.branch;

  return {
    orderNo: String(row.order_no ?? ""),
    status: statusOf(row.status),
    orderType: orderTypeOf(row.order_type),
    scheduledFor: text(row.scheduled_for),
    etaMinutes: num(row.eta_minutes),
    branchName: typeof branch === "string" ? branch : text(box(branch).name),
    createdAt: text(row.created_at),
    pollAfterSeconds: pollSeconds(row.poll_after_seconds),
  };
}

/*
 * The server's poll pace, kept sensible
 * (5 s – 2 min, 15 s when missing).
 */
export function pollSeconds(value: unknown): number {
  const seconds = num(value);

  return seconds === null ? 15 : Math.min(120, Math.max(5, seconds));
}

export interface ReorderReport {
  added: number;
  skipped: { itemId: string; reason: string | null }[];
  priceChanged: { itemId: string; name: string; oldPrice: string; newPrice: string }[];
}

export function readReorder(data: unknown, currency = "JOD"): { report: ReorderReport; cart: Cart | null } {
  const row = box(data);
  const report = box(row.reorder_report);

  return {
    report: {
      added: list(report.added).length,
      skipped: list(report.skipped).map((entry) => ({ itemId: String(box(entry).item_id ?? ""), reason: text(box(entry).reason) })),
      priceChanged: list(report.price_changed).map((entry) => {
        const line = box(entry);

        return { itemId: String(line.item_id ?? ""), name: String(line.name ?? ""), oldPrice: amount(line.old_price), newPrice: amount(line.new_price) };
      }),
    },
    cart: row.cart ? readCart(row.cart, currency) : null,
  };
}

// ---------- account (§6) ----------
export interface SavedAddress extends CartAddress {
  id: string;
  isDefault: boolean;
}

export function readAddresses(data: unknown): SavedAddress[] {
  const rows = Array.isArray(data) ? data : list(box(data).items);

  return rows.flatMap((entry) => {
    const row = box(entry);
    const address = readAddress(row);

    return address && text(row.id) ? [{ ...address, id: String(row.id), isDefault: row.is_default === true || row.default === true }] : [];
  });
}

export const addressText = (address: CartAddress) => [address.line1, address.line2, address.building, address.area, address.city].filter(Boolean).join("، ");

export interface Profile {
  name: string;
  phone: string | null;
  email: string;
  dob: string;
  gender: string;
}

export function readProfile(data: unknown): Profile {
  const row = box(data);

  return { name: String(row.name ?? ""), phone: text(row.phone), email: String(row.email ?? ""), dob: String(row.dob ?? "").slice(0, 10), gender: String(row.gender ?? "") };
}

export interface Favorite {
  itemId: string;
  name: string;
  price: string | null;
  available: boolean;
  reason: string | null;
  imageUrl: string | null;
}

export function readFavorites(data: unknown): Favorite[] {
  const rows = Array.isArray(data) ? data : list(box(data).items);

  return rows
    .map((entry) => {
      const row = box(entry);
      const item = box(row.item);

      return {
        itemId: String(row.item_id ?? item.id ?? ""),
        name: String(row.name ?? item.name ?? ""),
        price: num(row.price) === null ? null : String(row.price),
        available: row.available !== false,
        reason: text(row.unavailable_reason),
        imageUrl: text(row.image_url) ?? text(item.image_url),
      };
    })
    .filter((row) => row.itemId);
}

export interface Loyalty {
  points: number | null;
  tier: string | null;
  expiringSoon: number | null;
  wallet: string | null;
}

export function readLoyalty(data: unknown): Loyalty {
  const row = box(data);
  const points = box(row.points);
  const wallet = box(row.wallet);
  const tier = points.tier;

  return {
    points: num(points.balance),
    tier: typeof tier === "string" ? tier : text(box(tier).name),
    expiringSoon: num(points.expiring_soon),
    wallet: num(wallet.balance) === null ? null : String(wallet.balance),
  };
}

export interface MyReservation {
  code: string;
  status: string;
  partySize: number;
  startsAt: string;
  branchCode: string | null;
}

export function readReservations(data: unknown): MyReservation[] {
  const rows = Array.isArray(data) ? data : list(box(data).items);

  return rows
    .map((entry) => {
      const row = box(entry);

      return { code: String(row.code ?? ""), status: String(row.status ?? ""), partySize: Number(row.party_size) || 1, startsAt: String(row.starts_at ?? ""), branchCode: text(row.branch_code) ?? text(box(row.branch).code) };
    })
    .filter((row) => row.startsAt);
}

// ---------- remembered choices (this browser) ----------
export const BRANCH_KEY = "onsetway:store:branch";
export const PLACE_KEY = "onsetway:store:place";

/*
 * The last place the device gave (to start a new
 * address's pin there).
 */
export function readPlace(raw: string | null): { latitude: number; longitude: number } | null {
  try {
    const value = JSON.parse(raw ?? "null") as { latitude?: unknown; longitude?: unknown } | null;
    const latitude = num(value?.latitude);
    const longitude = num(value?.longitude);

    return latitude !== null && longitude !== null && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { latitude, longitude } : null;
  } catch {
    return null;
  }
}

// ---------- /order with no branch ----------
/*
 * /order with no branch: straight into a store.
 * The branch the guest used last (if it still
 * sells online), else the first one; none →
 * null (the "not taking orders" page).
 */
export function entryBranch(rows: readonly BranchCard[], remembered: string | null): string | null {
  if (!rows.length) return null;

  return rows.find((row) => row.code === remembered)?.code ?? rows[0].code;
}

// ---------- the checkout, step by step ----------
export const CHECKOUT_STEPS = ["type", "branch", "address", "contact", "review"] as const;

export type CheckoutStep = (typeof CHECKOUT_STEPS)[number];

/*
 * The steps this guest walks, in order:
 * - type: only when the branch takes more than
 *   one way (else it is set by itself);
 * - branch: pickup from one of several branches
 *   (nearest first). A delivery never asks: the
 *   address picks the branch that delivers there;
 * - address: delivery only;
 * - contact: a guest only (a customer's name and
 *   phone are on their account);
 * - review: always last.
 */
export function checkoutSteps({ branchCount, typeCount, orderType, isGuest }: { branchCount: number; typeCount: number; orderType: OrderType | null; isGuest: boolean }): CheckoutStep[] {
  return CHECKOUT_STEPS.filter((step) => {
    if (step === "type") return typeCount > 1;
    if (step === "branch") return orderType === "pickup" && branchCount > 1;
    if (step === "address") return orderType === "delivery";
    if (step === "contact") return isGuest;

    return true;
  });
}

/*
 * The step in the address bar, if it is one of
 * this guest's; one that dropped out (signed in
 * on "contact", switched to pickup on
 * "address") → the next one still there; none
 * asked → the first.
 */
export function currentStep(steps: readonly CheckoutStep[], asked: string | null): CheckoutStep {
  const at = CHECKOUT_STEPS.indexOf(asked as CheckoutStep);

  if (at < 0) return steps[0] ?? "review";

  return CHECKOUT_STEPS.slice(at).find((step) => steps.includes(step)) ?? "review";
}

/*
 * "Arrives in about…" / "Ready in about…": what
 * the restaurant promised, as it set it —
 * - delivery: the delivery zone's own time
 *   ("مدة التوصيل", the quote's eta), from the
 *   order to the door;
 * - pickup: the branch's "ready in at least".
 * Nothing set (or scheduled for later) → null.
 */
export function readyMinutes({ orderType, prepMinutes, deliveryMinutes, scheduled }: { orderType: OrderType | null; prepMinutes: number; deliveryMinutes: number | null; scheduled: boolean }): number | null {
  if (scheduled || !orderType) return null;

  const minutes = orderType === "delivery" ? deliveryMinutes : prepMinutes;
  const rounded = Math.round(Number(minutes ?? 0));

  return Number.isFinite(rounded) && rounded > 0 ? rounded : null;
}
