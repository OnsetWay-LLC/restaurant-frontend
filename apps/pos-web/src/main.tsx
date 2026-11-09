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

import App from "./App.tsx";

import {
  startQueryPersistence,
} from "./pos/query-client";

import {
  createPosAuthBridge,
} from "./pos/pin-session";

import {
  endPinSessionLocally,
  isPinOperator,
} from "./pos/terminal-store";

import "./index.css";

async function bootstrap() {
  /*
   * ==========================================
   * SHARED API CLIENT
   * ==========================================
   *
   * POS provides its runtime Backend URL
   * to the shared @onsetway/api-client.
   */
  configureApiClient(
    APP_API_CONFIG,
  );

  /*
   * The platform bridge + POS rules: the PIN
   * endpoints never carry a Bearer, and a PIN
   * session that can't be renewed returns to
   * the PIN pad instead of the sign-in page.
   */
  configureApiClientAuthBridge(
    createPosAuthBridge({
      isPinSession:
        isPinOperator,
      onPinSessionLost:
        endPinSessionLocally,
    }),
  );

  /*
   * Session gone or replaced (manager → PIN
   * cashier) → forget the previous user's
   * access immediately.
   */
  let sessionUserId =
    getAuthSession()?.user.id ?? null;

  subscribeAuthSession(
    () => {
      const next =
        getAuthSession()?.user.id ?? null;

      if (next !== sessionUserId) {
        clearAccessProfile();
      }

      sessionUserId =
        next;
    },
  );

  applyTheme(
    getInitialTheme(),
  );

  /*
   * Offline: last replies back from this
   * device; the app shell from the service
   * worker (production builds only).
   */
  startQueryPersistence();

  if (
    import.meta.env.PROD &&
    "serviceWorker" in navigator
  ) {
    void navigator.serviceWorker
      .register(
        `${import.meta.env.BASE_URL}sw.js`,
        {
          scope:
            import.meta.env.BASE_URL,
        },
      )
      .catch(() => undefined);
  }

  await initializeI18n({
    initialLanguage:
      resolveInitialLanguage({
        app:
          "pos",
      }),

    initialNamespaces: [
      "errors",
      "platform/apps",
      "pos/qr",
      "pos/pos",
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
          * No platform sign-in here: a registered
          * device opens on the PIN pad; the
          * account is asked for only to set the
          * device up or to work with it
          * (TerminalGate).
          */}
        <App />
      </Suspense>
    </StrictMode>,
  );
}

void bootstrap();
