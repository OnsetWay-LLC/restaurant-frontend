import {
  useEffect,
  type ReactNode,
} from "react";

import {
  redirectToLogin,
} from "../session/redirect-to-login";

import {
  getCurrentReturnTo,
} from "../session/return-to";

import {
  useAuthSession,
} from "../session/use-auth-session";

export interface RequireAuthProps {
  children:
    ReactNode;

  /*
   * Rendered for the instant between
   * "no session" and the browser leaving
   * the page.
   */
  fallback?:
    ReactNode;
}

/*
 * ==========================================
 * REQUIRE AUTH
 * ==========================================
 *
 * Wrap any staff page that needs a signed-in
 * user.
 *
 * No session → /login?returnTo=<this page>
 *
 * Also reacts when the session disappears
 * while the page is open (sign-out, revoked
 * session, failed refresh).
 *
 * Intentionally router-free so it also works
 * in apps without React Router (POS, KDS).
 *
 * UX only: the Backend still rejects every
 * unauthenticated API request.
 */
export function RequireAuth({
  children,

  fallback =
    null,
}: RequireAuthProps) {
  const session =
    useAuthSession();

  useEffect(
    () => {
      if (!session) {
        redirectToLogin({
          returnTo:
            getCurrentReturnTo(),
        });
      }
    },
    [
      session,
    ],
  );

  if (!session) {
    return (
      <>
        {fallback}
      </>
    );
  }

  return (
    <>
      {children}
    </>
  );
}
