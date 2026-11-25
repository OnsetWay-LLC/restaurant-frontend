import {
  useQuery,
} from "@tanstack/react-query";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  addLine,
  createOrder,
  getDirectOrder,
  getOrder,
  linkDirectOrder,
  listDirectOrders,
  sendToKitchen,
  updateOrder,
} from "../pos/pos-api";

import type {
  CounterOrderType,
} from "../pos/pos-types";

import {
  posNoteFor,
  readOnlineOrder,
  readOnlineOrders,
  type OnlineOrder,
} from "./online-logic";

/*
 * ==========================================
 * ONLINE ORDERS AT THE POS — CALLS
 * ==========================================
 */
export const ONLINE_POLL_MS = 4000;

export const onlineKey = (branchId: string) => ["pos", "online-orders", branchId] as const;

/*
 * The branch's online orders, every few seconds
 * (the alarm, the rail's count and the screen
 * share it). No access → `denied`.
 */
export function useOnlineOrders(branchId: string) {
  const query = useQuery({
    queryKey: onlineKey(branchId),
    queryFn: async () => readOnlineOrders(await listDirectOrders(branchId)),
    enabled: Boolean(branchId),
    refetchInterval: ONLINE_POLL_MS,
    refetchIntervalInBackground: true,
    retry: false,
  });
  const status = query.isError ? toApiError(query.error).status : null;

  return { ...query, denied: status === 401 || status === 403 };
}

/*
 * Where an accept got to on this device (so a
 * retry after a failure never makes a second POS
 * order).
 */
const STARTED_KEY = "onsetway:pos:online-accept";

function started(): Record<string, string> {
  try {
    const value = JSON.parse(localStorage.getItem(STARTED_KEY) ?? "{}") as unknown;

    return value && typeof value === "object" ? (value as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function remember(orderId: string, posOrderId: string | null) {
  try {
    const next = { ...started() };

    if (posOrderId) next[orderId] = posOrderId;
    else delete next[orderId];

    localStorage.setItem(STARTED_KEY, JSON.stringify(next));
  } catch {
    // private mode: a retry starts over
  }
}

const typeFor = (order: OnlineOrder): CounterOrderType => (order.orderType === "dine_in" ? "dine_in" : "takeaway");

/*
 * Accept = this cashier's POS order, on this
 * terminal: create it, add the lines, write who
 * and where on it, send it to the kitchen, then
 * tell the server which POS order it became.
 * (Proposed as one server call:
 * POST /pos/online-orders/:id/accept.)
 */
export async function acceptOnlineOrder(order: OnlineOrder, terminalId: string, words: { web: string; delivery: string; pickup: string }): Promise<string> {
  const full = order.lines ? order : (readOnlineOrder(await getDirectOrder(order.id)) ?? order);
  let posOrderId = started()[full.id] ?? null;

  if (!posOrderId) {
    const made = await createOrder({ terminal_id: terminalId, order_type: typeFor(full) }, `online-${full.id}`);

    posOrderId = made.id;
    remember(full.id, posOrderId);
  }

  const current = await getOrder(posOrderId);
  const has = (current.lines ?? []).length;

  // lines not added yet (a retry skips those already on the order)
  for (const line of (full.lines ?? []).slice(has)) {
    await addLine(posOrderId, {
      item_id: line.itemId,
      quantity: line.quantity,
      ...(line.modifiers.length ? { modifiers: line.modifiers.map((modifier) => ({ group_id: modifier.groupId, option_id: modifier.optionId })) } : {}),
      ...(line.notes ? { notes: line.notes.slice(0, 200) } : {}),
    });
  }

  if (!current.notes) await updateOrder(posOrderId, { notes: posNoteFor(full, words) });

  await sendToKitchen(posOrderId);
  await linkDirectOrder(full.id, { pos_order_id: posOrderId, terminal_id: terminalId });
  remember(full.id, null);

  return posOrderId;
}
