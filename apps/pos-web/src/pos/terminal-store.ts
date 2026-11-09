import {
  useSyncExternalStore,
} from "react";

import {
  getAuthSession,
  subscribeAuthSession,
} from "@onsetway/auth";

import {
  pinSessionEnd,
} from "./gate-logic";

import {
  dropCurrentSession,
  endSessionOnServer,
  installPinSession,
} from "./pin-session";

import type {
  PinLoginResult,
  TerminalInfo,
} from "./pos-types";

/*
 * ==========================================
 * THIS DEVICE AND WHO IS AT THE COUNTER
 * ==========================================
 *
 * §1: the terminal's device token is a secret
 * given once; this device keeps it
 * (localStorage, per device) together with the
 * terminal's name.
 *
 * "pin" mode: the cashier signed in with their
 * PIN; the tokens from pin-login ARE this tab's
 * session (pin-session.ts). Lock = that
 * session ends on the server.
 *
 * "account" mode: a manager on their own
 * computer picked a terminal and works with
 * their own signed-in account.
 */
const DEVICE_KEY = "onsetway:pos:device-token";
const TERMINAL_KEY = "onsetway:pos:terminal";
const OPERATOR_KEY = "onsetway:pos:operator";

export interface PosOperator {
  mode: "pin" | "account";
  userId: string;
  fullName: string;
  terminal: TerminalInfo;

  /*
   * PIN mode: 12 h after the sign-in, the PIN
   * pad again (null in account mode).
   */
  sessionEndsAt: string | null;
}

interface PosDeviceState {
  deviceToken: string | null;
  terminal: TerminalInfo | null;
  operator: PosOperator | null;

  /*
   * The server said this device's token is no
   * longer valid (revoked / rotated): the
   * welcome screen says so once.
   */
  revoked: boolean;

  /*
   * The 12 h PIN session ran out: the PIN pad
   * says so until the next sign-in.
   */
  expired: boolean;
}

function read<T>(storage: () => Storage, key: string): T | null {
  try {
    const raw = storage().getItem(key);

    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(storage: () => Storage, key: string, value: unknown) {
  try {
    if (value === null) {
      storage().removeItem(key);
    } else {
      storage().setItem(key, JSON.stringify(value));
    }
  } catch {
    // per-device convenience only
  }
}

const local = () => window.localStorage;
const session = () => window.sessionStorage;

/*
 * An operator saved by an older build (no
 * session end) or without the tokens behind it
 * is not trusted.
 */
function readOperator(): PosOperator | null {
  const saved = read<PosOperator>(session, OPERATOR_KEY);

  if (!saved || !saved.terminal || (saved.mode === "pin" && !saved.sessionEndsAt)) {
    return null;
  }

  return getAuthSession()?.user.id === saved.userId ? saved : null;
}

let state: PosDeviceState = {
  deviceToken: read<string>(local, DEVICE_KEY),
  terminal: read<TerminalInfo>(local, TERMINAL_KEY),
  operator: readOperator(),
  revoked: false,
  expired: false,
};

const listeners = new Set<() => void>();

function emit(next: Partial<PosDeviceState>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export function subscribePosDevice(listener: () => void): () => void {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

export const getPosDevice = () => state;

export function usePosDevice(): PosDeviceState {
  return useSyncExternalStore(subscribePosDevice, getPosDevice, getPosDevice);
}

/*
 * The session behind the person at the counter
 * went away (signed out elsewhere in this tab,
 * refresh failed, revoked): nobody is at the
 * counter any more.
 */
subscribeAuthSession(() => {
  const operator = state.operator;

  if (operator && getAuthSession()?.user.id !== operator.userId) {
    clearOperator();
  }
});

/*
 * ------------------------------------------
 * The device
 * ------------------------------------------
 */
export function saveDevice(token: string, terminal: TerminalInfo | null = null) {
  write(local, DEVICE_KEY, token);
  write(local, TERMINAL_KEY, terminal);
  emit({ deviceToken: token, terminal, revoked: false });
}

/*
 * `revoked`: the server refused the token, so
 * the welcome screen explains why it is back.
 */
export function forgetDevice({ revoked = false }: { revoked?: boolean } = {}) {
  const operator = state.operator;

  write(local, DEVICE_KEY, null);
  write(local, TERMINAL_KEY, null);
  clearOperator();
  emit({ deviceToken: null, terminal: null, revoked });

  if (operator?.mode === "pin") {
    void dropCurrentSession();
  }
}

/*
 * ------------------------------------------
 * Who is at the counter
 * ------------------------------------------
 */
function setOperator(operator: PosOperator) {
  write(local, TERMINAL_KEY, operator.terminal);
  write(session, OPERATOR_KEY, operator);
  emit({ terminal: operator.terminal, operator });
}

function clearOperator() {
  write(session, OPERATOR_KEY, null);

  if (state.operator) {
    emit({ operator: null });
  }
}

/*
 * PIN accepted: the returned tokens become this
 * tab's session. A different account still
 * open in this tab (e.g. a manager who opened
 * the POS from the apps page) is ended first —
 * a shared counter never keeps it.
 */
export function signInWithPin(result: PinLoginResult, now = Date.now()) {
  const previous = getAuthSession();

  if (previous && previous.user.id !== result.user.id) {
    void endSessionOnServer(previous);
  }

  installPinSession(result);
  setOperator({
    mode: "pin",
    userId: result.user.id,
    fullName: result.user.full_name,
    terminal: { ...result.terminal, branch_id: result.terminal.branch_id ?? state.terminal?.branch_id ?? "" },
    sessionEndsAt: pinSessionEnd(now),
  });
  emit({ expired: false });
}

/*
 * A manager's own signed-in account on a
 * terminal they picked.
 */
export function signInWithAccount(input: { userId: string; fullName: string; terminal: TerminalInfo }) {
  setOperator({ mode: "account", ...input, sessionEndsAt: null });
}

/*
 * Lock the screen. PIN mode: the cashier's
 * session ends (here at once, on the server in
 * the background) → the PIN pad. Account mode:
 * back to the start screen; the manager's
 * account stays signed in.
 */
export function lockOperator() {
  const operator = state.operator;

  clearOperator();

  if (operator?.mode === "pin") {
    void dropCurrentSession();
  }
}

/*
 * The PIN session ended by itself (12 h, or the
 * server refused to renew it): back to the PIN
 * pad without another server call.
 */
export function endPinSessionLocally() {
  if (state.operator?.mode === "pin") {
    clearOperator();
  }
}

/*
 * 12 h are over: the session ends like a lock,
 * and the PIN pad explains why.
 */
export function expirePinSession() {
  if (state.operator?.mode !== "pin") return;

  lockOperator();
  emit({ expired: true });
}

export const isPinOperator = () => state.operator?.mode === "pin";
