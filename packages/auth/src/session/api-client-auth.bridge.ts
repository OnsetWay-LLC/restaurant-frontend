import type {
  ApiClientAuthBridge,
  ApiClientAuthRequestContext,
} from "@onsetway/api-client";

import type {
  AuthApiError,
} from "../types";

import {
  clearAuthSession,
  getAccessToken,
} from "./auth-session.store";

import {
  clearPendingMfaChallenge,
} from "./pending-mfa";

import {
  redirectToLogin,
} from "./redirect-to-login";

import {
  refreshAuthSession,
} from "./refresh-auth-session";

import {
  getCurrentReturnTo,
} from "./return-to";

/*
 * ==========================================
 * PUBLIC / SPECIAL AUTH ENDPOINTS
 * ==========================================
 *
 * Normal Access Token must NOT be
 * automatically attached.
 */
const ACCESS_TOKEN_EXCLUDED_PATHS =
  new Set([
    "/auth/login",

    "/auth/forgot-password",

    "/auth/reset-password",

    "/auth/reset-password/validate",

    "/auth/refresh",

    /*
     * Public: opened from the email link
     * (Email Verification v1.3 §2).
     */
    "/auth/verify-email",

    /*
     * MFA uses challenge_token explicitly.
     */
    "/security/mfa/verify",

    "/security/mfa/resend",
  ]);

/*
 * ==========================================
 * NORMALIZE API PATH
 * ==========================================
 *
 * Supports:
 *
 * /auth/login
 *
 * /api/v1/auth/login
 *
 * http://host/api/v1/auth/login
 */
function normalizeApiPath(
  url:
    string,
): string {
  let path =
    url;

  try {
    path =
      new URL(
        url,
        "http://onsetway.local",
      ).pathname;
  } catch {
    path =
      url.split(
        "?",
      )[0] ??
      url;
  }

  /*
   * Our public Gateway base:
   *
   * /api/v1
   *
   * auth.api.ts usually passes only:
   *
   * /auth/login
   *
   * but normalize both forms.
   */
  return path.replace(
    /^\/api\/v1(?=\/)/,
    "",
  );
}

/*
 * ==========================================
 * SHOULD ATTACH ACCESS TOKEN
 * ==========================================
 */
function shouldAttachAccessToken(
  context:
    ApiClientAuthRequestContext,
): boolean {
  /*
   * Caller already provided:
   *
   * Authorization: Bearer challenge_token
   *
   * Never overwrite.
   */
  if (
    context
      .hasAuthorizationHeader
  ) {
    return false;
  }

  const path =
    normalizeApiPath(
      context.url,
    );

  return (
    !ACCESS_TOKEN_EXCLUDED_PATHS.has(
      path,
    )
  );
}

/*
 * ==========================================
 * TERMINAL REFRESH FAILURE
 * ==========================================
 *
 * Terminal:
 * Session/refresh credential is no
 * longer usable.
 *
 * Transient network / 503:
 * Do NOT silently log the user out.
 */
function isTerminalRefreshFailure(
  error:
    unknown,
): boolean {
  const authError =
    error as
      Partial<AuthApiError>;

  if (
    authError.code ===
    "SEC_SESSION_REVOKED"
  ) {
    return true;
  }

  /*
   * Invalid / expired refresh credentials.
   */
  if (
    authError.status ===
      400 ||
    authError.status ===
      401
  ) {
    return true;
  }

  return false;
}

/*
 * ==========================================
 * API CLIENT AUTH BRIDGE
 * ==========================================
 */
export const AUTH_API_CLIENT_BRIDGE:
  ApiClientAuthBridge =
  {
    getAccessToken,

    shouldAttachAccessToken,

    async refreshAccessToken() {
      try {
        const refreshedSession =
          await refreshAuthSession();

        return (
          refreshedSession
            ?.accessToken ??
          null
        );
      } catch (
        error
      ) {
        /*
         * Invalid / revoked auth:
         * clear credentials.
         */
        if (
          isTerminalRefreshFailure(
            error,
          )
        ) {
          clearAuthSession();

          return null;
        }

        /*
         * Example:
         *
         * NETWORK_ERROR
         * Backend temporarily unavailable
         * 503
         *
         * Preserve the user's stored session
         * and surface the real error.
         */
        throw error;
      }
    },

    /*
     * 401 that a refresh can never fix:
     *
     * SEC_SESSION_REVOKED — the Backend ended
     * this session (e.g. logout-all from
     * another device).
     *
     * AUTHORIZATION_CHANGED — the user's roles
     * or permissions changed; the old token is
     * no longer valid and they must sign in
     * again (App Access Contract v1.2 §1).
     */
    isTerminalAuthError(
      error,
    ) {
      return (
        error.code ===
          "SEC_SESSION_REVOKED" ||
        error.code ===
          "AUTHORIZATION_CHANGED"
      );
    },

    onAuthenticationFailure(
      error,
    ) {
      clearPendingMfaChallenge();

      clearAuthSession();

      /*
       * Central Auth always lives at /login
       * (platform-web). Come back to the
       * current page after signing in again.
       */
      redirectToLogin({
        returnTo:
          getCurrentReturnTo(),

        reason:
          error?.code ===
          "AUTHORIZATION_CHANGED"
            ? "authorization-changed"
            : null,
      });
    },
  };