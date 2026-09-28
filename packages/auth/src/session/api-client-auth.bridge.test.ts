import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  AUTH_API_CLIENT_BRIDGE,
} from "./api-client-auth.bridge";

import {
  getAuthSession,
  setAuthSession,
  updateAuthUser,
} from "./auth-session.store";

let replace: ReturnType<typeof vi.fn>;

function apiError(code: string) {
  return {
    kind: "http" as const,
    status: 401,
    code,
    data: { code },
  };
}

beforeEach(() => {
  replace = vi.fn();

  const storage = new Map<string, string>();

  vi.stubGlobal("window", {
    location: {
      replace,
      origin: "http://localhost:8080",
      pathname: "/apps/restaurant/security/users",
      search: "",
      hash: "",
    },
    sessionStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  });

  setAuthSession({
    accessToken: "ACCESS",
    refreshToken: "REFRESH",
    expiresAt: "2030-01-01T00:00:00Z",
    sessionId: "SESSION",
    user: {
      id: "user-1",
      email: "cashier2@onsetway.local",
      fullName: "Cashier Two",
      defaultBranchId: null,
      mustChangePassword: true,
      mfaEnabled: false,
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AUTHORIZATION_CHANGED (App Access Contract v1.2 §1)", () => {
  it("is terminal: no refresh, sign in again", () => {
    expect(AUTH_API_CLIENT_BRIDGE.isTerminalAuthError?.(apiError("AUTHORIZATION_CHANGED"))).toBe(
      true,
    );
    expect(AUTH_API_CLIENT_BRIDGE.isTerminalAuthError?.(apiError("SEC_SESSION_REVOKED"))).toBe(
      true,
    );
    expect(AUTH_API_CLIENT_BRIDGE.isTerminalAuthError?.(apiError("TOKEN_EXPIRED"))).toBe(false);
  });

  it("clears the session and opens /login with the reason and the current page", () => {
    AUTH_API_CLIENT_BRIDGE.onAuthenticationFailure(apiError("AUTHORIZATION_CHANGED"));

    expect(getAuthSession()).toBeNull();
    expect(replace).toHaveBeenCalledWith(
      "/login?returnTo=%2Fapps%2Frestaurant%2Fsecurity%2Fusers&reason=authorization-changed",
    );
  });

  it("adds no reason for a revoked session", () => {
    AUTH_API_CLIENT_BRIDGE.onAuthenticationFailure(apiError("SEC_SESSION_REVOKED"));

    expect(replace).toHaveBeenCalledWith("/login?returnTo=%2Fapps%2Frestaurant%2Fsecurity%2Fusers");
  });
});

describe("updateAuthUser", () => {
  it("patches the signed-in user (e.g. after changing the password)", () => {
    updateAuthUser({ mustChangePassword: false });

    expect(getAuthSession()?.user).toMatchObject({
      id: "user-1",
      mustChangePassword: false,
    });
    expect(getAuthSession()?.accessToken).toBe("ACCESS");
  });
});

describe("login reason survives a second redirect", () => {
  it("is stored for the login page, so a later redirect without it still shows it", async () => {
    const { readLoginReason } = await import("./login-reason");

    AUTH_API_CLIENT_BRIDGE.onAuthenticationFailure(apiError("AUTHORIZATION_CHANGED"));

    expect(readLoginReason()).toBe("authorization-changed");
  });
});
