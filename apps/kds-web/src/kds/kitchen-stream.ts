import {
  getApiClient,
} from "@onsetway/api-client";

import {
  getAccessToken,
} from "@onsetway/auth";

import {
  ackParams,
  acksFrom,
  listAcks,
  type AckSnapshot,
} from "./kds-api";

import {
  kdsParams,
  listKdsTickets,
  snapshotFrom,
  type KdsQuery,
  type TicketSnapshot,
} from "./kds-tickets";

/*
 * ==========================================
 * LIVE KITCHEN FEED (K1 + POS contract §9)
 * ==========================================
 *
 * The kitchen streams send a full snapshot
 * (same JSON as the matching GET) when
 * anything changes. The browser EventSource
 * can't carry the Bearer token, so this reads
 * the stream with fetch + ReadableStream.
 *
 * Until the stream delivers — and whenever it
 * drops — the screen polls GET tickets every
 * 5 s and tries the stream again with a
 * growing wait. A poll also renews an expired
 * token (the shared client refreshes on 401),
 * so the next stream attempt uses the new one.
 */
export type FeedMode = "connecting" | "live" | "polling";

export interface KitchenFeed {
  stop: () => void;
  refresh: () => void;
}

const POLL_MS = 5000;
const RETRY_FIRST_MS = 2000;
const RETRY_MAX_MS = 60_000;

class StreamHttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`stream ${status}`);
    this.status = status;
  }
}

function streamUrl(path: string, params: Record<string, string>): string {
  const base = String(getApiClient().defaults.baseURL ?? "").replace(/\/+$/, "");
  const search = new URLSearchParams(params).toString();

  return `${base}${path}?${search}`;
}

/*
 * Reads server-sent events from a response body
 * and calls `onEvent` for each complete event.
 */
export async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (name: string, data: string) => void): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let name = "";
  let data: string[] = [];

  const dispatch = () => {
    if (data.length > 0) onEvent(name || "message", data.join("\n"));
    name = "";
    data = [];
  };

  for (;;) {
    const { done, value } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r\n|\r|\n/);

    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (line === "") {
        dispatch();
        continue;
      }

      if (line.startsWith(":")) continue;

      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      const raw = colon === -1 ? "" : line.slice(colon + 1);
      const text = raw.startsWith(" ") ? raw.slice(1) : raw;

      if (field === "event") name = text;
      else if (field === "data") data.push(text);
    }
  }
}


/*
 * One live snapshot feed: the stream when it
 * works, polling while it doesn't (same
 * fallback and back-off for every feed).
 */
function watchFeed<T>(options: {
  path: string;
  params: Record<string, string>;
  events: readonly string[];
  parse: (data: unknown) => T;
  poll: () => Promise<T>;
  onSnapshot: (snapshot: T) => void;
  onMode: (mode: FeedMode) => void;
  onError: (error: unknown | null) => void;
}): KitchenFeed {
  const { path, params, events, parse, poll: load, onSnapshot, onMode, onError } = options;
  let stopped = false;
  let pollTimer: number | null = null;
  let retryTimer: number | null = null;
  let retryMs = RETRY_FIRST_MS;
  let abort: AbortController | null = null;

  const poll = () =>
    load()
      .then((snapshot) => {
        if (stopped) return;

        onSnapshot(snapshot);
        onError(null);
      })
      .catch((error: unknown) => !stopped && onError(error));

  const startPolling = () => {
    if (pollTimer !== null || stopped) return;

    void poll();
    pollTimer = window.setInterval(() => void poll(), POLL_MS);
  };

  const stopPolling = () => {
    if (pollTimer === null) return;

    window.clearInterval(pollTimer);
    pollTimer = null;
  };

  const scheduleRetry = () => {
    if (stopped || retryTimer !== null) return;

    retryTimer = window.setTimeout(() => {
      retryTimer = null;
      void connect();
    }, retryMs);
    retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
  };

  const connect = async () => {
    const token = getAccessToken();

    if (stopped) return;

    if (!token) {
      onMode("polling");
      startPolling();
      scheduleRetry();

      return;
    }

    abort = new AbortController();

    try {
      const response = await fetch(streamUrl(path, params), {
        headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
        signal: abort.signal,
        cache: "no-store",
      });

      if (!response.ok || !response.body) throw new StreamHttpError(response.status);

      await readEvents(response.body, (name, data) => {
        if (stopped || (!events.includes(name) && name !== "message")) return;

        let parsed: unknown;

        try {
          parsed = JSON.parse(data);
        } catch {
          return;
        }

        retryMs = RETRY_FIRST_MS;
        stopPolling();
        onMode("live");
        onSnapshot(parse(parsed));
        onError(null);
      });
    } catch {
      // dropped, refused or aborted: fall back below
    }

    abort = null;

    if (stopped) return;

    onMode("polling");
    startPolling();
    scheduleRetry();
  };

  onMode("connecting");
  startPolling();
  void connect();

  return {
    stop: () => {
      stopped = true;
      stopPolling();
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      abort?.abort();
    },
    refresh: () => void poll(),
  };
}

/*
 * K1: `GET /kds/stream` sends the event `kds`
 * (same JSON as GET /kds/tickets) only when the
 * tickets change.
 */
export function watchKds(options: {
  query: KdsQuery;
  onSnapshot: (snapshot: TicketSnapshot) => void;
  onMode: (mode: FeedMode) => void;
  onError: (error: unknown | null) => void;
}): KitchenFeed {
  const { query, ...rest } = options;

  return watchFeed<TicketSnapshot>({
    path: "/kds/stream",
    params: kdsParams(query),
    events: ["kds"],
    parse: (data) => snapshotFrom(data),
    poll: () => listKdsTickets(query),
    ...rest,
  });
}

/*
 * W2 §5: `GET /pos/stream/kitchen-acks` sends
 * the open notices (same JSON as GET acks)
 * whenever they change.
 */
export function watchAcks(options: {
  branchId: string;
  stationId: string;
  onSnapshot: (snapshot: AckSnapshot) => void;
  onMode: (mode: FeedMode) => void;
  onError: (error: unknown | null) => void;
}): KitchenFeed {
  const { branchId, stationId, ...rest } = options;
  const params = ackParams(branchId, stationId);

  delete params.status;
  delete params.limit;

  return watchFeed<AckSnapshot>({
    path: "/pos/stream/kitchen-acks",
    params,
    events: ["kitchen_acks"],
    parse: acksFrom,
    poll: () => listAcks(branchId, stationId),
    ...rest,
  });
}
