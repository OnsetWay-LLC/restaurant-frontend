
import {
  StrictMode,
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
} from "@onsetway/auth";
import {
  APP_API_CONFIG,
} from "./config/api.config";

import App from "./App.tsx";

import "./index.css";

/*
 * ==========================================
 * SHARED API CLIENT
 * ==========================================
 *
 * KDS provides its runtime Backend URL
 * to the shared @onsetway/api-client.
 *
 * Auth/API packages themselves do not
 * know anything about POS URLs.
 */
configureApiClient(
  APP_API_CONFIG,
);
configureApiClientAuthBridge(
  AUTH_API_CLIENT_BRIDGE,
);
createRoot(
  document.getElementById(
    "root",
  )!,
).render(
  <StrictMode>
    {/*
      * Signed-in staff only:
      * no session → /login?returnTo=<this app>
      */}
    <RequireAuth>
      <App />
    </RequireAuth>
  </StrictMode>,
);