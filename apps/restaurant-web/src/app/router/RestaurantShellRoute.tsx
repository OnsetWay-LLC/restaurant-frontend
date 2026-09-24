import {
  useMemo,
  useState,
} from "react";

import {
  signOut,
} from "@onsetway/auth";

import {
  LogOut,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  useMatches,
} from "react-router-dom";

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
  RestaurantAppShell,
} from "../shell/RestaurantAppShell";

import {
  isRestaurantRouteHandle,
} from "./route.types";

import {
  useAccessProfile,
  useAllowedPermissions,
} from "@onsetway/access-control";

const branches: BranchOption[] = [
  {
    id: "main",
    name: "Main Branch",
  },

  {
    id: "west",
    name: "West Branch",
  },
];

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

export function RestaurantShellRoute() {
  /*
   * Access profile is guaranteed "ready" here:
   * the router wraps this route in
   * AccessProfileGate → RequireAppAccess.
   */
  const {
    profile,
  } =
    useAccessProfile();

  /*
   * Allowed permission codes in the current
   * scope (tenant for now; the branch selector
   * will switch the scope).
   */
  const permissions =
    useAllowedPermissions();

  const [
  isLoggingOut,
  setIsLoggingOut,
] =
  useState(false);
  /*
   * React Router matches.
   *
   * نستخدمها لبناء Breadcrumb
   * حسب الـURL الحالي.
   */

  const matches =
    useMatches();

  /*
   * Shared translations.
   *
   * Profile / Settings / Sign Out
   * موجودة في common.json العام.
   */
  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  /*
   * Current branch state.
   *
   * مؤقتًا local state.
   * لاحقًا Phase 8 تجي من App/Branch Context.
   */
  const [
    branchId,
    setBranchId,
  ] =
    useState(
      "main",
    );

  /*
   * Current Theme.
   *
   * getInitialTheme():
   *
   * stored preference
   *      ↓
   * system preference
   *      ↓
   * light/dark
   */
  const [
    theme,
    setTheme,
  ] =
    useState<ThemeMode>(
      () =>
        getInitialTheme(),
    );

  /*
   * Theme event handler.
   *
   * ThemeSwitcher تقول:
   * "user wants dark"
   *
   * وهون التطبيق فعليًا يطبقها.
   */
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
   * Build Breadcrumb automatically
   * from React Router matches.
   */
  const breadcrumbs =
    useMemo(() => {
      const routeCrumbs =
        matches.flatMap(
          (match) => {
            if (
              !isRestaurantRouteHandle(
                match.handle,
              ) ||
              !match.handle
                .breadcrumbKey
            ) {
              return [];
            }

            return [
              {
                labelKey:
                  match.handle
                    .breadcrumbKey,

                pathname:
                  match.pathname,
              },
            ];
          },
        );

      return routeCrumbs.map(
        (
          crumb,
          index,
        ) => ({
          labelKey:
            crumb.labelKey,

          path:
            index <
            routeCrumbs.length -
              1
              ? crumb.pathname
              : undefined,
        }),
      );
    }, [matches]);

  /*
   * Get current i18n language.
   */
  const currentLanguage =
    isSupportedLanguage(
      i18n.resolvedLanguage,
    )
      ? i18n.resolvedLanguage
      : "en";

  /*
   * User menu.
   *
   * لاحقًا user نفسه يأتي من Auth state.
   */
  /*
   * Sign out — this browser only.
   * "Sign out of all devices" lives in
   * Account security (/account/security).
   *
   * signOut() always clears the local
   * session and goes to /login (platform-web)
   * even if the request fails.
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

  const userMenuItems:
    UserMenuItem[] = [
      {
        id: "profile",

        label:
          tCommon(
            "composite.profile",
          ),

        icon: (
          <UserRound
            className="size-4"
          />
        ),
      },

      {
        id: "account-security",

        label:
          tCommon(
            "composite.accountSecurity",
          ),

        icon: (
          <ShieldCheck
            className="size-4"
          />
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
          id:
            "logout",

          label:
            tCommon(
              "composite.signOut",
            ),

          icon: (
            <LogOut
              className="size-4"
            />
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

  const accessProfile =
    profile;

  return (
    <RestaurantAppShell
      /*
       * Permissions
       */
     permissions={
      permissions
    }

      /*
       * Router-generated breadcrumbs
       */
      breadcrumbs={
        breadcrumbs
      }

      /*
       * Branch
       */
      branches={
        branches
      }

      branchId={
        branchId
      }

      onBranchChange={
        setBranchId
      }

      /*
       * Theme
       */
      theme={
        theme
      }

      onThemeChange={
        handleThemeChange
      }

      /*
       * Languages
       */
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
          !isSupportedLanguage(
            language,
          )
        ) {
          return;
        }

        void changeAppLanguage(
          "restaurant",
          language,
        );
      }}

      /*
       * Connection
       */
      connectionStatus="online"

      /*
       * Notifications
       */
      notificationCount={
        4
      }

      /*
       * Current user
       */
    user={{
      name:
        accessProfile
          .user
          .fullName ??
        accessProfile
          .user
          .username,

      email:
        accessProfile
          .user
          .email ??
        undefined,
    }}

      userMenuItems={
        userMenuItems
      }


      
    />
    
  );
}