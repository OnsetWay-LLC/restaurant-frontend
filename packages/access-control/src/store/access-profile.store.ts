import { getMyAccessProfile } from "../api";

import type { AccessProfile } from "../types";

/*
 * ==========================================
 * ACCESS PROFILE STATE
 * ==========================================
 */
export type AccessProfileStatus = "idle" | "loading" | "ready" | "error";

export interface AccessProfileState {
  status: AccessProfileStatus;

  profile: AccessProfile | null;

  error: unknown | null;
}

/*
 * ==========================================
 * INTERNAL STATE
 * ==========================================
 */
let currentState: AccessProfileState = {
  status: "idle",

  profile: null,

  error: null,
};

type Listener = () => void;

const listeners = new Set<Listener>();

/*
 * ==========================================
 * SINGLE-FLIGHT LOAD
 * ==========================================
 *
 * React StrictMode may trigger bootstrap
 * more than once during development.
 *
 * We only want ONE Access Profile request
 * at a time.
 */
let loadPromise: Promise<AccessProfile> | null = null;

/*
 * ==========================================
 * NOTIFY
 * ==========================================
 */
function notify(): void {
  listeners.forEach((listener) => {
    listener();
  });
}

/*
 * ==========================================
 * SET STATE
 * ==========================================
 */
function setState(nextState: AccessProfileState): void {
  currentState = nextState;

  notify();
}

/*
 * ==========================================
 * GET STATE
 * ==========================================
 */
export function getAccessProfileState(): AccessProfileState {
  return currentState;
}

/*
 * ==========================================
 * SUBSCRIBE
 * ==========================================
 */
export function subscribeAccessProfile(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

/*
 * ==========================================
 * CLEAR
 * ==========================================
 *
 * Used later after:
 *
 * logout
 * logout-all
 * authentication failure
 */
export function clearAccessProfile(): void {
  loadPromise = null;

  setState({
    status: "idle",

    profile: null,

    error: null,
  });
}

/*
 * ==========================================
 * LOAD CURRENT USER PROFILE
 * ==========================================
 */
export function loadMyAccessProfile(force = false): Promise<AccessProfile> {
  /*
   * Already loaded.
   */
  if (!force && currentState.status === "ready" && currentState.profile) {
    return Promise.resolve(currentState.profile);
  }

  /*
   * Request already running.
   */
  if (loadPromise) {
    return loadPromise;
  }

  setState({
    status: "loading",

    profile: currentState.profile,

    error: null,
  });

  loadPromise = getMyAccessProfile()
    .then((profile) => {
      setState({
        status: "ready",

        profile,

        error: null,
      });

      return profile;
    })
    .catch((error) => {
      setState({
        status: "error",

        profile: null,

        error,
      });

      throw error;
    })
    .finally(() => {
      loadPromise = null;
    });

  return loadPromise;
}
