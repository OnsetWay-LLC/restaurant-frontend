import {
  StrictMode,
  Suspense,
} from "react";

import {
  installPhase8DebugProbe,
} from "./dev/phase8-debug";


import {
  createRoot,
} from "react-dom/client";

import {
  RouterProvider,
} from "react-router-dom";

import {
  configureApiClient,
  configureApiClientAuthBridge,
} from "@onsetway/api-client";

import {
  AUTH_API_CLIENT_BRIDGE,
} from "@onsetway/auth";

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

installPhase8DebugProbe();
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

      initialNamespaces: [
        "auth",
        "platform/apps",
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
      <Suspense
        fallback={null}
      >
        <RouterProvider
          router={
            platformRouter
          }
        />
      </Suspense>
    </StrictMode>,
  );
}

void bootstrap();