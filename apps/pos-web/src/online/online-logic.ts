/*
 * ==========================================
 * ONLINE ORDERS AT THE POS — RULES
 * ==========================================
 *
 * An order from the restaurant's website / app
 * (C1 DRC) lands on the branch's POS: it rings
 * until a cashier accepts it — that cashier's
 * POS order, sent to the kitchen — so the order
 * is theirs, not a fixed "service employee"'s.
 */
type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);
const num = (value: unknown): number => (Number.isFinite(Number(value)) ? Number(value) : 0);

export const ONLINE_STATUSES = ["awaiting_payment", "received", "accepted", "preparing", "ready", "completed", "cancelled", "rejected", "payment_failed"] as const;

export type OnlineStatus = (typeof ONLINE_STATUSES)[number];

export interface OnlineLine {
  itemId: string;
  name: string;
  names: Record<string, string>;
  quantity: number;
  lineTotal: string;
  modifiers: { groupId: string; optionId: string; name: string }[];
  notes: string | null;
}

export interface OnlineOrder {
  id: string;
  orderNo: string;
  status: OnlineStatus;
  orderType: "delivery" | "pickup" | "dine_in";
  total: string;
  deliveryFee: string;
  currency: string;
  paymentMethod: string;
  paymentStatus: string;
  guestName: string | null;
  guestPhone: string | null;
  address: string | null;
  addressNotes: string | null;
  notes: string | null;
  createdAt: string;
  scheduledFor: string | null;
  posOrderId: string | null;
  lines: OnlineLine[] | null;
}

const statusOf = (value: unknown): OnlineStatus => ((ONLINE_STATUSES as readonly unknown[]).includes(value) ? (value as OnlineStatus) : "received");

function readLine(value: unknown): OnlineLine | null {
  const row = box(value);
  const itemId = text(row.item_id);

  if (!itemId) return null;

  const names = Object.fromEntries(Object.entries(box(row.names)).filter((entry): entry is [string, string] => typeof entry[1] === "string" && Boolean(entry[1].trim())));

  return {
    itemId,
    name: text(row.name) ?? names.ar ?? names.en ?? "",
    names,
    quantity: Math.max(1, Math.round(num(row.quantity)) || 1),
    lineTotal: String(row.line_total ?? "0"),
    modifiers: (Array.isArray(row.modifiers) ? row.modifiers : []).flatMap((entry) => {
      const modifier = box(entry);
      const groupId = text(modifier.group_id);
      const optionId = text(modifier.option_id);

      return groupId && optionId ? [{ groupId, optionId, name: text(modifier.name) ?? "" }] : [];
    }),
    notes: text(row.notes),
  };
}

export function readOnlineOrder(value: unknown): OnlineOrder | null {
  const row = box(value);
  const id = text(row.id);

  if (!id) return null;

  const address = box(row.delivery_address);
  const where = [address.line1, address.line2, address.building, address.area, address.city].map(text).filter(Boolean).join("، ");
  const type = row.order_type === "pickup" || row.order_type === "dine_in" ? row.order_type : "delivery";

  return {
    id,
    orderNo: text(row.order_no) ?? "",
    status: statusOf(row.status),
    orderType: type,
    total: String(row.total ?? "0"),
    deliveryFee: String(row.delivery_fee ?? "0"),
    currency: text(row.currency_code) ?? "JOD",
    paymentMethod: text(row.payment_method) ?? "cod",
    paymentStatus: text(row.payment_status) ?? "",
    guestName: text(row.guest_name) ?? text(box(row.customer).name),
    guestPhone: text(row.guest_phone) ?? text(box(row.customer).phone),
    address: type === "delivery" && where ? where : null,
    addressNotes: text(address.notes),
    notes: text(row.notes),
    createdAt: text(row.created_at) ?? "",
    scheduledFor: text(row.scheduled_for),
    posOrderId: text(row.pos_order_id),
    lines: Array.isArray(row.lines) ? row.lines.map(readLine).filter((line): line is OnlineLine => line !== null) : null,
  };
}

export function readOnlineOrders(data: unknown): OnlineOrder[] {
  const root = box(data);
  const rows = Array.isArray(data) ? data : Array.isArray(root.items) ? root.items : Array.isArray(box(root.data).items) ? (box(root.data).items as unknown[]) : [];

  return rows.map(readOnlineOrder).filter((row): row is OnlineOrder => row !== null);
}

/*
 * New = waiting for a cashier: placed (cash
 * due, or paid online) and not on a POS yet.
 */
export const isNewOnline = (order: Pick<OnlineOrder, "status" | "posOrderId">) => order.status === "received" && !order.posOrderId;

export type OnlineGroup = "new" | "kitchen" | "ready" | "done";

export function groupOf(order: Pick<OnlineOrder, "status" | "posOrderId">): OnlineGroup {
  if (isNewOnline(order)) return "new";
  if (order.status === "ready") return "ready";
  if (["completed", "cancelled", "rejected", "payment_failed"].includes(order.status)) return "done";
  if (order.status === "awaiting_payment") return "done";

  return "kitchen";
}

/*
 * The screen's order: new first (oldest first,
 * they waited longest), then the rest newest
 * first.
 */
export function sortOnline(rows: readonly OnlineOrder[]): OnlineOrder[] {
  const rank: Record<OnlineGroup, number> = { new: 0, ready: 1, kitchen: 2, done: 3 };

  return [...rows].sort((a, b) => {
    const ga = rank[groupOf(a)];
    const gb = rank[groupOf(b)];

    if (ga !== gb) return ga - gb;

    return ga === 0 ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt);
  });
}

/*
 * The POS order's note: the online number, who,
 * where — what the kitchen ticket and the
 * receipt show.
 */
export function posNoteFor(order: OnlineOrder, words: { web: string; delivery: string; pickup: string }): string {
  const who = [order.guestName, order.guestPhone].filter(Boolean).join(" ");
  const where = order.orderType === "delivery" ? `${words.delivery}: ${order.address ?? ""}${order.addressNotes ? ` (${order.addressNotes})` : ""}` : words.pickup;

  return [`${words.web} ${order.orderNo}`, who, where, order.notes].filter(Boolean).join(" | ").slice(0, 500);
}

// minutes since the order came in
export function waitedMinutes(createdAt: string, now: number): number {
  const at = Date.parse(createdAt);

  return Number.isFinite(at) ? Math.max(0, Math.floor((now - at) / 60_000)) : 0;
}
