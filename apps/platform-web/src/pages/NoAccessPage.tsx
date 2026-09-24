import {
  Navigate,
} from "react-router-dom";

import {
  signOut,
} from "@onsetway/auth";

import {
  NoApplicationsPage,
} from "@onsetway/error-pages";

import {
  loadMyAccessProfile,
  useAccessProfile,
} from "@onsetway/access-control";

import {
  APP_CATALOG,
} from "../config/app-catalog";

import {
  getAvailableApps,
} from "./launcher-target";

/*
 * ==========================================
 * /no-access
 * ==========================================
 *
 * Signed in, but the account has no
 * application yet.
 *
 * "Try again" reloads the access profile:
 * once an admin assigns a role, the user
 * goes straight to /apps (→ their app).
 */
export function NoAccessPage() {
  const {
    profile,
  } =
    useAccessProfile();

  if (
    profile &&
    getAvailableApps(
      profile,
      APP_CATALOG,
    ).length > 0
  ) {
    return (
      <Navigate
        to="/apps"
        replace
      />
    );
  }

  return (
    <NoApplicationsPage
      homeHref="/apps"
      onRetry={() => {
        void loadMyAccessProfile(
          true,
        ).catch(
          () => undefined,
        );
      }}
      onSignOut={() => {
        void signOut();
      }}
    />
  );
}
