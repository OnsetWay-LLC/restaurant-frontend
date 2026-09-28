import {
  parseLoginReason,
  type LoginReason,
} from "./return-to";

/*
 * ==========================================
 * LOGIN REASON (why we were signed out)
 * ==========================================
 *
 * Kept in sessionStorage as well as in the
 * URL: when the session is cleared, other
 * guards (RequireAuth) may redirect to
 * /login again without the reason, and the
 * last redirect wins. The login page reads
 * the URL first, then this.
 */
const LOGIN_REASON_STORAGE_KEY =
  "onsetway:auth:login-reason";

export function storeLoginReason(
  reason: LoginReason,
): void {
  try {
    window.sessionStorage.setItem(
      LOGIN_REASON_STORAGE_KEY,
      reason,
    );
  } catch {
    /* storage blocked: the URL still has it */
  }
}

export function readLoginReason(): LoginReason | null {
  try {
    return parseLoginReason(
      window.sessionStorage.getItem(
        LOGIN_REASON_STORAGE_KEY,
      ),
    );
  } catch {
    return null;
  }
}

export function clearLoginReason(): void {
  try {
    window.sessionStorage.removeItem(
      LOGIN_REASON_STORAGE_KEY,
    );
  } catch {
    /* nothing to clear */
  }
}
