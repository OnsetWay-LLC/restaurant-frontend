import type { ReactNode } from "react";

import { NoAppAccessPage } from "@onsetway/error-pages";

import { useTranslation } from "@onsetway/i18n";

import { hasAppAccess } from "../helpers/applications";

import { useAccessProfile } from "../store/use-access-profile";

import type { ApplicationCode } from "../types";

export interface RequireAppAccessProps {
  app: ApplicationCode;

  children: ReactNode;

  /*
   * Enables "Sign out" on the no-access page.
   */
  onSignOut?: () => void;

  productLabel?: string;
}

/*
 * ==========================================
 * REQUIRE APP ACCESS
 * ==========================================
 *
 * Decided ONLY from
 * accessProfile.applications (Backend).
 * Never inferred from permissions or roles.
 *
 * Place it inside <AccessProfileGate>.
 */
export function RequireAppAccess({
  app,
  children,
  onSignOut,
  productLabel,
}: RequireAppAccessProps) {
  const { profile } = useAccessProfile();

  const { t } = useTranslation("errors");

  if (!profile) {
    return null;
  }

  if (!hasAppAccess(profile, app)) {
    return (
      <NoAppAccessPage
        applicationName={t(`applications.${app}`)}
        productLabel={productLabel}
        onSignOut={onSignOut}
      />
    );
  }

  return <>{children}</>;
}
