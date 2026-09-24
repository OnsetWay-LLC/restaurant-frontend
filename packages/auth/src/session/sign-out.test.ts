import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

const api = vi.hoisted(() => ({
  logout: vi.fn(),
  logoutAll: vi.fn(),
}));

vi.mock("../api", () => api);

import {
  getAuthSession,
  setAuthSession,
} from "./auth-session.store";

import {
  getPendingMfaChallenge,
  setPendingMfaChallenge,
} from "./pending-mfa";

import {
  signOut,
} from "./sign-out";

let replace: ReturnType<typeof vi.fn>;

beforeEach(() => {
  replace = vi.fn();

  const storage = new Map<string, string>();

  vi.stubGlobal("window", {
    location: {
      replace,
      pathname: "/apps",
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
      email: "owner@example.com",
      fullName: "Owner",
      defaultBranchId: null,
      mustChangePassword: false,
      mfaEnabled: false,
    },
  });

  setPendingMfaChallenge({
    challengeToken: "CHALLENGE",
    destination: "o***@example.com",
    challengeExpiresAt: "2030-01-01T00:00:00Z",
    codeExpiresAt: "2030-01-01T00:00:00Z",
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  api.logout.mockReset();
  api.logoutAll.mockReset();
});

describe("signOut", () => {
  it("signs out this browser only by default", async () => {
    api.logout.mockResolvedValue({ success: true });

    await signOut();

    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.logoutAll).not.toHaveBeenCalled();
    expect(getAuthSession()).toBeNull();
    expect(getPendingMfaChallenge()).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("signs out every device with everywhere: true", async () => {
    api.logoutAll.mockResolvedValue({ success: true });

    await signOut({ everywhere: true });

    expect(api.logoutAll).toHaveBeenCalledTimes(1);
    expect(api.logout).not.toHaveBeenCalled();
    expect(getAuthSession()).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login");
  });

  it("still clears locally and leaves when the request fails", async () => {
    api.logout.mockRejectedValue({ status: null, code: "NETWORK_ERROR" });

    await expect(signOut()).resolves.toBeUndefined();

    expect(getAuthSession()).toBeNull();
    expect(getPendingMfaChallenge()).toBeNull();
    expect(replace).toHaveBeenCalledWith("/login");
  });
});
