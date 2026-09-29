import {
  StrictMode,
  Suspense,
} from "react";

import {
  createRoot,
} from "react-dom/client";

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
  loadTenantRuntimeConfig,
} from "./app/runtime-config";

import {
  queryClient,
} from "./app/lib/query-client";

import App from "./App";

import "./index.css";

async function bootstrap() {
  /*
   * ============================
   * Phase 1 — API Client
   * ============================
   *
   * Configure the shared HTTP
   * client before anything can
   * make Backend requests.
   */
  configureApiClient(
    APP_API_CONFIG,
  );

  configureApiClientAuthBridge(
    AUTH_API_CLIENT_BRIDGE,
  );

  /*
   * Session ended (sign-out, revoked, failed
   * refresh) → drop the cached authorization
   * profile as well.
   */
  subscribeAuthSession(
    () => {
      if (!getAuthSession()) {
        clearAccessProfile();

        /*
         * Never show the previous user's
         * cached data.
         */
        queryClient.clear();
      }
    },
  );

  /*
   * ============================
   * Phase 2 — Theme
   * ============================
   *
   * First:
   * determine saved/system theme
   * and apply it before React renders.
   */
  applyTheme(
    getInitialTheme(),
  );

  /*
   * ============================
   * Phase 3 — Runtime Config
   * ============================
   *
   * حاليًا Mock.
   *
   * لاحقًا ممكن هذا Configuration
   * يأتي من Backend / Activation.
   */
  const runtimeConfig =
    await loadTenantRuntimeConfig();

  /*
   * ============================
   * Phase 4 — Language
   * ============================
   *
   * Priority:
   *
   * backendPreferredLanguage
   * ↓
   * stored restaurant preference
   * ↓
   * activation tenant default
   * ↓
   * English fallback
   */
  const initialLanguage =
    resolveInitialLanguage({
      app:
        "restaurant",

      tenantDefaultLanguage:
        runtimeConfig.defaultLanguage,

      backendPreferredLanguage:
        undefined,
    });

  /*
   * Initialize i18next
   * BEFORE rendering React.
   */
  await initializeI18n({
    initialLanguage,

    initialNamespaces: [
      "restaurant/common",
      "restaurant/users",
      "restaurant/permissions",
      "restaurant/roles",
      "restaurant/organization",
      "restaurant/inventory",
      "validation",
      "errors",
    ],
  });

  /*
   * ============================
   * Start React
   * ============================
   */
  createRoot(
    document.getElementById(
      "root",
    )!,
  ).render(
    <StrictMode>
      <Suspense
        fallback={
          null
        }
      >
        <App />
      </Suspense>
    </StrictMode>,
  );
}

void bootstrap();