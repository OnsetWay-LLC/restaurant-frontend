import {
  milliToString,
  toMilli,
} from "../money";

import type {
  CounterOrderType,
  OrderDetail,
  OrderLine,
  Payment,
  PaymentMethod,
  PaymentsReply,
} from "../pos-types";

/*
 * ==========================================
 * OFFLINE — the order on this device only
 * ==========================================
 *
 * While the server can't be reached the
 * screen shows what the cashier did, worked
 * out here. It is an ESTIMATE (marked
 * provisional): the tax engine, discounts and
 * the final total come from the server when
 * the queue replays.
 */
export interface LocalOrderInput {
  id: string;
  label: string;
  type: CounterOrderType;
  tableId: string | null;
  tableCode: string | null;
  guests: number | null;
  terminalId: string;
  branchId: string;
  userId: string;
  currency: string;
  now?: string;
}

export function newLocalOrder(input: LocalOrderInput): OrderDetail {
  const now = input.now ?? new Date().toISOString();

  return {
    id: input.id,
    branch_id: input.branchId,
    terminal_id: input.terminalId,
    order_type: input.type,
    status: "draft",
    daily_no: 0,
    table_id: input.tableId,
    guests: input.guests,
    customer_id: null,
    responsible_user_id: input.userId,
    currency_code: input.currency,
    notes: null,
    locked_by: null,
    lock_expires_at: null,
    cancel_reason: null,
    payable_total: null,
    paid_at: null,
    invoice_id: null,
    refunded_total: null,
    parent_order_id: null,
    split_label: null,
    merged_into_order_id: null,
    created_at: now,
    table: input.tableId ? { id: input.tableId, code: input.tableCode ?? "", seats: 0 } : null,
    locked_by_me: true,
    lines: [],
    discounts: [],
    totals: null,
    totals_error: null,
    offline_label: input.label,
    provisional: true,
  };
}

/*
 * One line: (unit + add-ons) × qty − discount.
 */
export function lineGross(line: Pick<OrderLine, "unit_price" | "modifiers_total" | "quantity" | "discount_amount">): bigint {
  const unit = (toMilli(line.unit_price) ?? 0n) + (toMilli(line.modifiers_total) ?? 0n);
  const quantity = toMilli(line.quantity) ?? 0n;

  return (unit * quantity) / 1000n - (toMilli(line.discount_amount) ?? 0n);
}

/*
 * Estimated totals over the active lines.
 */
export function withLocalTotals(order: OrderDetail): OrderDetail {
  const active = order.lines.filter((line) => line.status === "active");

  if (!active.length) {
    return { ...order, totals: null, provisional: true };
  }

  const total = active.reduce((sum, line) => sum + lineGross(line), 0n);
  const text = milliToString(total);

  return {
    ...order,
    provisional: true,
    totals: {
      currency_code: order.currency_code,
      price_includes_tax: true,
      subtotal: text,
      service_charge: "0",
      sales_tax: "0",
      tip: "0",
      grand_total: text,
      lines: active.map((line) => ({ line_no: line.line_no, net_amount: milliToString(lineGross(line)), sales_tax_amount: "0", line_total: milliToString(lineGross(line)) })),
    },
  };
}

export interface LocalLineInput {
  lineId: string;
  itemId: string;
  name: string;
  unitPrice: string;
  modifiers: { group_id: string; option_id: string; name: string; price_delta: string }[];
  quantity: number;
  notes?: string;
  course?: number;
  now?: string;
}

export function localAddLine(order: OrderDetail, input: LocalLineInput): OrderDetail {
  const lineNo = order.lines.reduce((max, line) => Math.max(max, line.line_no), 0) + 1;
  const modifiersTotal = input.modifiers.reduce((sum, modifier) => sum + (toMilli(modifier.price_delta) ?? 0n), 0n);
  const line: OrderLine = {
    id: input.lineId,
    order_id: order.id,
    line_no: lineNo,
    item_id: input.itemId,
    name: input.name,
    quantity: milliToString(toMilli(input.quantity) ?? 1000n),
    unit_price: input.unitPrice,
    modifiers_total: milliToString(modifiersTotal),
    discount_amount: "0",
    status: "active",
    kitchen_status: "pending",
    course: input.course ?? 1,
    notes: input.notes ?? null,
    sent_at: null,
    void_reason_code: null,
    voided_from_line_id: null,
    created_at: input.now ?? new Date().toISOString(),
    modifiers: input.modifiers.map((modifier, index) => ({ id: `${input.lineId}-m${index}`, line_id: input.lineId, group_id: modifier.group_id, option_id: modifier.option_id, group_name: null, name: modifier.name, price_delta: modifier.price_delta })),
  };

  return withLocalTotals({ ...order, lines: [...order.lines, line] });
}

