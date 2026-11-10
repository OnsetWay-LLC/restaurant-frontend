/*
 * ==========================================
 * SSE OVER FETCH — driver locations (D2 §4)
 * ==========================================
 *
 * EventSource can't send Authorization, and no
 * stream library is installed, so the stream
 * is read with fetch + ReadableStream. While
 * it's down we poll `latest` and retry with
 * backoff.
 */
export interface SseEvent {
  event: string;
  data: string;
}

export function parseSseChunk(buffer: string): { events: SseEvent[]; rest: string } {
  const blocks = buffer.replace(/\r\n/g, "\n").split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: SseEvent[] = [];

  for (const block of blocks) {
    let event = "message";
    const data: string[] = [];

    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;

      const colon = line.indexOf(":");
      const field = colon === -1 ? line : line.slice(0, colon);
      const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");

      if (field === "event") event = value;
      if (field === "data") data.push(value);
    }

    if (data.length) events.push({ event, data: data.join("\n") });
  }

  return { events, rest };
}

export interface LiveOptions {
  url: string;
  token: () => string | null;
  onLocations: (payload: unknown, snapshot: boolean) => void;
  poll: () => Promise<unknown>;
  pollMs: number;
  onLive?: (live: boolean) => void;
}

export function openLiveStream({ url, token, onLocations, poll, pollMs, onLive }: LiveOptions): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let pollTimer: number | null = null;
  let retryTimer: number | null = null;
  let attempt = 0;

  const startPolling = () => {
    if (pollTimer !== null || stopped) return;

    const tick = () =>
      poll()
        .then((rows) => !stopped && onLocations(rows, true))
        .catch(() => undefined);

    void tick();
    pollTimer = window.setInterval(tick, pollMs);
  };

  const stopPolling = () => {
    if (pollTimer !== null) window.clearInterval(pollTimer);
    pollTimer = null;
  };

  const connect = async () => {
    if (stopped) return;

    controller = new AbortController();
    const bearer = token();

    try {
      const response = await fetch(url, { headers: { Accept: "text/event-stream", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) }, signal: controller.signal });

      if (!response.ok || !response.body) throw new Error(`stream ${response.status}`);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      attempt = 0;
      stopPolling();
      onLive?.(true);

      for (;;) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parsed = parseSseChunk(buffer);

        buffer = parsed.rest;

        for (const event of parsed.events) {
          if (event.event !== "location" && event.event !== "message") continue;

          try {
            const payload = JSON.parse(event.data) as unknown;
            const snapshot = Boolean(payload && typeof payload === "object" && (payload as { snapshot?: unknown }).snapshot === true);

            onLocations(payload, snapshot);
          } catch {
            // broken event: wait for the next one
          }
        }
      }
    } catch {
      // reconnect below
    }

    if (stopped) return;

    onLive?.(false);
    startPolling();
    attempt += 1;
    retryTimer = window.setTimeout(() => void connect(), Math.min(60_000, 2000 * 2 ** Math.min(attempt, 5)));
  };

  void connect();

  return () => {
    stopped = true;
    controller?.abort();
    stopPolling();

    if (retryTimer !== null) window.clearTimeout(retryTimer);
  };
}

/*
 * A `location` event is one row, an array, or
 * {snapshot, items|locations: [...]}.
 */
export function locationRowsOf(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];

  const box = payload as Record<string, unknown>;

  for (const key of ["items", "locations", "drivers", "data"]) {
    if (Array.isArray(box[key])) return box[key] as unknown[];
  }

  return box.driver_id ? [box] : [];
}
