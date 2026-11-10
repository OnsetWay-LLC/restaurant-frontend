import {
  ORDER_STATUSES,
  TERMINAL_STATUSES,
  type Candidate,
  type CreateOrderBody,
  type DeliveryOrder,
  type DispatchBoard,
  type GeocodeReply,
  type OrderHistoryEntry,
  type OrderStatus,
  type Proof,
  type ProofStatus,
  type SlaTone,
  type Suggestion,
  type TrackingLink,
} from "./orders.types";

/*
 * ==========================================
 * DELIVERY ORDERS — pure logic (D1 §2–§3)
 * ==========================================
 */
type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});

const text = (value: unknown): string | null => (value === null || value === undefined || value === "" ? null : String(value));

const num = (value: unknown): number | null => {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

/*
 * [...] or { items: [...] } or { data: [...] }.
 */
export function listOf(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;

  const root = box(data);

  for (const key of ["items", "data", "rows", "results"]) {
    if (Array.isArray(root[key])) return root[key] as unknown[];
  }

  return [];
}

export function totalOf(data: unknown, fallback: number): number {
  const total = num(box(data).total);

  return total ?? fallback;
}

export const isStatus = (value: unknown): value is OrderStatus => typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);

export const isTerminal = (status: OrderStatus) => (TERMINAL_STATUSES as readonly string[]).includes(status);

export function slaOf(value: unknown): SlaTone {
  const raw = String(value ?? "").toLowerCase();

  if (["on_time", "ok", "green", "within"].includes(raw)) return "on_time";
  if (["at_risk", "warning", "amber", "risk"].includes(raw)) return "at_risk";
  if (["late", "breached", "red", "overdue"].includes(raw)) return "late";

  return "none";
}

function mapHistory(raw: unknown): OrderHistoryEntry[] {
  return listOf(raw)
    .map((row, index) => {
      const item = box(row);
      const to = text(item.to ?? item.to_status ?? item.status);

      if (!to) return null;

      return {
        key: String(item.id ?? index),
        from: text(item.from ?? item.from_status),
        to,
        at: text(item.occurred_at ?? item.at ?? item.created_at),
        reason: text(item.reason ?? item.note),
        by: text(item.by_name ?? item.actor_name ?? item.user_name),
      };
    })
    .filter((row): row is OrderHistoryEntry => row !== null);
}

export function mapOrder(raw: unknown): DeliveryOrder {
  const row = box(raw);
  const driver = box(row.driver);
  const address = box(row.address);
  const hasAddress = Object.keys(address).length > 0 || row.address_line1 !== undefined;
  const attempts = Array.isArray(row.attempts) ? row.attempts.length : (num(row.attempts) ?? num(row.attempt_count) ?? 0);
  const driverName = text(driver.name ?? driver.full_name ?? row.driver_name);

  return {
    id: String(row.id ?? ""),
    orderNo: String(row.order_no ?? row.number ?? ""),
    status: isStatus(row.status) ? row.status : "new",
    branchId: text(row.branch_id),
    branchName: text(row.branch_name ?? box(row.branch).name),
    recipientName: String(row.recipient_name ?? ""),
    recipientPhone: String(row.recipient_phone ?? ""),
    address: hasAddress
      ? {
          line1: String(address.line1 ?? row.address_line1 ?? ""),
          area: text(address.area ?? row.address_area),
          lat: num(address.lat ?? address.latitude ?? row.lat),
          lng: num(address.lng ?? address.longitude ?? row.lng),
        }
      : null,
    promisedAt: text(row.promised_at),
    originalPromisedAt: text(row.original_promised_at),
    deliveryFee: text(row.delivery_fee),
    cashToCollect: text(row.cash_to_collect),
    subtotal: text(row.subtotal),
    paymentMode: text(row.payment_mode),
    sla: slaOf(row.sla_status),
    driver: driverName || driver.id || row.driver_id ? { id: String(driver.id ?? row.driver_id ?? ""), name: driverName ?? "", phone: text(driver.phone) } : null,
    attempts,
    history: mapHistory(row.history),
    createdAt: text(row.created_at),
  };
}

export function mapOrders(data: unknown): DeliveryOrder[] {
  return listOf(data).map(mapOrder);
}

/*
 * The board: one column per open status
 * (the reply may be grouped already, or a
 * flat list).
 */
export function groupByStatus<T extends { status: OrderStatus }>(orders: readonly T[], statuses: readonly OrderStatus[]): Record<OrderStatus, T[]> {
  const out = Object.fromEntries(ORDER_STATUSES.map((status) => [status, [] as T[]])) as unknown as Record<OrderStatus, T[]>;

  for (const order of orders) {
    if (statuses.includes(order.status)) out[order.status].push(order);
  }

  return out;
}

export function boardOrders(data: unknown): DeliveryOrder[] {
  const root = box(data);

  if (root.columns && typeof root.columns === "object") {
    return Object.values(root.columns as Box).flatMap((column) => mapOrders(column));
  }

  const flat = listOf(data);

  if (flat.length) return flat.map(mapOrder);

  /*
   * { new: [...], confirmed: [...] }
   */
  return ORDER_STATUSES.flatMap((status) => mapOrders(root[status]).map((order) => ({ ...order, status })));
}

