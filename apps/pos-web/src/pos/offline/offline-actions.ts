import {
  addLine,
  closeOrder,
  createIdempotencyKey,
  createOrder,
  duplicateLine,
  holdLine,
  parkOrder,
  payOrder,
  releaseLine,
  removeLine,
  sendToKitchen,
  updateLine,
  type HoldWhen,
  type NewLine,
  type NewOrder,
  type NewPayment,
} from "../pos-api";

import {
  toMilli,
} from "../money";

import {
  OfflineBlocked,
} from "../pos-errors";

import type {
  OrderDetail,
  OrderLine,
  PaymentsReply,
} from "../pos-types";

import {
  LOCAL_PREFIX,
  isLocalId,
} from "./outbox";

import {
  holdFireAt,
} from "../pos-logic";

import {
  assertNotOnHold,
} from "../quality/hold-api";

import {
  localAddLine,
  localDuplicateLine,
  localHold,
  localPark,
  localRelease,
  localUpdateLine,
  localPayment,
  localRemoveLine,
  localSetQuantity,
  newLocalOrder,
} from "./offline-order";

import {
  addLocalOrder,
  chainBusy,
  isNetworkFailure,
  isOfflineNow,
  markNetworkDown,
  nextOfflineNumber,
  queueWrite,
} from "./sync-store";

/*
 * ==========================================
 * ORDER WRITES THAT SURVIVE OFFLINE
 * ==========================================
 *
 * Online: the normal call. Offline (or the
 * call got no answer, or this order still has
 * calls waiting): the change is shown locally
 * and queued with the same Idempotency-Key /
 * client_generated_id.
 *
 * Offline-capable (product decision): open /
 * continue orders, add / edit / remove lines,
 * line notes and course, duplicate a line,
 * hold / release a line, park, send (queued),
 * cash and card payments, close. Everything
 * else — and anything that needs a manager —
 * needs the server.
 */
const localId = (kind: string) => `${LOCAL_PREFIX}${kind}-${createIdempotencyKey()}`;

/*
 * Go local for this order?
 */
const mustQueue = (orderId: string) => isLocalId(orderId) || isOfflineNow() || chainBusy(orderId);

async function onlineOr<T>(orderId: string | null, online: () => Promise<T>, offline: () => T): Promise<T> {
  if (orderId ? mustQueue(orderId) : isOfflineNow()) {
    return offline();
  }

  try {
    return await online();
  } catch (error) {
    if (!isNetworkFailure(error)) {
      throw error;
    }

    markNetworkDown();

    return offline();
  }
}

export interface CreateContext {
  tableCode: string | null;
  currency: string;
  userId: string;
  branchId: string;
}

export function smartCreateOrder(body: NewOrder, context: CreateContext): Promise<OrderDetail> {
  const key = createIdempotencyKey();

  return onlineOr(
    null,
    () => createOrder(body, key),
    () => {
      const id = localId("order");
      const number = nextOfflineNumber();

      queueWrite({
        id: createIdempotencyKey(),
        method: "post",
        path: "/pos/orders",
        body: { ...body, client_generated_id: key },
        key,
        chain: id,
        creates: { kind: "order", localId: id },
        label: { key: "sync.item.createOrder", values: { no: number } },
      });
      addLocalOrder({ id, label: String(number), createdAt: Date.now() });

      return newLocalOrder({
        id,
        label: String(number),
        type: body.order_type,
        tableId: body.table_id ?? null,
        tableCode: context.tableCode,
        guests: body.guests ?? null,
        terminalId: body.terminal_id,
        branchId: context.branchId,
        userId: context.userId,
        currency: context.currency,
      });
    },
  );
}

export interface LineDisplay {
  name: string;
  unitPrice: string;
  modifiers: { group_id: string; option_id: string; name: string; price_delta: string }[];
}

export function smartAddLine(order: OrderDetail, body: NewLine, display: LineDisplay): Promise<OrderDetail> {
  return onlineOr(
    order.id,
    /*
     * K4 QLT §5: a held item isn't added (online
     * only — offline the check is skipped).
     */
    async () => {
      await assertNotOnHold(body.item_id, order.branch_id, display.name);

      return addLine(order.id, body);
    },
    () => {
      const lineId = localId("line");
      const key = createIdempotencyKey();

      queueWrite({
        id: createIdempotencyKey(),
        method: "post",
        path: `/pos/orders/${order.id}/lines`,
        body,
        key,
        chain: order.id,
        creates: { kind: "line", localId: lineId, itemId: body.item_id },
        label: { key: "sync.item.addLine", values: { name: display.name } },
      });

      return localAddLine(order, { lineId, itemId: body.item_id, name: display.name, unitPrice: display.unitPrice, modifiers: display.modifiers, quantity: body.quantity, notes: body.notes, course: body.course });
    },
  );
}

export function smartSetQuantity(order: OrderDetail, line: OrderLine, quantity: number): Promise<OrderDetail> {
  if (quantity <= 0) {
    return smartRemoveLine(order, line);
  }

  return onlineOr(
    order.id,
    () => updateLine(order.id, line.id, { quantity }),
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "patch", path: `/pos/orders/${order.id}/lines/${line.id}`, body: { quantity }, key: createIdempotencyKey(), chain: order.id, label: { key: "sync.item.editLine", values: { name: line.name } } });

      return localSetQuantity(order, line.id, quantity);
    },
  );
}

export function smartRemoveLine(order: OrderDetail, line: OrderLine): Promise<OrderDetail> {
  return onlineOr(
    order.id,
    () => removeLine(order.id, line.id),
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "delete", path: `/pos/orders/${order.id}/lines/${line.id}`, key: createIdempotencyKey(), chain: order.id, label: { key: "sync.item.removeLine", values: { name: line.name } } });

      return localRemoveLine(order, line.id);
    },
  );
}

