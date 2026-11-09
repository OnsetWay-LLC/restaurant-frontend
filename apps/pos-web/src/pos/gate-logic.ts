/*
 * ==========================================
 * SIGN-IN ON THIS DEVICE — pure rules
 * ==========================================
 *
 * Contract part 1 §1.1–§1.2: a registered
 * terminal signs cashiers in with a PIN only
 * (POST /pos/auth/pin-login is public with
 * X-Device-Token). The platform account is
 * needed only to set the device up, or for a
 * manager working with their own account.
 *
 * Which screen shows, from:
 * - the device token stored on this device
 * - who is at the counter (and when their
 *   PIN session ends: 12 h)
 * - whether an account session is open in
 *   this browser tab
 * - what the person asked for (?pos=setup /
 *   account / code — kept in the address so
 *   it survives the sign-in page)
 */
export type GateIntent = "none" | "setup" | "account" | "code";

export type GateScreen =
  /* the POS itself */
  | { screen: "app"; mode: "pin" | "account" }
  /* registered device: the PIN pad */
  | { screen: "pin" }
  /* not registered: "set up this device" */
  | { screen: "welcome" }
  /* account signed in: branch + device name */
  | { screen: "setup" }
  /* paste a device code from the admin app */
  | { screen: "code" }
  /* a manager with their own account */
  | { screen: "account" }
  /* the account must sign in first */
  | { screen: "sign-in"; intent: "setup" | "account" };

export interface GateInput {
  deviceToken: string | null;
  operator: { mode: "pin" | "account"; sessionEndsAt: string | null } | null;
  hasAccountSession: boolean;
  intent: GateIntent;
  now: number;
}

/*
 * A cashier's PIN session lasts 12 hours
 * (§1.1); then the PIN pad again.
 */
export const PIN_SESSION_MS = 12 * 60 * 60 * 1000;

export function pinSessionEnd(signedInAt: number): string {
  return new Date(signedInAt + PIN_SESSION_MS).toISOString();
}

export function isOperatorExpired(operator: GateInput["operator"], now: number): boolean {
  if (!operator || operator.mode !== "pin" || !operator.sessionEndsAt) {
    return false;
  }

  const end = new Date(operator.sessionEndsAt).getTime();

  return Number.isNaN(end) || now >= end;
}

export function resolveGate(input: GateInput): GateScreen {
  const { deviceToken, operator, hasAccountSession, intent, now } = input;

  /*
   * Someone is at the counter, and the tokens
   * behind them are still here.
   */
  if (operator && hasAccountSession && !isOperatorExpired(operator, now)) {
    return { screen: "app", mode: operator.mode };
  }

  if (intent === "setup") {
    return hasAccountSession ? { screen: "setup" } : { screen: "sign-in", intent: "setup" };
  }

  if (intent === "account") {
    return hasAccountSession ? { screen: "account" } : { screen: "sign-in", intent: "account" };
  }

  if (intent === "code") {
    return { screen: "code" };
  }

  return deviceToken ? { screen: "pin" } : { screen: "welcome" };
}

/*
 * ------------------------------------------
 * The intent in the address (?pos=…)
 * ------------------------------------------
 */
export const INTENT_PARAM = "pos";

export function parseIntent(search: string): GateIntent {
  const value = new URLSearchParams(search).get(INTENT_PARAM);

  return value === "setup" || value === "account" || value === "code" ? value : "none";
}

/*
 * The same address with the intent set (or
 * removed for "none"); other parameters stay.
 */
export function withIntent(pathname: string, search: string, intent: GateIntent): string {
  const params = new URLSearchParams(search);

  if (intent === "none") {
    params.delete(INTENT_PARAM);
  } else {
    params.set(INTENT_PARAM, intent);
  }

  const query = params.toString();

  return query ? `${pathname}?${query}` : pathname;
}

/*
 * ------------------------------------------
 * PIN answers (§1.2)
 * ------------------------------------------
 */
export type PinFailure =
  | { kind: "wrong-pin" }
  | { kind: "locked"; until: number }
  | { kind: "role" }
  | { kind: "revoked" }
  | { kind: "other" };

/*
 * ACCOUNT_LOCKED carries retry_after_seconds
 * (or locked_until); 5 minutes when neither
 * comes.
 */
export function pinFailure(code: string | null | undefined, data: unknown, now: number): PinFailure {
  switch (code) {
    case "INVALID_PIN":
      return { kind: "wrong-pin" };
    case "PIN_NOT_ALLOWED_FOR_ROLE":
      return { kind: "role" };
    case "INVALID_DEVICE_TOKEN":
      return { kind: "revoked" };
    case "ACCOUNT_LOCKED":
      return { kind: "locked", until: lockedUntil(data, now) };
    default:
      return { kind: "other" };
  }
}

const DEFAULT_LOCK_MS = 5 * 60 * 1000;

export function lockedUntil(data: unknown, now: number): number {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const seconds = Number(box.retry_after_seconds);

  if (Number.isFinite(seconds) && seconds > 0) {
    return now + seconds * 1000;
  }

  const until = typeof box.locked_until === "string" ? new Date(box.locked_until).getTime() : Number.NaN;

  return Number.isFinite(until) && until > now ? until : now + DEFAULT_LOCK_MS;
}

/*
 * Whole seconds left on a lock-out (never
 * below zero).
 */
export const secondsUntil = (until: number, now: number) => Math.max(0, Math.ceil((until - now) / 1000));

/*
 * 75 → "1:15".
 */
export function countdownText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;

  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
