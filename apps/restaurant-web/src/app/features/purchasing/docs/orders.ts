import {
  z,
} from "zod";

import type {
  DocumentApprovalDto,
} from "../../approvals/approvals.types";

import {
  apiGet,
  apiSend,
  toNumber,
  usePurMutation,
  usePurQuery,
  type Page,
} from "../pur-api";

import {
  lineSchema,
  optionalDay,
  type DocEvent,
  type LineValues,
  type OrderStatus,
} from "./doc-common";

/*
 * ==========================================
 * PURCHASE ORDERS (PUR v1.1 §6)
 * ==========================================
 *
 * draft → pending_approval → approved → sent →
 * partially_received → received → invoiced;
 * closed, cancelled, superseded.
 *
 * A line with no price or tax group takes the
 * supplier's agreed one (BR-PUR-01). Signing
 * goes through the approvals engine (pur_order).
 */
export interface OrderLine {
  id: string;
  line_no: number;
  item_id: string;
  uom_id: string;
  qty_ordered: string;
  qty_received: string;
  qty_invoiced: string;
  unit_price: string | null;
  tax_group_code: string | null;
  tax_rate: string | null;
  net_amount: string;
  tax_amount: string;
  line_total: string;
  notes: string | null;
  item_sku: string | null;
  item_name: string | null;
  uom_code: string | null;
  uom_symbol: string | null;
  /*
   * PUR Gaps §3: the agreement behind the
   * price (null without one).
   */
  supplier_item_id?: string | null;
  agreed_price?: string | null;
  price_diff?: string | null;
  price_source?: PriceSource | null;
}

export type PriceSource = "agreed" | "agreed_expired" | "manual";

export const PRICE_SOURCE_TONE: Record<PriceSource, "success" | "warning" | "neutral"> = {
  agreed: "success",
  agreed_expired: "warning",
  manual: "neutral",
};

export interface OrderListItem {
  id: string;
  po_number: string;
  supplier_id: string;
  warehouse_id: string;
  status: OrderStatus;
  order_date: string;
  expected_date: string | null;
  payment_terms_days: number | null;
  currency_code: string | null;
  subtotal: string;
  tax_total: string;
  total: string;
  revision_no: number;
  revision_of_id: string | null;
  superseded_by_id: string | null;
  revision_reason: string | null;
  supplier_reference: string | null;
  notes: string | null;
  rejected_reason: string | null;
  close_reason: string | null;
  cancel_reason: string | null;
  supplier_name: string | null;
  branch_name: string | null;
  warehouse_name: string | null;
}

export interface PurchaseOrder extends OrderListItem {
  lines: OrderLine[];
  approval?: DocumentApprovalDto | null;
  events?: DocEvent[];
}

export interface OrderProgress {
  lines: {
    line_id: string;
    item_name: string | null;
    uom_code: string | null;
    qty_ordered: string;
    qty_received: string;
    qty_invoiced: string;
    qty_remaining_to_receive: string;
    qty_received_not_invoiced: string;
    percent_received: string;
  }[];
  totals: { percent_received: string };
}

export interface SupplierLookup {
  supplier_item_id: string;
  agreed_price: string | null;
  tax_group_code: string | null;
  min_order_qty: string | null;
  lead_time_days: number | null;
  below_min_order_qty: boolean;
  /*
   * PUR Gaps §2: no agreement in force but an
   * ended one → that one, expired.
   */
  expired?: boolean;
  valid_from?: string | null;
  valid_to?: string | null;
}

export const orderSchema = z
  .object({
    supplier_id: z.string().min(1, "docs.errors.supplier"),
    warehouse_id: z.string().min(1, "docs.errors.warehouse"),
    order_date: optionalDay,
    expected_date: optionalDay,
    payment_terms_days: z.string().trim().refine((value) => !value || (/^\d+$/.test(value) && Number(value) <= 365), "docs.errors.terms"),
    supplier_reference: z.string().trim().max(100, "docs.errors.tooLong"),
    notes: z.string().trim().max(500, "docs.errors.tooLong"),
    lines: z.array(lineSchema).min(1, "docs.errors.noLines").max(300, "docs.errors.tooManyLines"),
  })
  .superRefine((values, context) => {
    if (values.order_date && values.expected_date && values.expected_date < values.order_date) {
      context.addIssue({ code: "custom", path: ["expected_date"], message: "docs.errors.expectedDate" });
    }
  });

export type OrderValues = z.infer<typeof orderSchema>;

