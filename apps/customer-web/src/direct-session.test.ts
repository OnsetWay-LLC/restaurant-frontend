import {
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  createDirectSession,
  isSessionError,
  readTokens,
  SESSION_KEY,
  type KeyValueStore,
} from "./direct-session";

const NOW = Date.parse("2026-11-10T10:00:00Z");
const later = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

function memory(initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } {
  const data = { ...initial };

  return {
    data,
    get: (key) => data[key] ?? null,
    set: (key, value) => {
      if (value === null) delete data[key];
      else data[key] = value;
    },
  };
}

const httpError = (status: number, code: string | null) => ({ isAxiosError: true, response: { status, data: code ? { code } : {} } });

function setup(store = memory(), replies: Record<string, (body: unknown, headers?: Record<string, string>) => unknown> = {}) {
  const post = vi.fn(async (path: string, body: unknown, headers?: Record<string, string>) => {
    const reply = replies[path];

    if (!reply) throw new Error(`unexpected ${path}`);

    return reply(body, headers);
  });
  const session = createDirectSession({ transport: { post: post as never }, storage: store, deviceId: () => "device-0001", now: () => NOW });

  return { session, post, store };
}

const guestReply = (token = "drc_guest_1") => ({ access_token: token, refresh_token: null, access_expires_at: later(720), kind: "guest" });

describe("direct session (C1 §2)", () => {
  it("reads token replies: guest has no refresh, customer keeps who they are", () => {
    expect(readTokens(guestReply())).toMatchObject({ kind: "guest", refresh: null, customer: null });
    expect(readTokens({ access_token: "a", refresh_token: "r", access_expires_at: later(30), kind: "customer", customer: { id: "c1", name: "Sara", phone: "+962790000000" } })).toMatchObject({
      kind: "customer",
      refresh: "r",
      customer: { id: "c1", name: "Sara" },
    });
    // a refresh reply without the customer keeps the previous one
    const before = readTokens({ access_token: "a", refresh_token: "r", access_expires_at: later(30), kind: "customer", customer: { id: "c1", name: "Sara" } });

    expect(readTokens({ access_token: "b", refresh_token: "r2", access_expires_at: later(30) }, before).customer?.name).toBe("Sara");
    expect(() => readTokens({})).toThrow();
  });

  it("knows which errors are worth a renewal", () => {
    expect(isSessionError(httpError(401, "DRC_SESSION_EXPIRED"))).toBe(true);
    expect(isSessionError(httpError(401, "DRC_UNAUTHENTICATED"))).toBe(true);
    expect(isSessionError(httpError(403, "DRC_LOGIN_REQUIRED"))).toBe(false);
    expect(isSessionError(httpError(422, "DRC_OTP_INVALID"))).toBe(false);
  });

  it("opens one guest session for parallel calls and keeps it", async () => {
    const { session, post, store } = setup(memory(), { "/public/direct/auth/guest": () => guestReply() });
    const [a, b] = await Promise.all([session.accessToken(), session.accessToken()]);

    expect(a).toBe("drc_guest_1");
    expect(b).toBe("drc_guest_1");
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][1]).toEqual({ channel: "web", device_id: "device-0001" });
    expect(JSON.parse(store.data[SESSION_KEY]).kind).toBe("guest");
  });

  it("refreshes a customer once and rotates the refresh token", async () => {
    const store = memory({ [SESSION_KEY]: JSON.stringify({ kind: "customer", access: "old", accessUntil: later(-1), refresh: "r1", customer: { id: "c1", name: "Sara" } }) });
    const { session, post } = setup(store, {
      "/public/direct/auth/refresh": (body) => {
        expect(body).toEqual({ refresh_token: "r1" });

        return { access_token: "new", refresh_token: "r2", access_expires_at: later(30), kind: "customer" };
      },
    });

    const [a, b] = await Promise.all([session.accessToken(), session.accessToken()]);

    expect([a, b]).toEqual(["new", "new"]);
    expect(post).toHaveBeenCalledTimes(1);
    expect(session.current()).toMatchObject({ refresh: "r2", customer: { name: "Sara" } });
  });

  it("on 401 DRC_SESSION_EXPIRED refreshes and runs the call once more", async () => {
    const store = memory({ [SESSION_KEY]: JSON.stringify({ kind: "customer", access: "a1", accessUntil: later(20), refresh: "r1", customer: { id: "c1" } }) });
    const { session } = setup(store, { "/public/direct/auth/refresh": () => ({ access_token: "a2", refresh_token: "r2", access_expires_at: later(30), kind: "customer" }) });
    const call = vi.fn(async (headers: Record<string, string>) => {
      if (headers.Authorization === "Bearer a1") throw httpError(401, "DRC_SESSION_EXPIRED");

      return "ok";
    });

    await expect(session.run(call)).resolves.toBe("ok");
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls[1][0]).toEqual({ Authorization: "Bearer a2" });
  });

  it("a spent refresh token falls back to a new guest session", async () => {
    const store = memory({ [SESSION_KEY]: JSON.stringify({ kind: "customer", access: "a1", accessUntil: later(-5), refresh: "dead", customer: { id: "c1" } }) });
    const { session } = setup(store, {
      "/public/direct/auth/refresh": () => {
        throw httpError(401, "DRC_SESSION_EXPIRED");
      },
      "/public/direct/auth/guest": () => guestReply("drc_guest_2"),
    });
    const changed = vi.fn();

    session.subscribe(changed);

    await expect(session.accessToken()).resolves.toBe("drc_guest_2");
    expect(session.isCustomer()).toBe(false);
    expect(changed).toHaveBeenCalled();
  });

  it("a guest whose session ended gets a new one, other errors pass through", async () => {
    const store = memory({ [SESSION_KEY]: JSON.stringify({ kind: "guest", access: "g1", accessUntil: later(60), refresh: null }) });
    const { session } = setup(store, { "/public/direct/auth/guest": () => guestReply("g2") });
    let calls = 0;

    await expect(
      session.run(async (headers) => {
        calls += 1;

        if (headers.Authorization === "Bearer g1") throw httpError(401, "DRC_UNAUTHENTICATED");

        return headers.Authorization;
      }),
    ).resolves.toBe("Bearer g2");
    expect(calls).toBe(2);

    await expect(session.run(async () => Promise.reject(httpError(409, "DRC_CART_EMPTY")))).rejects.toMatchObject({ response: { status: 409 } });
  });

  it("verify carries the guest cart over and saves the customer; logout forgets it", async () => {
    const store = memory({ [SESSION_KEY]: JSON.stringify({ kind: "guest", access: "g1", accessUntil: later(60), refresh: null }) });
    const { session, post } = setup(store, {
      "/public/direct/auth/otp/verify": () => ({ access_token: "c1", refresh_token: "r1", access_expires_at: later(30), kind: "customer", customer: { id: "x", name: "Omar" } }),
      "/public/direct/auth/logout": () => ({ revoked: true }),
    });

    await session.verifyOtp({ phone: "0790000000", code: "123456", name: "Omar", consentGiven: true });
    expect(post.mock.calls[0][1]).toMatchObject({ phone: "0790000000", code: "123456", name: "Omar", consent_given: true, merge_guest_token: "g1", channel: "web" });
    expect(session.current()).toMatchObject({ kind: "customer", customer: { name: "Omar" } });

    await session.logout();
    expect(post.mock.calls[1][2]).toEqual({ Authorization: "Bearer c1" });
    expect(session.current()).toBeNull();
    expect(store.data[SESSION_KEY]).toBeUndefined();
  });
});
