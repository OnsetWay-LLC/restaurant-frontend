import {
  useMemo,
  useState,
} from "react";

import {
  LogOut,
  ShieldCheck,
} from "lucide-react";

import {
  useMatches,
} from "react-router-dom";

import {
  signOut,
} from "@onsetway/auth";

import {
  useAccessProfile,
  useAllowedPermissions,
} from "@onsetway/access-control";

import {
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import type {
  BranchOption,
  LanguageOption,
  UserMenuItem,
} from "@onsetway/ui";

import {
  applyTheme,
  getInitialTheme,
  type ThemeMode,
} from "@onsetway/design-tokens";

import {
  useBranchContext,
} from "../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../branch/branch.types";

import {
  buildNavigation,
} from "../features/build-navigation";

import {
  RESTAURANT_FEATURES,
} from "../features/feature-registry";

import {
  RestaurantAppShell,
} from "../shell/RestaurantAppShell";

import {
  PageTitleContext,
  type BreadcrumbItem,
} from "../shell/breadcrumb";

import {
  isRestaurantRouteHandle,
} from "./route.types";

/*
 * One source for the language list.
 */
const languages: LanguageOption[] =
  SUPPORTED_LANGUAGES.map(
    (language) => ({
      value:
        language.code,
      label:
        language.nativeName,
    }),
  );

/*
 * ==========================================
 * RESTAURANT SHELL ROUTE
 * ==========================================
 *
 * Connects the shell to real data:
 *
 * - sidebar   ← feature registry ∩ permissions
 * - branches  ← BranchProvider (Backend list)
 * - crumbs    ← route handles
 * - user      ← access profile
 *
 * Rendered inside RestaurantAccessBoundary,
 * so the access profile is ready here.
 */
export function RestaurantShellRoute() {
  const {
    profile,
  } =
    useAccessProfile();

  const permissions =
    useAllowedPermissions();

  const {
    branches,
    selectedBranchId,
    canSelectAll,
    status: branchStatus,
    selectBranch,
  } =
    useBranchContext();

  const matches =
    useMatches();

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    t: tRestaurant,
  } =
    useTranslation(
      "restaurant/common",
    );

  const [
    isLoggingOut,
    setIsLoggingOut,
  ] =
    useState(false);

  /*
   * Set by detail pages (usePageTitle) to
   * show a real name as the last crumb.
   */
  const [
    pageTitle,
    setPageTitle,
  ] =
    useState<string | null>(null);

  const [
    theme,
    setTheme,
  ] =
    useState<ThemeMode>(
      () =>
        getInitialTheme(),
    );

  /*
   * Sidebar: only screens this user may open.
   */
  const navigation =
    useMemo(
      () =>
        buildNavigation(
          RESTAURANT_FEATURES,
          permissions,
        ),
      [permissions],
    );

  /*
   * Breadcrumbs of the deepest matched route.
   */
  const routeBreadcrumbs =
    useMemo<BreadcrumbItem[]>(
      () => {
        for (
          let index =
            matches.length - 1;
          index >= 0;
          index -= 1
        ) {
          const handle =
            matches[index]
              .handle;

          if (
            isRestaurantRouteHandle(
              handle,
            )
          ) {
            return handle.breadcrumbs;
          }
        }

        return [];
      },
      [matches],
    );

  const breadcrumbs =
    useMemo<BreadcrumbItem[]>(
      () =>
        pageTitle &&
        routeBreadcrumbs.length > 0
          ? [
              ...routeBreadcrumbs.slice(0, -1),
              {
                ...routeBreadcrumbs[
                  routeBreadcrumbs.length - 1
                ],
                label:
                  pageTitle,
              },
            ]
          : routeBreadcrumbs,
      [
        routeBreadcrumbs,
        pageTitle,
      ],
    );

  /*
   * Branch selector options. Tenant access
   * adds "All branches" first.
   */
  const branchOptions =
    useMemo<BranchOption[]>(
      () => [
        ...(canSelectAll
          ? [
              {
                id: ALL_BRANCHES,
                name: tRestaurant(
                  "branch.allBranches",
                ),
              },
            ]
          : []),
        ...branches.map(
          (branch) => ({
            id:
              branch.id,
            name:
              branch.name,
          }),
        ),
      ],
      [
        canSelectAll,
        branches,
        tRestaurant,
      ],
    );

  const currentLanguage =
    isSupportedLanguage(
      i18n.resolvedLanguage,
    )
      ? i18n.resolvedLanguage
      : "en";

  function handleThemeChange(
    nextTheme: ThemeMode,
  ) {
    applyTheme(
      nextTheme,
    );

    setTheme(
      nextTheme,
    );
  }

  /*
   * Sign out — this browser only.
   * "Sign out of all devices" lives in
   * Account security (/account/security).
   */
  async function handleLogout() {
    if (
      isLoggingOut
    ) {
      return;
    }

    setIsLoggingOut(
      true,
    );

    await signOut();
  }

  const userMenuItems: UserMenuItem[] = [
    {
      id: "account-security",
      label:
        tCommon(
          "composite.accountSecurity",
        ),
      icon: (
        <ShieldCheck className="size-4" />
      ),
      /*
       * Lives in platform-web: full document
       * navigation through the Gateway.
       */
      onSelect: () => {
        window.location.assign(
          "/account/security",
        );
      },
    },
    {
      id: "logout",
      label:
        tCommon(
          "composite.signOut",
        ),
      icon: (
        <LogOut className="size-4" />
      ),
      separatorBefore:
        true,
      destructive:
        true,
      disabled:
        isLoggingOut,
      onSelect: () => {
        void handleLogout();
      },
    },
  ];

  if (
    !profile
  ) {
    return null;
  }

  return (
    <PageTitleContext.Provider
      value={
        setPageTitle
      }
    >
    <RestaurantAppShell
      navigation={
        navigation
      }
      breadcrumbs={
        breadcrumbs
      }
      branches={
        branchOptions
      }
      branchId={
        selectedBranchId ??
        undefined
      }
      onBranchChange={
        selectBranch
      }
      /*
       * Loading, failed, or nothing to choose
       * between → not interactive.
       */
      branchSelectorDisabled={
        branchStatus !==
          "ready" ||
        branchOptions.length <=
          1
      }
      theme={
        theme
      }
      onThemeChange={
        handleThemeChange
      }
      languages={
        languages
      }
      language={
        currentLanguage
      }
      onLanguageChange={(
        language,
      ) => {
        if (
          isSupportedLanguage(
            language,
          )
        ) {
          void changeAppLanguage(
            "restaurant",
            language,
          );
        }
      }}
      user={{
        name:
          profile.user
            .fullName ??
          profile.user
            .username,
        email:
          profile.user
            .email ??
          undefined,
      }}
      userMenuItems={
        userMenuItems
      }
    />
    </PageTitleContext.Provider>
  );
}
