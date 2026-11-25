import type {
  ItemStatus,
  OrderStatus,
  TableBatch,
} from "./table-pager-logic";

/*
 * ==========================================
 * THE TABLE PAGER — DEMO (?pager=demo)
 * ==========================================
 *
 * One made-up order of three items walking
 * every stage, so the owner can see the whole
 * line before the server tracks the kitchen.
 * Dev / gateway builds only; nothing is sent
 * to or read from the server for orders.
 *
 *  0–5 s   with the waiter
 *  5–15 s  in the kitchen, items cooking
 * 15–21 s  items ready one by one
 * 21–36 s  ready (the phone rings)
 * 36 s →   served
 */
export const DEMO_TIMES = {
  kitchen: 5_000,
  firstReady: 15_000,
  secondReady: 18_000,
  ready: 21_000,
  served: 36_000,
} as const;

export const DEMO_BATCH_ID = "demo-batch";

export function pagerDemoAllowed(search: string, env: { DEV?: boolean; MODE?: string }): boolean {
  if (!(env.DEV || env.MODE === "gateway")) return false;

  try {
    return new URLSearchParams(search).get("pager") === "demo";
  } catch {
    return false;
  }
}

export function demoBatch(elapsedMs: number, startedAt: number, names: readonly [string, string, string]): TableBatch {
  const at = (offset: number) => new Date(startedAt + offset).toISOString();
  const after = (offset: number) => elapsedMs >= offset;

  const orderStatus: OrderStatus | null = after(DEMO_TIMES.served) ? "served" : after(DEMO_TIMES.ready) ? "ready" : after(DEMO_TIMES.kitchen) ? "in_kitchen" : null;

  const itemAt = (readyAt: number, startsCooking: number): ItemStatus => {
    if (after(DEMO_TIMES.served)) return "served";
    if (after(readyAt)) return "ready";
    if (after(startsCooking)) return "cooking";

    return "waiting";
  };

  return {
    id: DEMO_BATCH_ID,
    status: after(DEMO_TIMES.kitchen) ? "converted" : "submitted",
    submitted_at: at(0),
    reject_reason: null,
    order_no: after(DEMO_TIMES.kitchen) ? "A-12" : null,
    order_status: orderStatus,
    accepted_at: after(DEMO_TIMES.kitchen) ? at(DEMO_TIMES.kitchen) : null,
    ready_at: after(DEMO_TIMES.ready) ? at(DEMO_TIMES.ready) : null,
    served_at: after(DEMO_TIMES.served) ? at(DEMO_TIMES.served) : null,
    items: [
      { name: names[0], quantity: 2, status: itemAt(DEMO_TIMES.firstReady, DEMO_TIMES.kitchen) },
      { name: names[1], quantity: 1, status: itemAt(DEMO_TIMES.secondReady, DEMO_TIMES.kitchen), notes: null },
      { name: names[2], quantity: 2, status: itemAt(DEMO_TIMES.ready, DEMO_TIMES.firstReady) },
    ],
    vibrate: after(DEMO_TIMES.ready) && !after(DEMO_TIMES.served),
  };
}
