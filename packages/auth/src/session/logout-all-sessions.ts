import {
  logoutAll,
} from "../api";

import {
  clearAuthSession,
} from "./auth-session.store";

import {
  clearPendingMfaChallenge,
} from "./pending-mfa";

/*
 * ==========================================
 * LOGOUT ALL SESSIONS
 * ==========================================
 *
 * Responsibilities:
 *
 * 1. Ask Backend to revoke every session
 *    belonging to the current user.
 *
 * 2. Always clear authentication state
 *    from the current browser context.
 *
 * Other devices/tabs are invalidated by
 * Backend and will discover that on their
 * next protected request / refresh.
 */
export async function logoutAllSessions():
  Promise<void> {
  try {
    await logoutAll();
  } finally {
    clearPendingMfaChallenge();

    clearAuthSession();
  }
}