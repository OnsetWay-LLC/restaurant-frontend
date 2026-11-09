import {
  getApiClient,
  toApiError,
  type ApiClientAuthBridge,
} from "@onsetway/api-client";

import {
  AUTH_API_CLIENT_BRIDGE,
  clearAuthSession,
  getAuthSession,
  refreshToken,
  setAuthSession,
  type AuthSession,
} from "@onsetway/auth";

import type {
  PinLoginResult,
} from "./pos-types";

/*
 * ==========================================
 * THE CASHIER'S PIN SESSION = THE SESSION
 * ==========================================
 *
 * POST /pos/auth/pin-login returns normal
 * access / refresh tokens tied to the terminal
 * (§1.2). They go into the shared auth session
 * store exactly like a normal sign-in, so every
 * getApiClient() call carries the Bearer and a
 * 401 refreshes through POST /auth/refresh —
 * no POS-only token plumbing.
 *
 * The session lives in this browser tab only
 * (sessionStorage), like any staff sign-in.
 */
export function installPinSession(result: PinLoginResult): AuthSession {
  const session: AuthSession = {
    accessToken: result.access_token,
    refreshToken: result.refresh_token,
    expiresAt: result.expires_at,
    sessionId: result.session_id,
    user: {
      id: result.user.id,
      email: "",
      fullName: result.user.full_name,
      defaultBranchId: result.terminal.branch_id ?? null,
      mustChangePassword: false,
      mfaEnabled: false,
    },
  };

  setAuthSession(session);

  return session;
}

/*
 * Ends a session on the server with ITS OWN
 * token (the store may already hold the next
 * cashier's). An expired access token is
 * renewed once with its refresh token. Never
 * throws: locally the session is gone anyway.
 */
export async function endSessionOnServer(session: AuthSession | null): Promise<void> {
  if (!session) return;

  const logout = (token: string) => getApiClient().post("/auth/logout", undefined, { headers: { Authorization: `Bearer ${token}` } });

  try {
    await logout(session.accessToken);
  } catch (error) {
    if (toApiError(error).status !== 401) return;

    try {
      const renewed = await refreshToken({ refreshToken: session.refreshToken });

      await logout(renewed.accessToken);
    } catch {
      // already ended (12 h, revoked): nothing to do
    }
  }
}

/*
 * Clears this tab's session now and ends it on
 * the server in the background.
 */
export function dropCurrentSession(): Promise<void> {
  const session = getAuthSession();

  clearAuthSession();

  return endSessionOnServer(session);
}

/*
 * ==========================================
 * API CLIENT BRIDGE FOR THE POS
 * ==========================================
 *
 * The platform bridge, with two POS rules:
 *
 * - the PIN endpoints are public (X-Device-
 *   Token): never attach a Bearer there, so a
 *   wrong PIN (401) is never mistaken for an
 *   expired session and "refreshed".
 * - a PIN session that can't be renewed goes
 *   back to the PIN pad, not to the platform
 *   sign-in page (`onPinSessionLost`).
 */
const PUBLIC_POS_PATHS = ["/pos/auth/pin-login", "/pos/auth/approve"];

function pathOf(url: string): string {
  try {
    return new URL(url, "http://onsetway.local").pathname;
  } catch {
    return url.split("?")[0] ?? url;
  }
}

export function isPublicPosPath(url: string): boolean {
  return PUBLIC_POS_PATHS.includes(pathOf(url).replace(/^\/api\/v1(?=\/)/, ""));
}

export function createPosAuthBridge(options: { isPinSession: () => boolean; onPinSessionLost: () => void }): ApiClientAuthBridge {
  return {
    ...AUTH_API_CLIENT_BRIDGE,

    shouldAttachAccessToken(context) {
      return !isPublicPosPath(context.url) && AUTH_API_CLIENT_BRIDGE.shouldAttachAccessToken(context);
    },

    onAuthenticationFailure(error) {
      if (options.isPinSession()) {
        clearAuthSession();
        options.onPinSessionLost();
        return;
      }

      AUTH_API_CLIENT_BRIDGE.onAuthenticationFailure(error);
    },
  };
}
