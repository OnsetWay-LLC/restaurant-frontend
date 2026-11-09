import { describe, expect, it } from "vitest";

import { PIN_SESSION_MS, countdownText, isOperatorExpired, lockedUntil, parseIntent, pinFailure, pinSessionEnd, resolveGate, secondsUntil, withIntent, type GateInput } from "./gate-logic";

const NOW = Date.parse("2026-11-09T10:00:00Z");

const base: GateInput = { deviceToken: null, operator: null, hasAccountSession: false, intent: "none", now: NOW };

describe("sign-in on this device", () => {
  it("an unregistered device shows the welcome screen, without asking for an account", () => {
    expect(resolveGate(base)).toEqual({ screen: "welcome" });
  });

  it("a registered device goes straight to the PIN pad — even when an account is open in the tab", () => {
    expect(resolveGate({ ...base, deviceToken: "tok" })).toEqual({ screen: "pin" });
    expect(resolveGate({ ...base, deviceToken: "tok", hasAccountSession: true })).toEqual({ screen: "pin" });
  });

  it("set up: sign the account in first, then the setup form", () => {
    expect(resolveGate({ ...base, intent: "setup" })).toEqual({ screen: "sign-in", intent: "setup" });
    expect(resolveGate({ ...base, intent: "setup", hasAccountSession: true })).toEqual({ screen: "setup" });
  });

  it("use my account: sign in first, then pick a terminal", () => {
    expect(resolveGate({ ...base, deviceToken: "tok", intent: "account" })).toEqual({ screen: "sign-in", intent: "account" });
    expect(resolveGate({ ...base, deviceToken: "tok", intent: "account", hasAccountSession: true })).toEqual({ screen: "account" });
  });

  it("a device code needs no account", () => {
    expect(resolveGate({ ...base, intent: "code" })).toEqual({ screen: "code" });
  });

  it("someone at the counter with a live session → the app", () => {
    const operator = { mode: "pin" as const, sessionEndsAt: pinSessionEnd(NOW) };

    expect(resolveGate({ ...base, deviceToken: "tok", operator, hasAccountSession: true })).toEqual({ screen: "app", mode: "pin" });
    expect(resolveGate({ ...base, operator: { mode: "account", sessionEndsAt: null }, hasAccountSession: true, intent: "account" })).toEqual({ screen: "app", mode: "account" });
  });

  it("no tokens behind the operator → not the app", () => {
    const operator = { mode: "pin" as const, sessionEndsAt: pinSessionEnd(NOW) };

    expect(resolveGate({ ...base, deviceToken: "tok", operator, hasAccountSession: false })).toEqual({ screen: "pin" });
  });

  it("the PIN session ends after 12 hours", () => {
    const operator = { mode: "pin" as const, sessionEndsAt: pinSessionEnd(NOW) };

    expect(isOperatorExpired(operator, NOW + PIN_SESSION_MS - 1)).toBe(false);
    expect(isOperatorExpired(operator, NOW + PIN_SESSION_MS)).toBe(true);
    expect(resolveGate({ ...base, deviceToken: "tok", operator, hasAccountSession: true, now: NOW + PIN_SESSION_MS })).toEqual({ screen: "pin" });
    expect(isOperatorExpired({ mode: "account", sessionEndsAt: null }, NOW + 10 * PIN_SESSION_MS)).toBe(false);
  });

  it("keeps the intent in the address across the sign-in page", () => {
    expect(parseIntent("?pos=setup")).toBe("setup");
    expect(parseIntent("?pos=nope")).toBe("none");
    expect(withIntent("/apps/pos/", "?x=1", "setup")).toBe("/apps/pos/?x=1&pos=setup");
    expect(withIntent("/apps/pos/", "?pos=setup", "none")).toBe("/apps/pos/");
  });

  it("maps PIN answers", () => {
    expect(pinFailure("INVALID_PIN", null, NOW)).toEqual({ kind: "wrong-pin" });
    expect(pinFailure("PIN_NOT_ALLOWED_FOR_ROLE", null, NOW)).toEqual({ kind: "role" });
    expect(pinFailure("INVALID_DEVICE_TOKEN", null, NOW)).toEqual({ kind: "revoked" });
    expect(pinFailure("ACCOUNT_LOCKED", { retry_after_seconds: 90 }, NOW)).toEqual({ kind: "locked", until: NOW + 90_000 });
    expect(pinFailure("SOMETHING", null, NOW)).toEqual({ kind: "other" });
  });

  it("lock-out countdown", () => {
    expect(lockedUntil({ locked_until: "2026-11-09T10:02:00Z" }, NOW)).toBe(NOW + 120_000);
    expect(lockedUntil({}, NOW)).toBe(NOW + 300_000);
    expect(secondsUntil(NOW + 1500, NOW)).toBe(2);
    expect(secondsUntil(NOW - 1, NOW)).toBe(0);
    expect(countdownText(75)).toBe("1:15");
    expect(countdownText(5)).toBe("0:05");
  });
});
