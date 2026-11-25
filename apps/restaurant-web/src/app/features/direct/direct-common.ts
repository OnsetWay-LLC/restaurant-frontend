import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  menuGet,
  menuSend,
} from "../menu/menu-common";

/*
 * ==========================================
 * DIRECT CHANNELS — STAFF SIDE (C1 DRC §7, §9)
 * ==========================================
 *
 * The restaurant's own online ordering (web /
 * app), its orders on the way to the POS, and
 * table bookings. Queries live under
 * ["direct", …].
 */
export const DRC = {
  settings: "drc.settings.manage",
  orderView: "drc.order.view",
  orderManage: "drc.order.manage",
  reservations: "drc.reservation.manage",
} as const;

// ---------- reservations (§9) ----------
export interface Reservation {
  id: string;
  code: string;
  status: string;
  party_size: number;
  starts_at: string;
  ends_at: string;
  // the server sends guest_name / guest_phone (name / phone kept for older replies)
  guest_name?: string | null;
  guest_phone?: string | null;
  name?: string | null;
  phone?: string | null;
  notes?: string | null;
  customer_name?: string | null;
  table_code?: string | null;
}

export const reservationName = (row: Reservation) => (row.customer_name || row.guest_name || row.name || "").trim();

export const reservationPhone = (row: Reservation) => (row.guest_phone || row.phone || "").trim();

export interface ReservationSettings {
  enabled: boolean;
  slot_minutes: number;
  duration_minutes: number;
  open_time: string;
  close_time: string;
  max_party_size: number;
  advance_days: number;
  min_notice_minutes: number;
  capacity_percent: number;
}

export const RESERVATION_STATUSES = ["booked", "seated", "completed", "cancelled", "no_show"] as const;

export const canCancelReservation = (row: Pick<Reservation, "status">) => row.status === "booked";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

type ReservationField = "slot" | "duration" | "open" | "close" | "party" | "advance" | "notice" | "capacity";

/*
 * Whole numbers in range, HH:MM times, and the
 * day opens before it closes.
 */
export function reservationProblems(values: Record<ReservationField, string>): Partial<Record<ReservationField, string>> {
  const out: Partial<Record<ReservationField, string>> = {};
  const within = (value: string, min: number, max: number) => /^\d+$/.test(value) && Number(value) >= min && Number(value) <= max;

  if (!within(values.slot, 5, 240)) out.slot = "reservations.errors.slot";
  if (!within(values.duration, 15, 720)) out.duration = "reservations.errors.duration";
  if (!TIME.test(values.open)) out.open = "reservations.errors.time";
  if (!TIME.test(values.close)) out.close = "reservations.errors.time";
  else if (TIME.test(values.open) && values.close <= values.open) out.close = "reservations.errors.closeBeforeOpen";
  if (!within(values.party, 1, 500)) out.party = "reservations.errors.party";
  if (!within(values.advance, 0, 365)) out.advance = "reservations.errors.advance";
  if (!within(values.notice, 0, 10080)) out.notice = "reservations.errors.notice";
  if (!within(values.capacity, 1, 100)) out.capacity = "reservations.errors.capacity";

  return out;
}

/*
 * Bookings of a day, earliest first, with the
 * seats they hold.
 */
export function daySummary(rows: readonly Reservation[]): { bookings: number; seats: number } {
  const live = rows.filter((row) => row.status !== "cancelled" && row.status !== "no_show");

  return { bookings: live.length, seats: live.reduce((sum, row) => sum + (Number(row.party_size) || 0), 0) };
}

// ---------- online orders (§5, §7) ----------
export type DirectStatus = "awaiting_payment" | "received" | "accepted" | "preparing" | "ready" | "completed" | "cancelled" | "rejected" | "payment_failed";

export const DIRECT_STATUSES: readonly DirectStatus[] = ["awaiting_payment", "received", "accepted", "preparing", "ready", "completed", "cancelled", "rejected", "payment_failed"];

export interface DirectOrderLine {
  line_id?: string;
  item_id: string;
  name: string;
  names?: Record<string, string>;
  quantity: number | string;
  unit_price?: string;
  line_total?: string;
  notes?: string | null;
  modifiers?: { name: string; price_delta?: string }[];
}

export interface DirectOrder {
  id: string;
  order_no: string;
  status: DirectStatus;
  order_status?: string | null;
  branch?: { code: string; name: string } | null;
  channel: "web" | "app" | string;
  order_type: "delivery" | "pickup" | "dine_in";
  scheduled_for: string | null;
  eta_minutes?: number | null;
  currency_code: string;
  subtotal?: string;
  discount_total?: string;
  delivery_fee?: string;
  total: string;
  coupon_code?: string | null;
  payment_method: "cod" | "online";
  payment_status: "cod_due" | "pending" | "paid" | "failed" | "refunded";
  delivery_address?: { line1?: string; line2?: string | null; city?: string | null; area?: string | null; building?: string | null; notes?: string | null } | null;
  notes?: string | null;
  created_at: string;
  lines?: DirectOrderLine[];
  pos_order_id: string | null;
  pos_error: string | null;
  pos_attempts: number;
  guest_name: string | null;
  guest_phone: string | null;
  customer_name?: string | null;
}

/*
 * Not in the POS yet (no open shift…): the
 * staff can send it again by hand.
 */
export const canPush = (row: Pick<DirectOrder, "pos_order_id" | "status">) => !row.pos_order_id && row.status !== "cancelled" && row.status !== "rejected" && row.status !== "payment_failed";

