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

import {
  guestUrl,
} from "./dining-common";

/*
 * ==========================================
 * KIOSK — STAFF SIDE (Q1 v1.0 §4, X1 §14–§17)
 * ==========================================
 *
 * Kiosk devices (a POS terminal of kind
 * "kiosk", known by its device token), their
 * card reader, and the kiosk's orders with late
 * card approvals that need a refund. Queries
 * live under ["dining", "kiosk", …].
 */
export const KSK = {
  view: "pos.kiosk.view",
  manage: "pos.kiosk.manage",
} as const;

export interface KioskDevice {
  id: string;
  name: string;
  code?: string | null;
  status?: string;
  kind?: "kiosk" | "pos";
  card_device_ref: string | null;
  last_seen_at?: string | null;
  device_token?: string;
}

export type KioskOrderStatus = "awaiting_payment" | "confirmed" | "payment_declined" | "cancelled";

export type RefundStatus = "pending" | "refunded" | "manual_required" | "failed" | "resolved";

export interface KioskOrderRow {
  id: string;
  order_no: string;
  status: KioskOrderStatus;
  payment: "card" | "counter";
  order_type: "dine_in" | "takeaway";
  name: string | null;
  total: string;
  currency_code: string;
  decline_reason: string | null;
  attempts: number;
  created_at: string;
  pos_order_id: string | null;
  card_txn_ref: string | null;
  paid_at: string | null;
  kitchen_sent_at: string | null;
  payment_recorded_at: string | null;
  pos_error: string | null;
  refund_status: RefundStatus | null;
  refund_note: string | null;
  refund_attempts: number;
  late_approval_at: string | null;
  terminal_name?: string | null;
}

export const KIOSK_STATUSES: readonly KioskOrderStatus[] = ["awaiting_payment", "confirmed", "payment_declined", "cancelled"];

export const REFUND_FILTERS = ["any", "pending", "refunded", "manual_required", "failed", "resolved"] as const;

/*
 * The pairing link: the kiosk opens it once and
 * keeps the token; it travels in the #fragment,
 * so it never reaches a server or its logs.
 */
export function kioskPairUrl(token: string, origin?: string): string {
  return `${guestUrl("/kiosk", origin)}#device=${encodeURIComponent(token)}`;
}

/*
 * Something the manager must act on: a card
 * taken but the kitchen or the payment record
 * failed (`pos_error`), or a late approval whose
 * refund isn't done.
 */
export function needsAttention(row: Pick<KioskOrderRow, "status" | "pos_error" | "refund_status">): "pos_error" | "refund" | null {
  if (row.refund_status && row.refund_status !== "refunded" && row.refund_status !== "resolved") return "refund";

  return row.status === "confirmed" && row.pos_error ? "pos_error" : null;
}

export const canRetryRefund = (row: Pick<KioskOrderRow, "refund_status">) => row.refund_status === "failed" || row.refund_status === "manual_required" || row.refund_status === "pending";

export const canResolveRefund = (row: Pick<KioskOrderRow, "refund_status">) => Boolean(row.refund_status) && row.refund_status !== "resolved" && row.refund_status !== "refunded";

export const canCancelKioskOrder = (row: Pick<KioskOrderRow, "status">) => row.status === "awaiting_payment" || row.status === "payment_declined";

export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const inner = ["items", "data", "rows", "orders", "devices"].map((key) => box[key]).find(Array.isArray);

  return (inner ?? []) as T[];
}

// ---------- plumbing ----------
function useKioskMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["dining", "kiosk"] });
    },
  });
}

export const useKioskDevices = (branchId: string, enabled = true) =>
  useQuery({ queryKey: ["dining", "kiosk", "devices", branchId], queryFn: async () => listOf<KioskDevice>(await menuGet<unknown>("/pos/kiosk/devices", { branch_id: branchId })), enabled: Boolean(branchId) && enabled, placeholderData: keepPreviousData });

/*
 * A new kiosk is a POS terminal of kind
 * "kiosk"; its token comes back once.
 */
export const useCreateKiosk = () => useKioskMutation((body: { branch_id: string; name: string }) => menuSend<KioskDevice>("post", "/pos/terminals", { ...body, kind: "kiosk" }));

/*
 * The kiosk's link can't be shown again (the
 * server keeps only a hash of the token), so
 * "show the link" makes a NEW token: the old
 * link stops working and the kiosk screen
 * opens the new one.
 */
export const useRotateKiosk = () => useKioskMutation((id: string) => menuSend<KioskDevice>("post", `/pos/terminals/${id}/actions/rotate-token`));

export const useSetCardReader = () => useKioskMutation(({ id, ref }: { id: string; ref: string | null }) => menuSend<KioskDevice>("put", `/pos/kiosk/devices/${id}`, { card_device_ref: ref }));

export const useKioskOrders = (params: { branch_id: string; status?: string; refund_status?: string; limit?: number }) =>
  useQuery({
    queryKey: ["dining", "kiosk", "orders", params],
    queryFn: async () => listOf<KioskOrderRow>(await menuGet<unknown>("/pos/kiosk/orders", params)),
    enabled: Boolean(params.branch_id),
    placeholderData: keepPreviousData,
    refetchInterval: 15_000,
  });

export const useCancelKioskOrder = () => useKioskMutation(({ id, reason }: { id: string; reason: string }) => menuSend<KioskOrderRow>("post", `/pos/kiosk/orders/${id}/cancel`, { reason }));

export const useRefundRetry = () => useKioskMutation((id: string) => menuSend<KioskOrderRow>("post", `/pos/kiosk/orders/${id}/refund-retry`));

export const useRefundResolved = () => useKioskMutation(({ id, note }: { id: string; note: string }) => menuSend<KioskOrderRow>("post", `/pos/kiosk/orders/${id}/refund-resolved`, { note }));
