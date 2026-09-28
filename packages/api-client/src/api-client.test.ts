import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";

import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  configureApiClient,
  configureApiClientAuthBridge,
} from "./api-client";

import type {
  ApiClientAuthBridge,
} from "./api-client.types";

/*
 * ==========================================
 * FAKE BACKEND
 * ==========================================
 *
 * Accepts only the token in `validToken`;
 * everything else gets 401.
 */
let validToken: string;

let seenAuthorization: (string | null)[];

function respond(
  config: InternalAxiosRequestConfig,
  status: number,
): AxiosResponse {
  return {
    data: {
      ok: status < 400,
    },
    status,
    statusText: String(status),
    headers: {},
    config,
  };
}

const fakeAdapter: AxiosAdapter = async (config) => {
  const authorization =
    AxiosHeaders.from(config.headers).get("Authorization");

  const header =
    typeof authorization === "string"
      ? authorization
      : null;

  seenAuthorization.push(header);

  if (header === `Bearer ${validToken}`) {
    return respond(config, 200);
  }

  throw new AxiosError(
    "Unauthorized",
    "ERR_BAD_REQUEST",
    config,
    null,
    {
      ...respond(config, 401),
      data: unauthorizedBody,
    },
  );
};

/*
 * Body the fake Backend sends with 401.
 */
let unauthorizedBody: Record<string, unknown>;

/*
 * ==========================================
 * FAKE AUTH BRIDGE
 * ==========================================
 */
let currentToken: string | null;

function createBridge(
  refreshResult: () => Promise<string | null>,
) {
  const bridge = {
    isTerminalAuthError: vi.fn(
      (error: { code: string | null }) =>
        error.code === "SEC_SESSION_REVOKED",
    ),

    getAccessToken: vi.fn(() => currentToken),

    shouldAttachAccessToken: vi.fn(
      ({ url }: { url: string }) => url !== "/auth/login",
    ),

    refreshAccessToken: vi.fn(async () => {
      const token = await refreshResult();

      currentToken = token;

      return token;
    }),

    onAuthenticationFailure: vi.fn(),
  } satisfies ApiClientAuthBridge;

  configureApiClientAuthBridge(bridge);

  return bridge;
}

function createClient() {
  const client = configureApiClient({
    baseURL: "/api/v1",
  });

  client.defaults.adapter = fakeAdapter;

  return client;
}

beforeEach(() => {
  validToken = "ACCESS_A";
  currentToken = "ACCESS_A";
  seenAuthorization = [];
  unauthorizedBody = {
    code: "ACCESS_TOKEN_EXPIRED",
  };
});

describe("Authorization header", () => {
  it("attaches the current access token", async () => {
    createBridge(async () => null);

    const client = createClient();

    await client.get("/security/me/access-profile");

    expect(seenAuthorization).toEqual(["Bearer ACCESS_A"]);
  });

  it("never overwrites an explicit Authorization header", async () => {
    validToken = "CHALLENGE";

    createBridge(async () => null);

    const client = createClient();

    await client.post("/security/mfa/verify", null, {
      headers: {
        Authorization: "Bearer CHALLENGE",
      },
    });

    expect(seenAuthorization).toEqual(["Bearer CHALLENGE"]);
  });

  it("skips paths the bridge excludes", async () => {
    const bridge = createBridge(async () => null);

    const client = createClient();

    await expect(client.post("/auth/login")).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });

    expect(seenAuthorization).toEqual([null]);

    expect(bridge.refreshAccessToken).not.toHaveBeenCalled();
  });
});

describe("401 refresh", () => {
  it("runs ONE refresh for concurrent 401s and retries each request", async () => {
    validToken = "ACCESS_B";

    let finishRefresh!: (token: string) => void;

    const bridge = createBridge(
      () =>
        new Promise<string>((resolve) => {
          finishRefresh = resolve;
        }),
    );

    const client = createClient();

    const requests = Promise.all([
      client.get("/a"),
      client.get("/b"),
      client.get("/c"),
    ]);

    await vi.waitFor(() => {
      expect(bridge.refreshAccessToken).toHaveBeenCalledTimes(1);
    });

    finishRefresh("ACCESS_B");

    const responses = await requests;

    expect(responses.map((response) => response.status)).toEqual([
      200, 200, 200,
    ]);

    expect(bridge.refreshAccessToken).toHaveBeenCalledTimes(1);

    expect(
      seenAuthorization.filter((header) => header === "Bearer ACCESS_B"),
    ).toHaveLength(3);
  });

  it("does not refresh when no token was attached", async () => {
    currentToken = null;

    const bridge = createBridge(async () => "ACCESS_B");

    const client = createClient();

    await expect(client.get("/a")).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });

    expect(bridge.refreshAccessToken).not.toHaveBeenCalled();
  });

  it("reports a terminal failure when refresh returns null", async () => {
    validToken = "NEVER";

    const bridge = createBridge(async () => null);

    const client = createClient();

    await expect(client.get("/a")).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });

    expect(bridge.onAuthenticationFailure).toHaveBeenCalledTimes(1);
  });

  it("retries once only, never looping on a second 401", async () => {
    validToken = "NEVER";

    const bridge = createBridge(async () => "ACCESS_B");

    const client = createClient();

    await expect(client.get("/a")).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });

    expect(bridge.refreshAccessToken).toHaveBeenCalledTimes(1);

    expect(seenAuthorization).toEqual([
      "Bearer ACCESS_A",
      "Bearer ACCESS_B",
    ]);
  });

  it("ends the session immediately on SEC_SESSION_REVOKED (no refresh)", async () => {
    unauthorizedBody = {
      code: "SEC_SESSION_REVOKED",
    };

    validToken = "ACCESS_B";

    const bridge = createBridge(async () => "ACCESS_B");

    const client = createClient();

    await expect(client.get("/a")).rejects.toMatchObject({
      response: {
        status: 401,
      },
    });

    expect(bridge.refreshAccessToken).not.toHaveBeenCalled();

    expect(bridge.onAuthenticationFailure).toHaveBeenCalledTimes(1);

    /*
     * The bridge gets the error, so it can
     * tell the user why (e.g. AUTHORIZATION_CHANGED).
     */
    expect(bridge.onAuthenticationFailure).toHaveBeenCalledWith(
      expect.objectContaining({ code: "SEC_SESSION_REVOKED", status: 401 }),
    );

    expect(seenAuthorization).toEqual(["Bearer ACCESS_A"]);
  });

  it("propagates transient refresh errors without failing auth", async () => {
    validToken = "ACCESS_B";

    const bridge = createBridge(async () => {
      throw new Error("NETWORK_ERROR");
    });

    const client = createClient();

    await expect(client.get("/a")).rejects.toThrow("NETWORK_ERROR");

    expect(bridge.onAuthenticationFailure).not.toHaveBeenCalled();
  });
});
