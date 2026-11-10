import {
  useSyncExternalStore,
} from "react";

import type {
  PromoSummary,
} from "./promo-logic";

/*
 * ==========================================
 * POS PROMOTIONS — per-order memory
 * ==========================================
 *
 * The coupons typed on each order and the last
 * server answer, kept on this device: when the
 * connection drops, the applied promotions stay
 * on screen as provisional (PRM §3, offline).
 */
const STORE_KEY = "onsetway:pos:promotions:v1";
const MAX_ORDERS = 40;

export interface OrderPromo {
  coupons: string[];
  last: PromoSummary | null;
  at: number;
}

type State = Record<string, OrderPromo>;

function load(): State {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);

    return raw ? (JSON.parse(raw) as State) : {};
  } catch {
    return {};
  }
}

let state: State = typeof window === "undefined" ? {} : load();
const listeners = new Set<() => void>();

/*
 * Newest orders only.
 */
export function trimOrders(entries: State, max = MAX_ORDERS): State {
  return Object.fromEntries(
    Object.entries(entries)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, max),
  );
}

function save(next: State) {
  state = trimOrders(next);

  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // storage full / blocked: memory only
  }

  listeners.forEach((listener) => listener());
}

export const EMPTY_ORDER_PROMO: OrderPromo = { coupons: [], last: null, at: 0 };

export function getOrderPromo(orderId: string | null | undefined): OrderPromo {
  return (orderId && state[orderId]) || EMPTY_ORDER_PROMO;
}

export function setOrderPromo(orderId: string, change: Partial<OrderPromo>) {
  const current = getOrderPromo(orderId);

  save({ ...state, [orderId]: { ...current, ...change, at: Date.now() } });
}

export function useOrderPromo(orderId: string | null | undefined): OrderPromo {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    () => getOrderPromo(orderId),
    () => getOrderPromo(orderId),
  );
}
