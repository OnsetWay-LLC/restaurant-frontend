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
 * GENERATION (stale-response guard)
 * ==========================================
 *
 * Bumped by clearAccessProfile(). A response
 * that arrives for an older generation (e.g.
 * user A signed out while A's request was
 * still running, then user B signed in) is
 * dropped, so it can never overwrite the
 * current state with another user's access.
 */
let generation = 0;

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
  generation += 1;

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

  /*
   * Never keep showing a previous profile
   * while a new one is loading.
   */
  setState({
    status: "loading",

    profile: null,

    error: null,
  });

  const requestGeneration = generation;

  const isStale = () => requestGeneration !== generation;

  const request: Promise<AccessProfile> = getMyAccessProfile()
    .then((profile) => {
      if (isStale()) {
        return profile;
      }

      setState({
        status: "ready",

        profile,

        error: null,
      });

      return profile;
    })
    .catch((error) => {
      if (isStale()) {
        throw error;
      }

      setState({
        status: "error",

        profile: null,

        error,
      });

      throw error;
    })
    .finally(() => {
      if (loadPromise === request) {
        loadPromise = null;
      }
    });

  loadPromise = request;

  return request;
}
