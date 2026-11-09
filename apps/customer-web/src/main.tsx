import {
  StrictMode,
  Suspense,
} from "react";

import {
  createRoot,
} from "react-dom/client";

import {
  configureApiClient,
} from "@onsetway/api-client";

import {
  initializeI18n,
  resolveInitialLanguage,
} from "@onsetway/i18n";

import {
  APP_API_CONFIG,
} from "./config/api.config";

import App from "./App";

import "./index.css";

/*
 * ==========================================
 * GUEST APP (table QR, public menu, kiosk)
 * ==========================================
 *
 * No sign-in: every call is public. The menu
 * texts speak the guest's language (customer/
 * menu); the menu itself picks one of the
 * restaurant's menu languages.
 */
async function bootstrap() {
  configureApiClient(
    APP_API_CONFIG,
  );

  await initializeI18n({
    initialLanguage:
      resolveInitialLanguage({
        app:
          "customer",
      }),

    initialNamespaces: [
      "customer/menu",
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
        <App />
      </Suspense>
    </StrictMode>,
  );
}

void bootstrap();
