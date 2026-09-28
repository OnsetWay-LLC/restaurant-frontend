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
  updateAuthUser,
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
  clearLoginReason,
  readLoginReason,
  storeLoginReason,
} from "./login-reason";

export {
  buildLoginUrl,
  buildMfaUrl,
  getCurrentReturnTo,
  goToAfterSignIn,
  LOGIN_REASONS,
  parseLoginReason,
  sanitizeReturnTo,
} from "./return-to";

export type { LoginReason, SignInNavigate } from "./return-to";
