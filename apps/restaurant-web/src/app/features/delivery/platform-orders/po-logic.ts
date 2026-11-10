/*
 * ==========================================
 * PLATFORM ORDERS — pure logic (D1_DLV §5,
 * N5_DLV_PLAT §3, §6)
 * ==========================================
 *
 * The contract names the fields but not
 * every shape: the readers below accept the
 * likely variants (flat names or nested
 * objects) and never throw.
 */
export type Box = Record<string, unknown>;

export const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});

export const str = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));

export const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

/*
 * A name from `x_name`, `x.name` or
 * `x.display_name`.
 */
export function nameOf(row: Box, key: string): string | null {
  const nested = box(row[key]);

  return str(row[`${key}_name`]) ?? str(nested.display_name) ?? str(nested.name);
}

/*
 * `{items, total}`, `{data, meta}` or a bare
 * array.
 */
export function pagedOf(data: unknown): { items: Box[]; total: number } {
  if (Array.isArray(data)) return { items: data.map(box), total: data.length };

  const outer = box(data);
  const items = Array.isArray(outer.items) ? outer.items : Array.isArray(outer.data) ? outer.data : Array.isArray(outer.rows) ? outer.rows : [];
  const total = num(outer.total) ?? num(box(outer.meta).total) ?? items.length;

  return { items: items.map(box), total };
}

// ---------- platform orders ----------
export const PO_STATUSES = ["new", "accepted", "preparing", "ready", "picked_up", "delivered", "rejected", "cancelled"] as const;
export type PoStatus = (typeof PO_STATUSES)[number];

/*
 * The steps staff can move an accepted order
 * through (`status {to}`); "ready" and
 * "picked up" are also sent to the platform
 * (N5 §4).
 */
export const PO_FORWARD: readonly PoStatus[] = ["preparing", "ready", "picked_up", "delivered"];

export const CANCEL_PARTIES = ["restaurant", "provider", "customer"] as const;
export type CancelParty = (typeof CANCEL_PARTIES)[number];

export const COLLECTION_MODES = ["provider_collects", "restaurant_collects"] as const;
export type CollectionMode = (typeof COLLECTION_MODES)[number];

export const STOCK_EFFECTS = ["none", "deducted", "returned", "kept_as_waste", "returned_resellable", "written_off"] as const;

export const RETURN_DISPOSITIONS = ["resellable", "waste"] as const;
export type ReturnDisposition = (typeof RETURN_DISPOSITIONS)[number];

export interface PoLine {
  key: string;
  code: string | null;
  name: string | null;
  quantity: number;
  unitPrice: string | null;
  total: string | null;
  mapped: boolean;
}

export interface PlatformOrder {
  id: string;
  providerId: string | null;
  providerName: string | null;
  branchName: string | null;
  orderRef: string;
  status: string;
  collectionMode: string | null;
  placedAt: string | null;
  promoCode: string | null;
  subtotal: string | null;
  total: string | null;
  commissionAmount: string | null;
  commissionTax: string | null;
  promoShare: string | null;
  expectedNetPayout: string | null;
  stockEffect: string | null;
  revenuePosted: boolean;
  revenuePostError: string | null;
  platformStatus: string | null;
  platformStatusAt: string | null;
  cancelParty: string | null;
  cancelReason: string | null;
  rejectReason: string | null;
  stockReturned: boolean;
  lines: PoLine[];
}

export function mapPlatformOrder(raw: unknown): PlatformOrder {
  const row = box(raw);
  const lines = Array.isArray(row.lines) ? row.lines : Array.isArray(row.items) ? row.items : [];

  return {
    id: String(row.id ?? ""),
    providerId: str(row.provider_id) ?? str(box(row.provider).id),
    providerName: nameOf(row, "provider"),
    branchName: nameOf(row, "branch"),
    orderRef: str(row.provider_order_id) ?? str(row.external_order_id) ?? str(row.order_no) ?? "—",
    status: str(row.status) ?? "new",
    collectionMode: str(row.collection_mode),
    placedAt: str(row.placed_at) ?? str(row.created_at),
    promoCode: str(row.promo_code),
    subtotal: str(row.subtotal) ?? str(row.gross_amount),
    total: str(row.total) ?? str(row.grand_total),
    commissionAmount: str(row.commission_amount),
    commissionTax: str(row.commission_tax),
    promoShare: str(row.promo_share),
    expectedNetPayout: str(row.expected_net_payout),
    stockEffect: str(row.stock_effect),
    revenuePosted: Boolean(row.revenue_je_id),
    revenuePostError: str(row.revenue_post_error),
    platformStatus: str(row.platform_status),
    platformStatusAt: str(row.platform_status_at),
    cancelParty: str(row.cancel_party) ?? str(row.cancelled_by),
    cancelReason: str(row.cancel_reason),
    rejectReason: str(row.reject_reason),
    stockReturned: Boolean(row.stock_returned_at ?? row.stock_returned),
    lines: lines.map((value, index) => {
      const line = box(value);

      return {
        key: String(line.id ?? index),
        code: str(line.external_code) ?? str(line.code),
        name: str(line.menu_item_name) ?? str(line.item_name) ?? str(line.name),
        quantity: num(line.quantity) ?? 0,
        unitPrice: str(line.unit_price),
        total: str(line.line_total) ?? str(line.total),
        mapped: line.mapped === false || line.unmapped === true ? false : line.menu_item_id !== null || line.mapped === true,
      };
    }),
  };
}

