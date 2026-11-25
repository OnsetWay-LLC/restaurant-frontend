import http from "node:http";

import os from "node:os";

import httpProxy from "http-proxy";

/*
 * ==========================================
 * LOCAL ENVIRONMENT
 * ==========================================
 *
 * Machine-specific values come from the
 * git-ignored root .env.local (see
 * .env.example). Already-exported shell
 * variables win, then .env.local, then .env.
 */
for (const file of [
  ".env.local",
  ".env",
]) {
  try {
    process.loadEnvFile(
      new URL(
        `../${file}`,
        import.meta.url,
      ),
    );
  } catch {
    /*
     * Optional file.
     */
  }
}

const GATEWAY_HOST =
  "0.0.0.0";

const GATEWAY_PORT =
  8080;

/*
 * ==========================================
 * INTERNAL DEVELOPMENT TARGETS
 * ==========================================
 */
const TARGETS = {
  platform:
    "http://127.0.0.1:5173",

  restaurant:
    "http://127.0.0.1:5174",

  pos:
    "http://127.0.0.1:5175",

  kds:
    "http://127.0.0.1:5176",

  customer:
    "http://127.0.0.1:5177",

  backend:
    process.env
      .ONSETWAY_DEV_BACKEND_URL ||
    "http://localhost:3000",
};

/*
 * ==========================================
 * LAN ADDRESSES (startup banner only)
 * ==========================================
 */
function getNetworkAddresses() {
  return Object.values(
    os.networkInterfaces(),
  )
    .flat()
    .filter(
      (address) =>
        address &&
        address.family ===
          "IPv4" &&
        !address.internal,
    )
    .map(
      (address) =>
        address.address,
    );
}

/*
 * ==========================================
 * DEV MOCKS (opt-in, .env.local)
 * ==========================================
 *
 * ONSETWAY_DEV_MOCK_PAGER=1 → the table pager
 * mock (tools/dev-mock/table-pager-mock.mjs):
 * watches the QR / waiter / kitchen calls and
 * adds the kitchen progress to the guest's
 * sent orders. Off = not even loaded.
 */
const pagerMock =
  process.env
    .ONSETWAY_DEV_MOCK_PAGER ===
  "1"
    ? (
        await import(
          "./dev-mock/table-pager-mock.mjs"
        )
      ).createTablePagerMock({
        backend:
          TARGETS.backend,
      })
    : null;

if (pagerMock) {
  console.log(
    "[mock] table pager ON",
  );
}

const proxy =
  httpProxy.createProxyServer({
    ws:
      true,

    xfwd:
      true,

    changeOrigin:
      true,
  });

function resolveTarget(
  url = "/",
) {
  /*
   * ========================================
   * API
   * ========================================
   */
  if (
    url.startsWith(
      "/api/",
    )
  ) {
    return TARGETS.backend;
  }

  /*
   * Uploaded images (menu items, branding,
   * logos…): the server answers them as
   * "/uploads/…" on its own host, so they
   * must reach the backend too — otherwise
   * the frontend dev server answers with its
   * HTML page and every image shows broken.
   */
  if (
    url.startsWith(
      "/uploads/",
    )
  ) {
    return TARGETS.backend;
  }

  /*
   * ========================================
   * VITE WEBSOCKETS
   * ========================================
   */
  if (
    url.startsWith(
      "/__vite_ws/platform",
    )
  ) {
    return TARGETS.platform;
  }

  if (
    url.startsWith(
      "/__vite_ws/restaurant",
    )
  ) {
    return TARGETS.restaurant;
  }

  if (
    url.startsWith(
      "/__vite_ws/pos",
    )
  ) {
    return TARGETS.pos;
  }

  if (
    url.startsWith(
      "/__vite_ws/kds",
    )
  ) {
    return TARGETS.kds;
  }

  if (
    url.startsWith(
      "/__vite_ws/customer",
    )
  ) {
    return TARGETS.customer;
  }

  /*
   * ========================================
   * BUSINESS APPS
   * ========================================
   */
  if (
    url ===
      "/apps/restaurant" ||
    url.startsWith(
      "/apps/restaurant/",
    )
  ) {
    return TARGETS.restaurant;
  }

  if (
    url ===
      "/apps/pos" ||
    url.startsWith(
      "/apps/pos/",
    )
  ) {
    return TARGETS.pos;
  }

  if (
    url ===
      "/apps/kds" ||
    url.startsWith(
      "/apps/kds/",
    )
  ) {
    return TARGETS.kds;
  }

  if (
    url ===
      "/apps/customer" ||
    url.startsWith(
      "/apps/customer/",
    )
  ) {
    return TARGETS.customer;
  }

  /*
   * Everything else belongs to platform-web:
   *
   * /
   * /login
   * /forgot-password
   * /reset-password
   * /verify-email
   * /mfa
   * /apps
   * platform assets
   */
  return TARGETS.platform;
}

