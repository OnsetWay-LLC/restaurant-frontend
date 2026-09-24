import { useEffect, type ReactNode } from "react";

import {
  ErrorPage,
  FullPageLoader,
  errorPageKindFromError,
  errorReferenceFromError,
} from "@onsetway/error-pages";

import { loadMyAccessProfile } from "../store/access-profile.store";

import { useAccessProfile } from "../store/use-access-profile";

export interface AccessProfileGateProps {
  children: ReactNode;

  /*
   * Home of the current app, used by the
   * error page ("Go to home").
   */
  homeHref?: string;

  productLabel?: string;
}

/*
 * ==========================================
 * ACCESS PROFILE GATE
 * ==========================================
 *
 * Nothing below renders before the current
 * user's access profile has arrived:
 *
 * loading → unified full-page loader
 * error   → unified error page (offline /
 *           503 / 500) with a real retry
 * ready   → children
 *
 * Place it inside <RequireAuth>.
 */
export function AccessProfileGate({
  children,
  homeHref,
  productLabel,
}: AccessProfileGateProps) {
  const { status, profile, error } = useAccessProfile();

  /*
   * Load on mount, and again whenever the
   * store is cleared (e.g. session changed).
   * Failures are rendered from the store.
   */
  useEffect(() => {
    if (status === "idle") {
      void loadMyAccessProfile().catch(() => undefined);
    }
  }, [status]);

  if (status === "idle" || status === "loading") {
    return <FullPageLoader productLabel={productLabel} />;
  }

  if (status === "error" || !profile) {
    return (
      <ErrorPage
        kind={errorPageKindFromError(error)}
        reference={errorReferenceFromError(error)}
        homeHref={homeHref}
        productLabel={productLabel}
        onRetry={() => {
          void loadMyAccessProfile(true).catch(() => undefined);
        }}
      />
    );
  }

  return <>{children}</>;
}
