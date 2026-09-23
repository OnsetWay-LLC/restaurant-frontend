import {
  logout,
} from "../api";

import {
  clearAuthSession,
} from "./auth-session.store";

import {
  clearPendingMfaChallenge,
} from "./pending-mfa";

/*
 * ==========================================
 * LOGOUT CURRENT SESSION
 * ==========================================
 *
 * Responsibilities:
 *
 * 1. Ask Backend to revoke current session.
 * 2. Always clear local auth state.
 *
 * Important:
 *
 * Local cleanup runs even if:
 *
 * - network is down
 * - Backend is unavailable
 * - session was already revoked
 *
 * User must not remain "logged in"
 * locally because logout request failed.
 */
export async function logoutCurrentSession():
  Promise<void> {
  try {
    await logout();
  } finally {
    clearPendingMfaChallenge();

    clearAuthSession();
  }
}