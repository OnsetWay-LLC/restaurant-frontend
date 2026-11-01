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
  linesBody,
  openQty,
  optionalDay,
  type DocEvent,
  type LineValues,
  type RequestStatus,
} from "./doc-common";

/*
 * ==========================================
 * PURCHASE REQUESTS (PUR v1.1 §4)
 * ==========================================
 *
 *   GET  /purchasing/purchase-requests     pur.request.view
 *   GET  /:id
 *   POST /                                 pur.request.create
 *   PATCH /:id                             draft; lines replace all
 *   POST /:id/actions/submit               no body
 *   POST /:id/actions/cancel               {reason} 3..500, pur.request.cancel
 *   POST /:id/actions/convert              pur.order.create
 *
 * Signing goes only through the shared
 * approvals engine (type pur_request).
 */
export interface RequestLine {
  id: string;
  line_no: number;
  item_id: string;
  qty: string;
  qty_converted: string;
  uom_id: string;
  notes: string | null;
  item_sku: string | null;
  item_name: string | null;
  uom_code: string | null;
  uom_symbol: string | null;
}

export interface RequestListItem {
  id: string;
  request_number: string;
  warehouse_id: string;
  status: RequestStatus;
  source: "manual" | "reorder_alert";
  needed_by: string | null;
  notes: string | null;
  converted_order_id: string | null;
  converted_order_number: string | null;
  rejected_reason: string | null;
  cancel_reason: string | null;
  created_at: string;
  branch_name: string | null;
  warehouse_name: string | null;
  created_by_name: string | null;
  line_count: number;
}

export interface PurchaseRequest extends RequestListItem {
  lines: RequestLine[];
  approval?: DocumentApprovalDto | null;
  events?: DocEvent[];
}

export const requestSchema = z.object({
  warehouse_id: z.string().min(1, "docs.errors.warehouse"),
  needed_by: optionalDay,
  notes: z.string().trim().max(500, "docs.errors.tooLong"),
  lines: z.array(lineSchema).min(1, "docs.errors.noLines").max(300, "docs.errors.tooManyLines"),
});

export type RequestValues = z.infer<typeof requestSchema>;

/*
 * New: empty optional fields stay out. Edit:
 * an emptied date or note is cleared with null.
 */
export function requestBody(values: RequestValues, editing = false) {
  return {
    warehouse_id: values.warehouse_id,
    ...(values.needed_by ? { needed_by: values.needed_by } : editing ? { needed_by: null } : {}),
    ...(values.notes ? { notes: values.notes } : editing ? { notes: null } : {}),
    lines: linesBody(values.lines),
  };
}

export function requestValues(request: PurchaseRequest): RequestValues {
  return {
    warehouse_id: request.warehouse_id,
    needed_by: request.needed_by ?? "",
    notes: request.notes ?? "",
    lines: request.lines.map(
      (line): LineValues => ({
        key: line.id,
        item_id: line.item_id,
        item_name: line.item_name ?? "",
        uom_id: line.uom_id,
        qty: String(Number(line.qty)),
        unit_price: "",
        tax_group_code: "",
        notes: line.notes ?? "",
      }),
    ),
  };
}

export type RequestAction = "edit" | "submit" | "cancel" | "convert" | "rfq";

export function requestActions(status: RequestStatus, can: { create: boolean; cancel: boolean; convert: boolean; rfq: boolean }): RequestAction[] {
  const out: RequestAction[] = [];

  if (status === "draft" && can.create) out.push("edit", "submit");
  if ((status === "approved" || status === "partially_converted") && can.convert) out.push("convert");
  if ((status === "approved" || status === "partially_converted") && can.rfq) out.push("rfq");
  if (["draft", "pending_approval", "approved", "partially_converted"].includes(status) && can.cancel) out.push("cancel");

  return out;
}

export function openLines(request: Pick<PurchaseRequest, "lines">) {
  return request.lines.map((line) => ({ ...line, open: openQty(line.qty, line.qty_converted) })).filter((line) => line.open > 0);
}

export interface ConvertValues {
  supplier_id: string;
  warehouse_id: string;
  expected_date: string;
  payment_terms_days: string;
  notes: string;
  partial: boolean;
  qty: Record<string, string>;
}

/*
 * Without `lines` all that's left converts;
 * with them only those amounts, and the rest
 * can go to another supplier. null = a wrong
 * quantity (or none at all).
 */
export function convertBody(values: ConvertValues, open: readonly { id: string; open: number }[]): Record<string, unknown> | null {
  const head = {
    supplier_id: values.supplier_id,
    ...(values.warehouse_id ? { warehouse_id: values.warehouse_id } : {}),
    ...(values.expected_date ? { expected_date: values.expected_date } : {}),
    ...(values.payment_terms_days !== "" ? { payment_terms_days: Number(values.payment_terms_days) } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
  };

  if (!values.partial) return head;

  const lines = [];

  for (const line of open) {
    const raw = (values.qty[line.id] ?? "").trim();

    if (!raw) continue;

    const qty = toNumber(raw);

    if (!(qty > 0) || qty > line.open) return null;

    lines.push({ request_line_id: line.id, qty });
  }

  return lines.length ? { ...head, lines } : null;
}

// ---------- hooks ----------
const BASE = "/purchasing/purchase-requests";

export function useRequests(filters: { status?: string; search?: string; page: number; limit: number }) {
  return usePurQuery(["requests", filters], () => apiGet<Page<RequestListItem>>(BASE, { ...filters }));
}

export function useRequest(id: string) {
  return usePurQuery(["requests", "one", id], () => apiGet<PurchaseRequest>(`${BASE}/${id}`), Boolean(id));
}

export function useSaveRequest() {
  return usePurMutation(({ id, body }: { id?: string; body: ReturnType<typeof requestBody> }) =>
    id ? apiSend<PurchaseRequest>("patch", `${BASE}/${id}`, body) : apiSend<PurchaseRequest>("post", BASE, body),
  );
}

export function useRequestAction() {
  return usePurMutation(({ id, action, reason }: { id: string; action: "submit" | "cancel"; reason?: string }) =>
    apiSend<PurchaseRequest>("post", `${BASE}/${id}/actions/${action}`, reason ? { reason } : undefined),
  );
}

export function useConvertRequest() {
  return usePurMutation(({ id, body }: { id: string; body: Record<string, unknown> }) =>
    apiSend<{ request: PurchaseRequest; order_id: string; po_number: string }>("post", `${BASE}/${id}/actions/convert`, body),
  );
}