/*
 * The state machine (§2). "assigned" is
 * reached through dispatch, "failed" through
 * the fail action and "cancelled" through
 * cancel — they're not plain transitions.
 */
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed"],
  confirmed: ["preparing"],
  preparing: ["ready_for_dispatch"],
  ready_for_dispatch: [],
  assigned: ["picked_up"],
  picked_up: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  failed_delivery: [],
  returned: [],
  cancelled: [],
};

export function nextStatuses(status: OrderStatus): OrderStatus[] {
  return NEXT[status];
}

export interface OrderPermissions {
  manage: boolean;
  force: boolean;
  promise: boolean;
  assign: boolean;
  lateAddress: boolean;
}

export interface OrderActions {
  transitions: OrderStatus[];
  fail: boolean;
  decide: boolean;
  cancel: boolean;
  force: boolean;
  adjustPromise: boolean;
  changeAddress: boolean;
  assign: boolean;
  unassign: boolean;
  reject: boolean;
}

const ON_THE_ROAD: readonly OrderStatus[] = ["picked_up", "out_for_delivery"];

export const needsLateAddressPermission = (status: OrderStatus) => ON_THE_ROAD.includes(status);

export function orderActions(order: Pick<DeliveryOrder, "status" | "driver">, can: OrderPermissions): OrderActions {
  const { status } = order;
  const open = !isTerminal(status);
  const assigned = status === "assigned";

  return {
    transitions: can.manage ? nextStatuses(status) : [],
    fail: can.manage && status === "out_for_delivery",
    decide: can.manage && status === "failed_delivery",
    cancel: can.manage && open && !ON_THE_ROAD.includes(status),
    force: can.force && open,
    adjustPromise: can.promise && open,
    changeAddress: can.manage && open && (!ON_THE_ROAD.includes(status) || can.lateAddress),
    assign: can.assign && (status === "ready_for_dispatch" || status === "preparing" || status === "confirmed") && !order.driver,
    unassign: can.assign && assigned,
    reject: can.manage && assigned,
  };
}

// ---------- create ----------
export interface CreateOrderValues {
  branchId: string;
  customerId: string;
  addressId: string;
  line1: string;
  area: string;
  lat: string;
  lng: string;
  recipientName: string;
  recipientPhone: string;
  subtotal: string;
  discount: string;
  paymentMode: string;
}

export const EMPTY_CREATE: CreateOrderValues = {
  branchId: "",
  customerId: "",
  addressId: "",
  line1: "",
  area: "",
  lat: "",
  lng: "",
  recipientName: "",
  recipientPhone: "",
  subtotal: "",
  discount: "",
  paymentMode: "cod_cash",
};

const MONEY = /^\d+([.,]\d{1,4})?$/;
const PHONE = /^\+?[0-9 ()-]{7,20}$/;

export type CreateField = "branchId" | "address" | "recipientName" | "recipientPhone" | "subtotal" | "discount";

/*
 * Problems → i18n keys (orders.create.errors.*).
 */
export function createProblems(values: CreateOrderValues): Partial<Record<CreateField, string>> {
  const problems: Partial<Record<CreateField, string>> = {};

  if (!values.branchId) problems.branchId = "branch";
  if (!values.addressId) {
    if (!values.line1.trim()) problems.address = "address";
    else if (num(values.lat) === null || num(values.lng) === null) problems.address = "location";
  }
  if (!values.recipientName.trim()) problems.recipientName = "name";
  if (!PHONE.test(values.recipientPhone.trim())) problems.recipientPhone = "phone";
  if (!MONEY.test(values.subtotal.trim())) problems.subtotal = "amount";
  if (values.discount.trim() && !MONEY.test(values.discount.trim())) problems.discount = "amount";

  return problems;
}

const money = (value: string) => {
  const clean = value.trim().replace(",", ".");

  return clean ? clean : "0";
};

export function createBody(values: CreateOrderValues): CreateOrderBody {
  const body: CreateOrderBody = {
    branch_id: values.branchId,
    recipient_name: values.recipientName.trim(),
    recipient_phone: values.recipientPhone.trim(),
    subtotal: money(values.subtotal),
    discount_total: money(values.discount),
    payment_mode: values.paymentMode,
    source: "back_office",
  };

  if (values.customerId) body.customer_id = values.customerId;

  if (values.addressId) {
    body.address_id = values.addressId;
  } else {
    body.address = {
      line1: values.line1.trim(),
      ...(values.area.trim() ? { area: values.area.trim() } : {}),
      lat: Number(values.lat),
      lng: Number(values.lng),
    };
  }

  return body;
}

/*
 * Server codes the create form shows next to
 * a field instead of a toast.
 */
