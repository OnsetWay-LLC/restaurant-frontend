import {
  refreshToken,
} from "../api";

import type {
  AuthSession,
} from "../types";

import {
  getAuthSession,
  setAuthSession,
} from "./auth-session.store";

/*
 * ==========================================
 * REFRESH AUTH SESSION
 * ==========================================
 *
 * Takes the current refresh token,
 * asks Backend for a rotated token pair,
 * then atomically replaces the token fields
 * inside the existing AuthSession.
 *
 * IMPORTANT:
 *
 * User is preserved because Backend refresh
 * response does not return user.
 */
export async function refreshAuthSession():
  Promise<
    AuthSession
    | null
  > {
  /*
   * Snapshot the session that started
   * this refresh.
   */
  const sessionAtStart =
    getAuthSession();

  if (
    !sessionAtStart
  ) {
    return null;
  }

  if (
    !sessionAtStart
      .refreshToken
  ) {
    return null;
  }

  const result =
    await refreshToken({
      refreshToken:
        sessionAtStart
          .refreshToken,
    });

  /*
   * Read again after awaiting Backend.
   *
   * Why?
   *
   * User may have logged out while the
   * refresh request was still in flight.
   *
   * Never resurrect an already-cleared
   * session.
   */
  const currentSession =
    getAuthSession();

  if (
    !currentSession
  ) {
    return null;
  }

  /*
   * If another operation replaced the
   * refresh token while this request was
   * running, this result is stale.
   */
  if (
    currentSession
      .refreshToken !==
    sessionAtStart
      .refreshToken
  ) {
    return null;
  }

  /*
   * ATOMIC SESSION REPLACEMENT
   *
   * REFRESH_A disappears completely.
   * REFRESH_B becomes the current token.
   */
  const nextSession:
    AuthSession =
    {
      ...currentSession,

      accessToken:
        result.accessToken,

      refreshToken:
        result.refreshToken,

      expiresAt:
        result.expiresAt,

      sessionId:
        result.sessionId,
    };

  setAuthSession(
    nextSession,
  );

  return nextSession;
}