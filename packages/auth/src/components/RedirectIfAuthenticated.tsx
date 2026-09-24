import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  getAuthSession,
} from "../session/auth-session.store";

import {
  goToAfterSignIn,
} from "../session/return-to";

export interface RedirectIfAuthenticatedProps {
  children:
    ReactNode;
}

/*
 * ==========================================
 * REDIRECT IF AUTHENTICATED
 * ==========================================
 *
 * For /login and /mfa only.
 *
 * Opening them while already signed in
 * sends the user on (returnTo or /apps)
 * instead of showing a second sign-in and
 * creating a duplicate Backend session.
 *
 * Checked once on entry: after a successful
 * sign-in on this page, the page itself
 * navigates (no double navigation).
 *
 * /forgot-password and /reset-password are
 * NOT wrapped: a reset link may be opened on
 * a shared device where someone else is
 * signed in.
 */
export function RedirectIfAuthenticated({
  children,
}: RedirectIfAuthenticatedProps) {
  const navigate =
    useNavigate();

  const [
    searchParams,
  ] =
    useSearchParams();

  const [
    signedInOnEntry,
  ] =
    useState(
      () =>
        getAuthSession() !==
        null,
    );

  useEffect(
    () => {
      if (signedInOnEntry) {
        goToAfterSignIn(
          searchParams.get(
            "returnTo",
          ),
          navigate,
        );
      }
    },
    [
      signedInOnEntry,
      searchParams,
      navigate,
    ],
  );

  if (signedInOnEntry) {
    return null;
  }

  return (
    <>
      {children}
    </>
  );
}
