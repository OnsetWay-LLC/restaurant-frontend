import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  signOut,
} from "@onsetway/auth";

import {
  ErrorPage,
  FullPageLoader,
  NoAppAccessPage,
  errorPageKindFromError,
  errorReferenceFromError,
} from "@onsetway/error-pages";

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

// import {
//   restaurantNavigation,
// } from "../shell/navigation";

import {
  isRestaurantRouteHandle,
} from "./route.types";

import {
  loadMyAccessProfile,
  useAccessProfile,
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

const languages: LanguageOption[] = [
  {
    value: "en",
    label: "English",
  },

  {
    value: "ar",
    label: "العربية",
  },

  {
    value: "zh",
    label: "中文",
  },

  {
    value: "de",
    label: "Deutsch",
  },

  {
    value: "es",
    label: "Español",
  },

  {
    value: "pt",
    label: "Português",
  },

  {
    value: "it",
    label: "Italiano",
  },

  {
    value: "fr",
    label: "Français",
  },

  {
    value: "tr",
    label: "Türkçe",
  },
];

// const allPermissions =
//   new Set<string>(
//     restaurantNavigation.flatMap(
//       (item) => {
//         const permissions:
//           string[] = [];

//         if (item.permission) {
//           permissions.push(
//             item.permission,
//           );
//         }

//         item.children?.forEach(
//           (child) => {
//             if (
//               child.permission
//             ) {
//               permissions.push(
//                 child.permission,
//               );
//             }
//           },
//         );

//         return permissions;
//       },
//     ),
//   );


export function RestaurantShellRoute() {
  const accessProfileState =
  useAccessProfile();

  useEffect(
    () => {
      /*
       * Failures are rendered from the store
       * state (unified error page below).
       */
      void loadMyAccessProfile().catch(
        () => undefined,
      );
    },
    [],
  );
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
  /*
   * ==========================================
   * ACCESS PROFILE STATES (unified pages)
   * ==========================================
   */
  if (
    accessProfileState.status ===
      "loading" ||
    accessProfileState.status ===
      "idle"
  ) {
    return (
      <FullPageLoader
        productLabel="Restaurant"
      />
    );
  }

  if (
    accessProfileState.status ===
      "error" ||
    !accessProfileState.profile
  ) {
    return (
      <ErrorPage
        kind={
          errorPageKindFromError(
            accessProfileState.error,
          )
        }
        reference={
          errorReferenceFromError(
            accessProfileState.error,
          )
        }
        homeHref="/apps/restaurant/"
        productLabel="Restaurant"
        onRetry={() => {
          void loadMyAccessProfile(
            true,
          ).catch(
            () => undefined,
          );
        }}
      />
    );
  }

  const accessProfile =
    accessProfileState.profile;

  /*
   * App Access comes only from
   * accessProfile.applications (Backend).
   */
  const restaurantAccess =
    accessProfile.applications.find(
      (application) =>
        application.code ===
        "restaurant",
    );

  if (
    !restaurantAccess
  ) {
    return (
      <NoAppAccessPage
        homeHref="/apps"
        productLabel="Restaurant"
        onSignOut={() => {
          void signOut();
        }}
      />
    );
  }

    /*
 * ==========================================
 * EFFECTIVE TENANT PERMISSIONS
 * ==========================================
 *
 * Temporary RBAC-1 strategy:
 *
 * We are testing OWNER / tenant-level
 * permissions first.
 *
 * Branch-aware permission resolution
 * will be connected after Current Branch
 * is backed by real branch data.
 *
 * Backend access profile is the source
 * of truth.
 */
const permissions =
  new Set<string>(
    accessProfile
      .scopes
      .tenant
      .permissions
      .filter(
        (permission) =>
          permission.effect ===
          "allow",
      )
      .map(
        (permission) =>
          permission.code,
      ),
  );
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