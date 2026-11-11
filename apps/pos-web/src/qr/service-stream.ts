import {
  getAccessToken,
} from "@onsetway/auth";

import {
  APP_API_CONFIG,
} from "../config/api.config";

import {
  RETRY_FIRST_MS,
  nextRetry,
  parseServiceEvent,
  readEvents,
  type ServiceSnapshot,
} from "./service-events";

/*
 * ==========================================
 * SERVICE CALLS, LIVE (C1 §8)
 * ==========================================
 *
 * GET /pos/service-calls/stream?branch_id=
 * sends `{ branch_id, ring_interval_seconds,
 * calls[] }` at once and again on every change
 * (each ring raises `ring_count`). The browser
 * EventSource can't carry the Bearer token, so
 * the stream is read with fetch. When it can't
 * be opened or drops, the screen keeps polling
 * (its fallback) and the stream is tried again
 * with a growing wait.
 */

/*
 * Opens the stream for a branch. `onLive(true)`
 * once a snapshot arrives; `onLive(false)` when
 * it can't open or drops (poll meanwhile).
 * Returns the stop function.
 */
export function watchServiceCalls(options: {
  branchId: string;
  onSnapshot: (snapshot: ServiceSnapshot) => void;
  onLive: (live: boolean) => void;
}): () => void {
  const { branchId, onSnapshot, onLive } = options;
  let stopped = false;
  let retryMs = RETRY_FIRST_MS;
  let retryTimer: number | null = null;
  let abort: AbortController | null = null;

  const scheduleRetry = () => {
    if (stopped || retryTimer !== null) return;

    retryTimer = window.setTimeout(() => {
      retryTimer = null;
      void connect();
    }, retryMs);
    retryMs = nextRetry(retryMs);
  };

  const connect = async () => {
    const token = getAccessToken();

    if (stopped) return;

    if (!token) {
      onLive(false);
      scheduleRetry();

      return;
    }

    abort = new AbortController();

    try {
      const base = String(APP_API_CONFIG.baseURL ?? "").replace(/\/+$/, "");
      const response = await fetch(`${base}/pos/service-calls/stream?${new URLSearchParams({ branch_id: branchId }).toString()}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        signal: abort.signal,
        cache: "no-store",
      });

      if (!response.ok || !response.body) throw new Error(`stream ${response.status}`);

      await readEvents(response.body, (_name, data) => {
        if (stopped) return;

        const snapshot = parseServiceEvent(data);

        if (!snapshot) return;

        retryMs = RETRY_FIRST_MS;
        onLive(true);
        onSnapshot(snapshot);
      });
    } catch {
      // refused, dropped or aborted: polling covers it
    }

    abort = null;

    if (stopped) return;

    onLive(false);
    scheduleRetry();
  };

  void connect();

  return () => {
    stopped = true;
    if (retryTimer !== null) window.clearTimeout(retryTimer);
    abort?.abort();
  };
}