export interface PoPermissions {
  manage: boolean;
  platform: boolean;
}

/*
 * What staff may do from the order sheet.
 */
export function poActions(order: PlatformOrder, can: PoPermissions) {
  const status = order.status;
  const closed = status === "rejected" || status === "cancelled" || status === "delivered";
  const forward = PO_FORWARD.slice(Math.max(0, PO_FORWARD.indexOf(status as PoStatus) + 1));

  return {
    accept: can.manage && status === "new",
    reject: can.manage && status === "new",
    advance: can.manage && !closed && status !== "new" ? forward : [],
    cancel: can.manage && !closed,
    postRevenue: can.manage && status === "delivered" && !order.revenuePosted,
    returnStock: can.platform && (status === "cancelled" || status === "delivered") && order.stockEffect === "kept_as_waste" && !order.stockReturned,
  };
}

/*
 * Unmapped lines come back with the 422
 * (`details.unmapped` / `details.codes`).
 */
export function unmappedCodes(details: unknown): string[] {
  const data = box(details);
  const raw = data.unmapped ?? data.codes ?? data.external_codes ?? data.items;

  if (!Array.isArray(raw)) return [];

  return raw.map((entry) => (typeof entry === "object" ? str(box(entry).external_code) ?? str(box(entry).code) : str(entry))).filter((code): code is string => Boolean(code));
}

// ---------- manual entry ----------
export interface ManualLine {
  code: string;
  quantity: string;
  unitPrice: string;
}

export interface ManualValues {
  providerId: string;
  branchId: string;
  orderRef: string;
  collectionMode: CollectionMode;
  placedAt: string;
  promoCode: string;
  lines: ManualLine[];
}

const AMOUNT = /^\d+(\.\d{1,4})?$/;
const QTY = /^\d+(\.\d{1,3})?$/;

export type ManualProblem = "provider" | "branch" | "orderRef" | "placedAt" | "lines" | "lineCode" | "lineQty" | "linePrice";

export function manualProblems(values: ManualValues): ManualProblem[] {
  const problems: ManualProblem[] = [];

  if (!values.providerId) problems.push("provider");
  if (!values.branchId) problems.push("branch");
  if (!values.orderRef.trim()) problems.push("orderRef");
  if (!values.placedAt || Number.isNaN(new Date(values.placedAt).getTime())) problems.push("placedAt");

  const lines = values.lines.filter((line) => line.code.trim() || line.quantity.trim() || line.unitPrice.trim());

  if (!lines.length) problems.push("lines");
  if (lines.some((line) => !line.code.trim())) problems.push("lineCode");
  if (lines.some((line) => !QTY.test(line.quantity.trim()) || Number(line.quantity) <= 0)) problems.push("lineQty");
  if (lines.some((line) => line.unitPrice.trim() !== "" && !AMOUNT.test(line.unitPrice.trim()))) problems.push("linePrice");

  return problems;
}

export function manualBody(values: ManualValues) {
  return {
    provider_id: values.providerId,
    branch_id: values.branchId,
    provider_order_id: values.orderRef.trim(),
    collection_mode: values.collectionMode,
    placed_at: new Date(values.placedAt).toISOString(),
    lines: values.lines
      .filter((line) => line.code.trim())
      .map((line) => ({
        external_code: line.code.trim(),
        quantity: Number(line.quantity),
        ...(line.unitPrice.trim() ? { unit_price: line.unitPrice.trim() } : {}),
      })),
    ...(values.promoCode.trim() ? { promo_code: values.promoCode.trim() } : {}),
  };
}

// ---------- webhook events ----------
export interface WebhookEvent {
  id: string;
  providerName: string | null;
  eventType: string | null;
  status: string;
  error: string | null;
  attempts: number;
  receivedAt: string | null;
  orderRef: string | null;
}

export function mapWebhookEvent(raw: unknown): WebhookEvent {
  const row = box(raw);

  return {
    id: String(row.id ?? ""),
    providerName: nameOf(row, "provider"),
    eventType: str(row.event_type) ?? str(row.type),
    status: str(row.status) ?? "received",
    error: str(row.error) ?? str(row.last_error) ?? str(row.error_message),
    attempts: num(row.attempts) ?? num(row.attempt_count) ?? 0,
    receivedAt: str(row.received_at) ?? str(row.created_at),
    orderRef: str(row.provider_order_id) ?? str(row.external_order_id),
  };
}

export const canRetryEvent = (event: WebhookEvent) => event.status === "failed" || event.status === "error" || event.status === "dead_letter";
