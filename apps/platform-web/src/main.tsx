import {
  StrictMode,
  Suspense,
} from "react";

import {
  createRoot,
} from "react-dom/client";

import {
  RouterProvider,
} from "react-router-dom";

import {
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  queryClient,
} from "@onsetway/app-kit";

import {
  configureApiClient,
  configureApiClientAuthBridge,
} from "@onsetway/api-client";

import {
  AUTH_API_CLIENT_BRIDGE,
  getAuthSession,
  subscribeAuthSession,
} from "@onsetway/auth";

import {
  clearAccessProfile,
} from "@onsetway/access-control";

import {
  initializeI18n,
  resolveInitialLanguage,
} from "@onsetway/i18n";

import {
  applyTheme,
  getInitialTheme,
} from "@onsetway/design-tokens";

import {
  APP_API_CONFIG,
} from "./config/api.config";

import {
  platformRouter,
} from "./app/router/platform-router";

import {
  PlatformToaster,
} from "./app/PlatformToaster";

import "./index.css";

async function bootstrap() {
  /*
   * ==========================================
   * API CLIENT
   * ==========================================
   */
  configureApiClient(
    APP_API_CONFIG,
  );
  configureApiClientAuthBridge(
    AUTH_API_CLIENT_BRIDGE,
  );

  /*
   * ==========================================
   * SESSION → ACCESS PROFILE
   * ==========================================
   *
   * When the session ends (sign-out, revoked,
   * failed refresh), drop the cached
   * authorization profile too.
   *
   * Wired here because @onsetway/auth and
   * @onsetway/access-control intentionally do
   * not import each other.
   */
  subscribeAuthSession(
    () => {
      if (!getAuthSession()) {
        clearAccessProfile();
      }
    },
  );

  /*
   * ==========================================
   * THEME
   * ==========================================
   */
  applyTheme(
    getInitialTheme(),
  );

  /*
   * ==========================================
   * PLATFORM LANGUAGE
   * ==========================================
   */
  const initialLanguage =
    resolveInitialLanguage({
      app:
        "platform",
    });

  /*
   * ==========================================
   * SHARED AUTH TRANSLATIONS
   * ==========================================
   */
    await initializeI18n({
      initialLanguage,

      /*
       * errors is preloaded so the offline /
       * error pages can render their text
       * even when the network is gone.
       */
      initialNamespaces: [
        "auth",
        "validation",
        "errors",
        "platform/apps",
        "platform/account",
        "restaurant/attendance",
        "restaurant/leaves",
        "restaurant/discipline",
        "restaurant/advances",
        "restaurant/monthly-sheets",
        "restaurant/payroll",
      ],
    });

  /*
   * ==========================================
   * REACT
   * ==========================================
   */
  createRoot(
    document.getElementById(
      "root",
    )!,
  ).render(
    <StrictMode>
      <QueryClientProvider
        client={
          queryClient
        }
      >
        <Suspense
          fallback={null}
        >
          <RouterProvider
            router={
              platformRouter
            }
          />

          <PlatformToaster />
        </Suspense>
      </QueryClientProvider>
    </StrictMode>,
  );
}

void bootstrap();