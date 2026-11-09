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
  RequireAuth,
  getAuthSession,
  signOut,
  subscribeAuthSession,
} from "@onsetway/auth";

import {
  AccessProfileGate,
  RequireAppAccess,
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

import App from "./App.tsx";

import "./index.css";

const HOME_HREF =
  "/apps/kds/";

const PRODUCT_LABEL =
  "KDS";

async function bootstrap() {
  /*
   * ==========================================
   * SHARED API CLIENT
   * ==========================================
   *
   * KDS provides its runtime Backend URL
   * to the shared @onsetway/api-client.
   */
  configureApiClient(
    APP_API_CONFIG,
  );

  configureApiClientAuthBridge(
    AUTH_API_CLIENT_BRIDGE,
  );

  /*
   * Session gone → forget the previous
   * user's access immediately.
   */
  subscribeAuthSession(
    () => {
      if (!getAuthSession()) {
        clearAccessProfile();
      }
    },
  );

  applyTheme(
    getInitialTheme(),
  );

  await initializeI18n({
    initialLanguage:
      resolveInitialLanguage({
        app:
          "kds",
      }),

    initialNamespaces: [
      "errors",
      "platform/apps",
      "kds/kds",
    ],
  });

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
        {/*
          * Signed in → access profile loaded →
          * "kds" in applications[] → app.
          */}
        <RequireAuth>
          <AccessProfileGate
            homeHref={
              HOME_HREF
            }
            productLabel={
              PRODUCT_LABEL
            }
          >
            <RequireAppAccess
              app="kds"
              productLabel={
                PRODUCT_LABEL
              }
              onSignOut={() => {
                void signOut();
              }}
            >
              <App />
            </RequireAppAccess>
          </AccessProfileGate>
        </RequireAuth>
      </Suspense>
    </StrictMode>,
  );
}

void bootstrap();