export const CREATE_FIELD_CODES: Record<string, CreateField> = {
  MAP_ADDRESS_NOT_GEOCODABLE: "address",
  DLV_ADDRESS_OUT_OF_ZONE: "address",
  DLV_ADDRESS_REQUIRED: "address",
  DLV_PHONE_INVALID: "recipientPhone",
  DLV_BELOW_MIN_ORDER: "subtotal",
};

// ---------- promise ----------
/*
 * Minutes late (positive) or left (negative)
 * against the promise; null without one.
 */
export function minutesPastPromise(promisedAt: string | null, now: number): number | null {
  if (!promisedAt) return null;

  const at = Date.parse(promisedAt);

  return Number.isFinite(at) ? Math.round((now - at) / 60_000) : null;
}

export function validPromiseMinutes(value: string): number | null {
  const minutes = Number(value);

  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 240 ? minutes : null;
}

// ---------- dispatch ----------
export function mapCandidates(data: unknown): Candidate[] {
  return listOf(data)
    .map((raw) => {
      const row = box(raw);
      const driver = box(row.driver);
      const id = text(row.driver_id ?? driver.id ?? row.id);

      if (!id) return null;

      return {
        driverId: id,
        name: String(row.driver_name ?? driver.name ?? row.name ?? ""),
        distanceKm: num(row.distance_km ?? (num(row.distance_m) !== null ? Number(row.distance_m) / 1000 : null)),
        etaMinutes: num(row.eta_minutes ?? row.eta_min ?? row.duration_min),
        activeOrders: num(row.active_orders ?? driver.active_orders),
        capacity: num(row.max_concurrent_orders ?? row.capacity ?? driver.max_concurrent_orders),
      };
    })
    .filter((row): row is Candidate => row !== null);
}

export function mapSuggestions(data: unknown): Suggestion[] {
  const root = box(data);
  const rows = listOf(Array.isArray(data) ? data : (root.groups ?? root.suggestions ?? root.batches ?? data));

  return rows.map((raw, index) => {
    const row = box(raw);
    const driver = box(row.driver);
    const orders = listOf(row.orders).map((order) => {
      const item = box(order);

      return { id: String(item.id ?? item.order_id ?? ""), orderNo: String(item.order_no ?? "") };
    });
    const ids = Array.isArray(row.order_ids) ? (row.order_ids as unknown[]).map(String) : [];

    for (const id of ids) {
      if (!orders.some((order) => order.id === id)) orders.push({ id, orderNo: "" });
    }

    return {
      key: String(row.id ?? index),
      driverId: text(row.driver_id ?? driver.id),
      driverName: text(row.driver_name ?? driver.name),
      orders: orders.filter((order) => order.id),
      note: text(row.reason ?? row.note ?? row.window_label),
    };
  });
}

export function mapDispatchBoard(data: unknown): DispatchBoard {
  const root = box(data);
  const unassigned = mapOrders(root.unassigned ?? root.ready ?? root.waiting ?? root.orders);
  const drivers = listOf(root.drivers).map((raw) => {
    const row = box(raw);
    const driver = box(row.driver);

    return {
      id: String(row.id ?? row.driver_id ?? driver.id ?? ""),
      name: String(row.name ?? row.driver_name ?? driver.name ?? ""),
      status: text(row.availability_status ?? row.status ?? driver.availability_status),
      orders: mapOrders(row.orders ?? row.active_orders_list),
    };
  });

  return { unassigned: unassigned.filter((order) => !order.driver), drivers };
}

// ---------- map ----------
export function mapGeocode(data: unknown): GeocodeReply {
  const root = box(data);
  const results = listOf(root.results)
    .map((raw) => {
      const row = box(raw);
      const lat = num(row.lat);
      const lng = num(row.lng);

      if (lat === null || lng === null) return null;

      return { label: String(row.label ?? ""), lat, lng, area: text(row.area), city: text(row.city) };
    })
    .filter((row): row is GeocodeReply["results"][number] => row !== null);

  return { results, limited: root.limited === true };
}

export function mapTrackingLink(data: unknown): TrackingLink | null {
  const row = box(data);
  const url = text(row.url) ?? text(row.path);

  return url ? { url, status: text(row.status), expiresAt: text(row.expires_at ?? row.ends_at) } : null;
}

export function mapProofStatus(data: unknown): ProofStatus {
  const row = box(data);
  const evidence = Array.isArray(row.evidence) ? (row.evidence as unknown[]).map((item) => (typeof item === "string" ? item : String(box(item).kind ?? ""))).filter(Boolean) : [];

  return { policy: String(row.policy ?? "any"), satisfied: row.satisfied === true, evidence };
}

export function mapProofs(data: unknown): Proof[] {
  return listOf(data).map((raw) => {
    const row = box(raw);

    return {
      id: String(row.id ?? ""),
      kind: String(row.kind ?? ""),
      capturedAt: text(row.captured_at ?? row.created_at),
      recipientName: text(row.recipient_name),
      fileApi: text(row.file_path_api),
    };
  });
}

export const OTP_PATTERN = /^\d{4,8}$/;