/*
 * A supplier's quotation link in the RFQ email
 * is built as "/public/rfq-responses/<token>"
 * (no app prefix). The page lives in the
 * restaurant app: send the browser there.
 */
const SUPPLIER_LINK_PREFIX =
  "/public/rfq-responses/";

const server =
  http.createServer(
    (
      request,
      response,
    ) => {
      if (
        request.url?.startsWith(
          SUPPLIER_LINK_PREFIX,
        )
      ) {
        response.writeHead(
          302,
          {
            Location:
              `/apps/restaurant${request.url}`,
          },
        );
        response.end();

        return;
      }

      if (
        pagerMock?.handleLocal(
          request,
          response,
        )
      ) {
        return;
      }

      const target =
        resolveTarget(
          request.url,
        );

      const mockPlan =
        target ===
        TARGETS.backend
          ? pagerMock?.prepare(
              request,
            )
          : null;

      proxy.web(
        request,
        response,
        {
          target,

          ...(mockPlan?.selfHandleResponse
            ? {
                selfHandleResponse:
                  true,
              }
            : {}),
        },
      );
    },
  );

if (pagerMock) {
  proxy.on(
    "proxyRes",
    (
      proxyRes,
      request,
      response,
    ) =>
      pagerMock.onProxyRes(
        proxyRes,
        request,
        response,
      ),
  );
}

/*
 * ==========================================
 * WEBSOCKET / VITE HMR
 * ==========================================
 */
server.on(
  "upgrade",
  (
    request,
    socket,
    head,
  ) => {
    const target =
      resolveTarget(
        request.url,
      );

    proxy.ws(
      request,
      socket,
      head,
      {
        target,
      },
    );
  },
);

proxy.on(
  "error",
  (
    error,
    request,
    response,
  ) => {
    console.error(
      "[dev-gateway]",
      error.message,
    );

    if (
      response &&
      "writeHead" in response &&
      !response.headersSent
    ) {
      response.writeHead(
        502,
        {
          "Content-Type":
            "application/json",
        },
      );

      response.end(
        JSON.stringify({
          error:
            "DEV_GATEWAY_TARGET_UNAVAILABLE",
        }),
      );
    }
  },
);

server.listen(
  GATEWAY_PORT,
  GATEWAY_HOST,
  () => {
    console.log(
      [
        "",
        "Onsetway Development Gateway",
        "────────────────────────────────────",
        `Local:   http://localhost:${GATEWAY_PORT}`,
        ...getNetworkAddresses().map(
          (address) =>
            `Network: http://${address}:${GATEWAY_PORT}`,
        ),
        "",
        "Routes:",
        "/                    → platform-web :5173",
        "/login               → platform-web :5173",
        "/forgot-password     → platform-web :5173",
        "/reset-password      → platform-web :5173",
        "/verify-email        → platform-web :5173",
        "/mfa                 → platform-web :5173",
        "/apps                → platform-web :5173",
        "/apps/restaurant/*   → restaurant-web :5174",
        "/apps/pos/*          → pos-web :5175",
        "/apps/kds/*          → kds-web :5176",
        "/apps/customer/*     → customer-web :5177",
        "/public/rfq-responses/* → /apps/restaurant/public/rfq-responses/* (redirect)",
        `/api/*               → ${TARGETS.backend}`,
        `/uploads/*           → ${TARGETS.backend}`,
        ...(pagerMock
          ? [
              "/__mock/pager        → table pager mock state (?reset=1)",
            ]
          : []),
        "",
      ].join(
        "\n",
      ),
    );
  },
);