export function smartPark(order: OrderDetail): Promise<OrderDetail> {
  return onlineOr(
    order.id,
    () => parkOrder(order.id),
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "post", path: `/pos/orders/${order.id}/actions/park`, body: {}, key: createIdempotencyKey(), chain: order.id, label: { key: "sync.item.park" } });

      return localPark(order);
    },
  );
}

export interface SendResult {
  order: OrderDetail;
  queued: boolean;
  withoutRecipe: string[];
}

export function smartSend(order: OrderDetail): Promise<SendResult> {
  return onlineOr<SendResult>(
    order.id,
    async () => {
      const reply = await sendToKitchen(order.id);

      return { order: reply, queued: false, withoutRecipe: reply.send?.without_recipe ?? [] };
    },
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "post", path: `/pos/orders/${order.id}/actions/send`, body: {}, key: createIdempotencyKey(), chain: order.id, label: { key: "sync.item.send" } });

      return { order: { ...order, provisional: true }, queued: true, withoutRecipe: [] };
    },
  );
}

export function smartClose(order: OrderDetail): Promise<OrderDetail> {
  return onlineOr(
    order.id,
    () => closeOrder(order.id),
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "post", path: `/pos/orders/${order.id}/actions/close`, body: {}, key: createIdempotencyKey(), chain: order.id, label: { key: "sync.item.close" } });

      return { ...order, status: "closed", provisional: true };
    },
  );
}

export interface PayResult {
  order: OrderDetail;
  payments: PaymentsReply;
  change: string | null;
  provisional: boolean;
}

/*
 * Offline: cash and card only.
 */
export function canPayOffline(method: NewPayment["method"]): boolean {
  return method === "cash" || method === "card";
}

export function smartPay(order: OrderDetail, current: PaymentsReply | null, body: NewPayment, key: string, approval?: { approver_pin: string }): Promise<PayResult> {
  return onlineOr<PayResult>(
    order.id,
    async () => {
      const reply = await payOrder(order.id, body, key, approval);
      const made = reply.items.find((row) => row.id === reply.payment_id);

      return { order: reply.order, payments: { items: reply.items, paid: reply.paid }, change: made?.change_given ?? null, provisional: false };
    },
    () => {
      if (!canPayOffline(body.method)) {
        throw new OfflineBlocked();
      }

      const local = localPayment(order, current, { id: localId("payment"), method: body.method, amount: toMilli(body.amount) ?? 0n, reference: body.reference, tip: body.tip_amount ? (toMilli(body.tip_amount) ?? 0n) : undefined });

      queueWrite({
        id: createIdempotencyKey(),
        method: "post",
        path: `/pos/orders/${order.id}/payments`,
        body: { ...body, client_generated_id: key },
        key,
        chain: order.id,
        label: { key: "sync.item.payment", values: { method: body.method } },
      });

      return { order: local.order, payments: local.payments, change: local.payment.change_given, provisional: true };
    },
  );
}

/*
 * ------------------------------------------
 * W2 — line changes that survive offline
 * ------------------------------------------
 */
export function smartUpdateLine(order: OrderDetail, line: OrderLine, patch: { notes?: string; course?: number }): Promise<OrderDetail> {
  return onlineOr(
    order.id,
    () => updateLine(order.id, line.id, patch),
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "patch", path: `/pos/orders/${order.id}/lines/${line.id}`, body: patch, key: createIdempotencyKey(), chain: order.id, label: { key: "sync.item.editLine", values: { name: line.name } } });

      return localUpdateLine(order, line.id, patch);
    },
  );
}

export function smartDuplicate(order: OrderDetail, line: OrderLine): Promise<OrderDetail> {
  const key = createIdempotencyKey();

  return onlineOr(
    order.id,
    () => duplicateLine(order.id, line.id, undefined, key),
    () => {
      const lineId = localId("line");

      queueWrite({
        id: createIdempotencyKey(),
        method: "post",
        path: `/pos/orders/${order.id}/lines/${line.id}/actions/duplicate`,
        body: {},
        key,
        chain: order.id,
        creates: { kind: "line", localId: lineId, itemId: line.item_id },
        label: { key: "sync.item.duplicate", values: { name: line.name } },
      });

      return localDuplicateLine(order, line.id, lineId);
    },
  );
}

/*
 * Offline, a "minutes" hold is queued as a
 * fixed time so the replay keeps the moment
 * the cashier chose.
 */
export function smartHold(order: OrderDetail, line: OrderLine, when: HoldWhen, now = Date.now()): Promise<OrderDetail> {
  const key = createIdempotencyKey();

  return onlineOr(
    order.id,
    () => holdLine(order.id, line.id, when, key),
    () => {
      const fireAt = holdFireAt(when, now);

      queueWrite({
        id: createIdempotencyKey(),
        method: "post",
        path: `/pos/orders/${order.id}/lines/${line.id}/actions/hold`,
        body: fireAt ? { fire_at: fireAt } : {},
        key,
        chain: order.id,
        label: { key: "sync.item.hold", values: { name: line.name } },
      });

      return localHold(order, line.id, fireAt);
    },
  );
}

export function smartRelease(order: OrderDetail, line: OrderLine): Promise<OrderDetail> {
  const key = createIdempotencyKey();

  return onlineOr(
    order.id,
    () => releaseLine(order.id, line.id, key),
    () => {
      queueWrite({ id: createIdempotencyKey(), method: "post", path: `/pos/orders/${order.id}/lines/${line.id}/actions/release`, body: {}, key, chain: order.id, label: { key: "sync.item.release", values: { name: line.name } } });

      return localRelease(order, line.id);
    },
  );
}