export function localSetQuantity(order: OrderDetail, lineId: string, quantity: number): OrderDetail {
  return withLocalTotals({ ...order, lines: order.lines.map((line) => (line.id === lineId ? { ...line, quantity: milliToString(toMilli(quantity) ?? 0n) } : line)) });
}

export function localRemoveLine(order: OrderDetail, lineId: string): OrderDetail {
  return withLocalTotals({ ...order, lines: order.lines.map((line) => (line.id === lineId ? { ...line, status: "removed" as const } : line)) });
}

export function localPark(order: OrderDetail): OrderDetail {
  return { ...order, status: "parked", provisional: true };
}

export interface LocalPaymentResult {
  order: OrderDetail;
  payments: PaymentsReply;
  payment: Payment;
  change: bigint;
}

/*
 * A cash or card payment while offline. Cash:
 * applied = min(tendered, left), the rest is
 * change (provisional — the server's
 * change_given counts once synced).
 */
export function localPayment(order: OrderDetail, current: PaymentsReply | null, input: { id: string; method: PaymentMethod; amount: bigint; reference?: string; tip?: bigint; now?: string }): LocalPaymentResult {
  const due = toMilli(order.payable_total ?? order.totals?.grand_total ?? "0") ?? 0n;
  const paid = toMilli(current?.paid ?? "0") ?? 0n;
  const left = due - paid > 0n ? due - paid : 0n;
  const applied = input.method === "cash" ? (input.amount < left ? input.amount : left) : input.amount;
  const change = input.method === "cash" ? input.amount - applied : 0n;
  const payment: Payment = {
    id: input.id,
    method: input.method,
    amount: milliToString(applied),
    tendered: input.method === "cash" ? milliToString(input.amount) : null,
    change_given: input.method === "cash" ? milliToString(change) : null,
    tip_amount: input.tip ? milliToString(input.tip) : null,
    reference: input.reference ?? null,
    status: "completed",
    created_at: input.now ?? new Date().toISOString(),
  };
  const newPaid = paid + applied;
  const settled = due - newPaid <= 10n;

  return {
    payment,
    change,
    payments: { items: [...(current?.items ?? []), payment], paid: milliToString(newPaid) },
    order: {
      ...order,
      provisional: true,
      payable_total: order.payable_total ?? milliToString(due),
      status: settled ? "paid" : order.status,
      paid_at: settled ? payment.created_at : order.paid_at,
    },
  };
}

/*
 * ------------------------------------------
 * W2 — offline line changes
 * ------------------------------------------
 */
export function localDuplicateLine(order: OrderDetail, lineId: string, newId: string, now?: string): OrderDetail {
  const source = order.lines.find((line) => line.id === lineId);

  if (!source) return order;

  const lineNo = order.lines.reduce((max, line) => Math.max(max, line.line_no), 0) + 1;
  const copy: OrderLine = {
    ...source,
    id: newId,
    line_no: lineNo,
    kitchen_status: "pending",
    status: "active",
    sent_at: null,
    discount_amount: "0",
    held: false,
    fire_at: null,
    fire_error: null,
    price_source: source.price_source === "promotion_gift" ? null : source.price_source,
    created_at: now ?? new Date().toISOString(),
    modifiers: source.modifiers.map((modifier, index) => ({ ...modifier, id: `${newId}-m${index}`, line_id: newId })),
  };

  return withLocalTotals({ ...order, lines: [...order.lines, copy] });
}

export function localHold(order: OrderDetail, lineId: string, fireAt: string | null): OrderDetail {
  return { ...order, provisional: true, lines: order.lines.map((line) => (line.id === lineId ? { ...line, held: true, fire_at: fireAt, fire_error: null } : line)) };
}

export function localRelease(order: OrderDetail, lineId: string): OrderDetail {
  return { ...order, provisional: true, lines: order.lines.map((line) => (line.id === lineId ? { ...line, held: false, fire_at: null, fire_error: null } : line)) };
}

export function localUpdateLine(order: OrderDetail, lineId: string, patch: { notes?: string; course?: number }): OrderDetail {
  return {
    ...order,
    provisional: true,
    lines: order.lines.map((line) => (line.id === lineId ? { ...line, ...(patch.notes !== undefined ? { notes: patch.notes || null } : {}), ...(patch.course !== undefined ? { course: patch.course } : {}) } : line)),
  };
}
