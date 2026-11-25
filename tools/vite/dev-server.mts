import {
  fileURLToPath,
} from "node:url";

import {
  loadEnv,
  type ServerOptions,
} from "vite";

/*
 * ==========================================
 * SHARED DEV SERVER OPTIONS
 * ==========================================
 *
 * Used by every app's vite.config.ts.
 *
 * Machine-specific values (Backend LAN IP,
 * etc.) live in the git-ignored root
 * .env.local — see .env.example.
 */
const REPO_ROOT =
  fileURLToPath(
    new URL(
      "../..",
      import.meta.url,
    ),
  );

const DEFAULT_BACKEND_URL =
  "http://localhost:3000";

/*
 * Must match GATEWAY_PORT in
 * tools/dev-gateway.mjs.
 */
const GATEWAY_PORT =
  8080;

export type DevAppKey =
  | "platform"
  | "restaurant"
  | "pos"
  | "kds"
  | "customer";

export interface DevServerOptionsInput {
  app:
    DevAppKey;

  port:
    number;

  mode:
    string;
}

export function createDevServerOptions({
  app,
  port,
  mode,
}: DevServerOptionsInput): ServerOptions {
  const env =
    loadEnv(
      mode,
      REPO_ROOT,
      "ONSETWAY_DEV_",
    );

  const backendUrl =
    env.ONSETWAY_DEV_BACKEND_URL ||
    DEFAULT_BACKEND_URL;

  return {
    host:
      "0.0.0.0",

    port,

    strictPort:
      true,

    /*
     * Direct development:
     *
     * localhost:<port>/api/*
     *        ↓
     * Backend
     */
    proxy: {
      "/api": {
        target:
          backendUrl,

        changeOrigin:
          true,
      },

      /*
       * Uploaded images ("/uploads/…") live on
       * the backend host too.
       */
      "/uploads": {
        target:
          backendUrl,

        changeOrigin:
          true,
      },
    },

    /*
     * Integration mode through the
     * same-origin Gateway (:8080).
     *
     * No ws.host on purpose: the Vite
     * client then connects to the page's
     * own hostname, so HMR works whether
     * the Gateway is opened via localhost
     * or any LAN IP.
     */
    ...(mode ===
    "gateway"
      ? {
          ws: {
            clientPort:
              GATEWAY_PORT,

            path:
              `/__vite_ws/${app}`,
          },
        }
      : {}),
  };
}

/*
 * The address guests' phones open, baked into
 * the app as import.meta.env.VITE_PUBLIC_ORIGIN
 * (QR codes and guest links). Empty = the page's
 * own address. See .env.example.
 */
export function publicOriginDefine(mode: string): Record<string, string> {
  const env =
    loadEnv(
      mode,
      REPO_ROOT,
      "ONSETWAY_DEV_",
    );

  return {
    "import.meta.env.VITE_PUBLIC_ORIGIN":
      JSON.stringify((env.ONSETWAY_DEV_PUBLIC_ORIGIN ?? "").trim().replace(/\/+$/, "")),
  };
}