export const canCancelDirect = (row: Pick<DirectOrder, "status">) => ["awaiting_payment", "received", "accepted"].includes(row.status);

export const canRejectDirect = (row: Pick<DirectOrder, "status">) => row.status === "received" || row.status === "awaiting_payment";

export function pageOfOrders(data: unknown, page: number, limit: number): { items: DirectOrder[]; total: number } {
  if (Array.isArray(data)) return { items: data as DirectOrder[], total: data.length };

  const box = (data && typeof data === "object" ? data : {}) as { items?: unknown; total?: unknown };
  const items = Array.isArray(box.items) ? (box.items as DirectOrder[]) : [];

  return { items, total: Number(box.total) || (page - 1) * limit + items.length };
}

// ---------- online settings (§7) ----------
export interface DirectSettings {
  online_enabled: boolean;
  accept_delivery: boolean;
  accept_pickup: boolean;
  accept_dine_in: boolean;
  accept_scheduled: boolean;
  min_prep_minutes: number;
  schedule_max_days: number;
  cod_enabled: boolean;
  cod_max_amount: string | number | null;
  online_payment_enabled: boolean;
  guest_checkout_enabled: boolean;
  require_allergen_ack: boolean;
  allergen_notice: { ar?: string; en?: string } | null;
  pos_terminal_id: string | null;
  pos_user_id: string | null;
  auto_send_to_kitchen: boolean;
}

export function directSettingsProblems(values: { prep: string; days: string; codMax: string }): Partial<Record<"prep" | "days" | "codMax", string>> {
  const out: Partial<Record<"prep" | "days" | "codMax", string>> = {};

  if (!/^\d+$/.test(values.prep) || Number(values.prep) > 1440) out.prep = "online.errors.prep";
  if (!/^\d+$/.test(values.days) || Number(values.days) > 60) out.days = "online.errors.days";
  if (values.codMax.trim() && !(/^\d+(\.\d{1,3})?$/.test(values.codMax.trim()) && Number(values.codMax) > 0)) out.codMax = "online.errors.amount";

  return out;
}

// ---------- plumbing ----------
function useDirectMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["direct"] });
    },
  });
}

export const useReservations = (params: { branch_id: string; date: string; status?: string }) =>
  useQuery({
    queryKey: ["direct", "reservations", params],
    queryFn: async () => {
      const data = await menuGet<unknown>("/direct/reservations", params);
      const list = Array.isArray(data) ? data : Array.isArray((data as { items?: unknown })?.items) ? (data as { items: unknown[] }).items : [];

      return (list as Reservation[]).sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    },
    enabled: Boolean(params.branch_id),
    placeholderData: keepPreviousData,
  });

export const useCancelReservation = () => useDirectMutation(({ id, reason }: { id: string; reason: string }) => menuSend<Reservation>("post", `/direct/reservations/${id}/cancel`, { reason }));

export const useReservationSettings = (branchId: string, enabled = true) =>
  useQuery({ queryKey: ["direct", "reservation-settings", branchId], queryFn: () => menuGet<ReservationSettings>("/direct/reservation-settings", { branch_id: branchId }), enabled: Boolean(branchId) && enabled });

export const useSaveReservationSettings = () =>
  useDirectMutation(({ branchId, body }: { branchId: string; body: Partial<ReservationSettings> }) => menuSend<ReservationSettings>("put", `/direct/reservation-settings?branch_id=${branchId}`, body));

export const useDirectOrders = (params: { branch_id: string; status?: string; unlinked?: boolean; page: number; limit: number }) =>
  useQuery({
    queryKey: ["direct", "orders", params],
    queryFn: async () => pageOfOrders(await menuGet<unknown>("/direct/orders", params), params.page, params.limit),
    enabled: Boolean(params.branch_id),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

export const useDirectOrder = (id: string | null) => useQuery({ queryKey: ["direct", "order", id], queryFn: () => menuGet<DirectOrder>(`/direct/orders/${id}`), enabled: Boolean(id) });

export const useDirectOrderAction = () =>
  useDirectMutation(({ id, action, reason }: { id: string; action: "push" | "cancel" | "reject"; reason?: string }) => menuSend<DirectOrder>("post", `/direct/orders/${id}/${action}`, action === "push" ? {} : { ...(reason ? { reason } : {}) }));

export const useDirectSettings = (branchId: string) => useQuery({ queryKey: ["direct", "settings", branchId], queryFn: () => menuGet<DirectSettings>("/direct/settings", { branch_id: branchId }), enabled: Boolean(branchId) });

export const useSaveDirectSettings = () => useDirectMutation(({ branchId, body }: { branchId: string; body: Partial<DirectSettings> }) => menuSend<DirectSettings>("put", `/direct/settings?branch_id=${branchId}`, body));

/*
 * The last start time the booking link offers:
 * a booking must end by closing, on the slot grid
 * from the first time ("10:00", "23:00", 30, 90 →
 * "21:30"). Nothing fits → null.
 */
export function lastBookingStart(open: string, close: string, slotMinutes: number, durationMinutes: number): string | null {
  const minutes = (value: string) => {
    const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());

    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const from = minutes(open);
  const until = minutes(close);

  if (from === null || until === null || !(slotMinutes > 0) || !(durationMinutes > 0)) return null;

  const latest = until - durationMinutes;

  if (latest < from) return null;

  const start = from + Math.floor((latest - from) / slotMinutes) * slotMinutes;

  return `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
}