export function orderValues(order: PurchaseOrder): OrderValues {
  const plain = (value: string | null) => (value === null ? "" : String(Number(value)));

  return {
    supplier_id: order.supplier_id,
    warehouse_id: order.warehouse_id,
    order_date: order.order_date,
    expected_date: order.expected_date ?? "",
    payment_terms_days: order.payment_terms_days === null ? "" : String(order.payment_terms_days),
    supplier_reference: order.supplier_reference ?? "",
    notes: order.notes ?? "",
    lines: order.lines.map(
      (line): LineValues => ({
        key: line.id,
        item_id: line.item_id,
        item_name: line.item_name ?? "",
        uom_id: line.uom_id,
        qty: plain(line.qty_ordered),
        unit_price: plain(line.unit_price),
        tax_group_code: line.tax_group_code ?? "",
        notes: line.notes ?? "",
      }),
    ),
  };
}

/*
 * An empty price or tax group stays out, so
 * the server takes the agreed one. On an edit
 * an emptied date, reference or note is
 * cleared with null (§6.5).
 */
export function orderBody(values: OrderValues, editing = false) {
  const clear = (key: string, value: string) => (value ? { [key]: value } : editing ? { [key]: null } : {});

  return {
    supplier_id: values.supplier_id,
    warehouse_id: values.warehouse_id,
    ...(values.order_date ? { order_date: values.order_date } : {}),
    ...clear("expected_date", values.expected_date),
    ...(values.payment_terms_days ? { payment_terms_days: Number(values.payment_terms_days) } : {}),
    ...clear("supplier_reference", values.supplier_reference),
    ...clear("notes", values.notes),
    lines: values.lines.map((line) => ({
      item_id: line.item_id,
      uom_id: line.uom_id,
      qty: toNumber(line.qty),
      ...(line.unit_price ? { unit_price: toNumber(line.unit_price) } : {}),
      ...(line.tax_group_code ? { tax_group_code: line.tax_group_code } : {}),
      ...(line.notes ? { notes: line.notes } : {}),
    })),
  };
}

export type OrderAction = "edit" | "submit" | "send" | "revise" | "cancel" | "close";

export function orderActions(status: OrderStatus, can: Record<"create" | "send" | "revise" | "cancel" | "close", boolean>): OrderAction[] {
  const out: OrderAction[] = [];

  if (status === "draft" && can.create) out.push("edit", "submit");
  if (status === "approved" && can.send) out.push("send");
  if ((status === "approved" || status === "sent") && can.revise) out.push("revise");
  if (["draft", "pending_approval", "approved", "sent"].includes(status) && can.cancel) out.push("cancel");
  if ((status === "partially_received" || status === "received") && can.close) out.push("close");

  return out;
}

// ---------- hooks ----------
const BASE = "/purchasing/purchase-orders";

export function useOrders(filters: { status?: string; search?: string; overdue?: boolean; supplier_id?: string; page: number; limit: number }, enabled = true) {
  return usePurQuery(["orders", filters], () => apiGet<Page<OrderListItem>>(BASE, { ...filters }), enabled);
}

export function useOrder(id: string) {
  return usePurQuery(["orders", "one", id], () => apiGet<PurchaseOrder>(`${BASE}/${id}`), Boolean(id));
}

export function useOrderProgress(id: string, enabled: boolean) {
  return usePurQuery(["orders", "progress", id], () => apiGet<OrderProgress>(`${BASE}/${id}/progress`), enabled);
}

export function useSaveOrder() {
  return usePurMutation(({ id, body }: { id?: string; body: ReturnType<typeof orderBody> }) =>
    id ? apiSend<PurchaseOrder>("patch", `${BASE}/${id}`, body) : apiSend<PurchaseOrder>("post", BASE, body),
  );
}

export function useOrderAction() {
  return usePurMutation(({ id, action, reason, confirmBelowMoq }: { id: string; action: "submit" | "send" | "revise" | "cancel" | "close"; reason?: string; confirmBelowMoq?: boolean }) =>
    apiSend<PurchaseOrder>("post", `${BASE}/${id}/actions/${action}`, reason ? { reason } : confirmBelowMoq ? { confirm_below_moq: true } : undefined),
  );
}

/*
 * No agreement in force: 200 with an empty
 * body (§3.5), read as "no agreed price".
 */
export async function lookupAgreedPrice(params: { supplier_id: string; item_id: string; uom_id: string; qty?: number }): Promise<SupplierLookup | null> {
  const data = await apiGet<SupplierLookup | "" | null>("/purchasing/supplier-items/lookup", params);

  return data || null;
}
