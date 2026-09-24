/*
 * ==========================================
 * AUTHENTICATED SESSION
 * ==========================================
 */
export {
  clearAuthSession,
  getAccessToken,
  getAuthSession,
  getRefreshToken,
  hasAuthSession,
  setAuthSession,
  subscribeAuthSession,
} from "./auth-session.store";

export { useAuthSession } from "./use-auth-session";

/*
 * ==========================================
 * PENDING MFA
 * ==========================================
 *
 * This is NOT an authenticated session.
 */
export {
  clearPendingMfaChallenge,
  getPendingMfaChallenge,
  hasPendingMfaChallenge,
  setPendingMfaChallenge,
} from "./pending-mfa";

export { AUTH_API_CLIENT_BRIDGE } from "./api-client-auth.bridge";

export { logoutCurrentSession } from "./logout-current-session";

export { logoutAllSessions } from "./logout-all-sessions";

/*
 * ==========================================
 * SIGN OUT / REDIRECTS
 * ==========================================
 */
export { signOut } from "./sign-out";

export type { SignOutOptions } from "./sign-out";

export { redirectToLogin } from "./redirect-to-login";

export {
  buildLoginUrl,
  buildMfaUrl,
  getCurrentReturnTo,
  goToAfterSignIn,
  sanitizeReturnTo,
} from "./return-to";

export type { SignInNavigate } from "./return-to";
