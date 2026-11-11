import {
  useEffect,
  useSyncExternalStore,
} from "react";

import {
  browserStore,
} from "../direct-session";

import {
  directSession,
} from "../guest-api";

import {
  getCart,
  updateCart,
} from "./store-api";

import {
  createCheckoutKeeper,
  type Cart,
} from "./store-logic";

/*
 * ==========================================
 * THE SERVER CART, SHARED BY THE STORE PAGES
 * ==========================================
 *
 * The store and the cart page read the same
 * cart. Changes run one after another (quick
 * taps on + never race) and each reply replaces
 * the cart with the server's priced copy.
 */
interface CartSnapshot {
  cart: Cart | null;
  loading: boolean;
  error: unknown;
}

let snapshot: CartSnapshot = { cart: null, loading: false, error: null };
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

const publish = (next: Partial<CartSnapshot>) => {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
};

export const checkoutKeeper = createCheckoutKeeper(browserStore);

/*
 * A change to the cart. `edit` = the guest
 * changed what is in it (a new checkout key next
 * time).
 */
export function changeCart(call: () => Promise<Cart>, { edit = true }: { edit?: boolean } = {}): Promise<Cart> {
  const run = queue.then(call).then((cart) => {
    if (edit) checkoutKeeper.cartChanged();
    publish({ cart, error: null, loading: false });

    return cart;
  });

  queue = run.catch(() => undefined);

  return run;
}

export function setCart(cart: Cart) {
  publish({ cart, error: null, loading: false });
}

export function reloadCart(): Promise<Cart | null> {
  publish({ loading: true });

  return changeCart(() => getCart(), { edit: false }).catch((error) => {
    publish({ error, loading: false });

    return null;
  });
}

/*
 * Point the cart at this branch (needed before
 * adding, DRC_BRANCH_REQUIRED).
 */
export async function cartForBranch(branchCode: string): Promise<Cart | null> {
  const cart = snapshot.cart ?? (await reloadCart());

  if (!cart || cart.branchCode === branchCode) return cart;

  return changeCart(() => updateCart({ branch_code: branchCode })).catch((error) => {
    publish({ error });

    return null;
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => listeners.delete(listener);
};

let seenSession = directSession.current()?.kind ?? null;

// Signing in or out swaps the session: its cart is another one.
directSession.subscribe(() => {
  const kind = directSession.current()?.kind ?? null;

  if (kind !== seenSession) {
    seenSession = kind;
    publish({ cart: null });
    void reloadCart();
  }
});

export function useCart(): CartSnapshot {
  const value = useSyncExternalStore(subscribe, () => snapshot);

  useEffect(() => {
    if (!snapshot.cart && !snapshot.loading) void reloadCart();
  }, []);

  return value;
}
