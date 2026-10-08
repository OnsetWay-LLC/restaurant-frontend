import {
  Link,
  Navigate,
} from "react-router-dom";

import {
  UserRound,
} from "lucide-react";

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
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
} from "@onsetway/ui";

import {
  ACCOUNT_HREF,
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
 *
 * «My account» stays reachable (change
 * password, sign out of all devices).
 * Employees never land here: with no app
 * they go to «My account» instead.
 */
export function NoAccessPage() {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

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
      extraActions={
        <Link
          to={ACCOUNT_HREF}
          className={`${buttonVariants({
            variant: "ghost",
            size: "lg",
          })} w-full sm:w-auto`}
        >
          <UserRound
            aria-hidden="true"
            className="size-4"
          />
          {t("composite.myAccount")}
        </Link>
      }
    />
  );
}
