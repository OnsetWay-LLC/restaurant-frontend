import {
  useSyncExternalStore,
} from "react";

import {
  getAuthSession,
  subscribeAuthSession,
} from "./auth-session.store";

/*
 * ==========================================
 * USE AUTH SESSION
 * ==========================================
 *
 * React-friendly view of the shared
 * authentication session store.
 *
 * Components re-render whenever:
 *
 * setAuthSession()
 * clearAuthSession()
 *
 * is called.
 */
export function useAuthSession() {
  return useSyncExternalStore(
    subscribeAuthSession,
    getAuthSession,
    () =>
      null,
  );
}