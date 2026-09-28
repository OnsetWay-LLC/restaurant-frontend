import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import {
  buildLoginUrl,
  buildMfaUrl,
  goToAfterSignIn,
  parseLoginReason,
  sanitizeReturnTo,
} from "./return-to";

describe("sanitizeReturnTo", () => {
  it.each([
    ["/apps", "/apps"],
    ["/apps/", "/apps/"],
    ["/apps/restaurant/menu/items", "/apps/restaurant/menu/items"],
    ["/apps/restaurant/menu?tab=2#top", "/apps/restaurant/menu?tab=2#top"],
    ["  /apps/pos/  ", "/apps/pos/"],
  ])("accepts staff app path %s", (input, expected) => {
    expect(sanitizeReturnTo(input)).toBe(expected);
  });

  it.each([
    ["other origin", "https://evil.com/apps"],
    ["protocol-relative", "//evil.com/apps"],
    ["backslash trick", "/\\evil.com"],
    ["tab trick", "/\t/evil.com/apps"],
    ["javascript scheme", "javascript:alert(1)"],
    ["relative path", "apps/restaurant"],
    ["auth page", "/login"],
    ["look-alike prefix", "/apps-evil"],
    ["dot-segment escape", "/apps/../login"],
    ["empty", ""],
    ["not a string", 42],
    ["null", null],
  ])("rejects %s", (_label, input) => {
    expect(sanitizeReturnTo(input)).toBeNull();
  });
});

describe("login / mfa urls", () => {
  it("omits the default destination", () => {
    expect(buildLoginUrl("/apps")).toBe("/login");
    expect(buildLoginUrl(null)).toBe("/login");
    expect(buildLoginUrl("https://evil.com")).toBe("/login");
  });

  it("encodes a safe returnTo", () => {
    expect(buildLoginUrl("/apps/restaurant/menu?tab=2")).toBe(
      "/login?returnTo=%2Fapps%2Frestaurant%2Fmenu%3Ftab%3D2",
    );

    expect(buildMfaUrl("/apps/kds/")).toBe("/mfa?returnTo=%2Fapps%2Fkds%2F");
  });

  it("adds the reason (AUTHORIZATION_CHANGED) with or without returnTo", () => {
    expect(buildLoginUrl(null, "authorization-changed")).toBe(
      "/login?reason=authorization-changed",
    );

    expect(buildLoginUrl("/apps/restaurant/", "authorization-changed")).toBe(
      "/login?returnTo=%2Fapps%2Frestaurant%2F&reason=authorization-changed",
    );
  });
});

describe("parseLoginReason", () => {
  it("accepts only known reasons", () => {
    expect(parseLoginReason("authorization-changed")).toBe("authorization-changed");
    expect(parseLoginReason("<script>")).toBeNull();
    expect(parseLoginReason(null)).toBeNull();
  });
});

describe("goToAfterSignIn", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubLocation() {
    const assign = vi.fn();

    vi.stubGlobal("window", {
      location: {
        assign,
      },
    });

    return assign;
  }

  it("uses the in-app router for /apps", () => {
    const assign = stubLocation();
    const navigate = vi.fn();

    goToAfterSignIn(null, navigate);
    goToAfterSignIn("https://evil.com", navigate);

    expect(navigate).toHaveBeenNthCalledWith(1, "/apps", { replace: true });
    expect(navigate).toHaveBeenNthCalledWith(2, "/apps", { replace: true });
    expect(assign).not.toHaveBeenCalled();
  });

  it("does a full navigation into another staff app", () => {
    const assign = stubLocation();
    const navigate = vi.fn();

    goToAfterSignIn("/apps/restaurant/menu/items", navigate);

    expect(assign).toHaveBeenCalledWith("/apps/restaurant/menu/items");
    expect(navigate).not.toHaveBeenCalled();
  });
});
