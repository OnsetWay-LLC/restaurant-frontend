/*
 * ==========================================
 * SSE OVER FETCH (contract §9)
 * ==========================================
 *
 * EventSource can't send Authorization, so we
 * read the stream with fetch + ReadableStream.
 * Every event is a full snapshot. No pings:
 * a quiet stream is normal. When the stream
 * fails we poll instead and try the stream
 * again later (backoff).
 */
export interface SseEvent {
  event: string;
  data: string;
}

/*
 * Splits a text buffer into finished events;
 * returns the unfinished tail.
 */
export function parseSseChunk(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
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

    if (data.length) {
      events.push({ event, data: data.join("\n") });
    }
  }

  return { events, rest };
}

export interface StreamOptions<T> {
  url: string;
  eventName: string;
  token: () => string | null;
  onSnapshot: (snapshot: T) => void;

  /*
   * Fallback while the stream is down.
   */
  poll: () => Promise<T>;
  pollMs?: number;
  onLive?: (live: boolean) => void;
}

/*
 * Starts the stream; returns stop().
 */
export function openSnapshotStream<T>({ url, eventName, token, onSnapshot, poll, pollMs = 5000, onLive }: StreamOptions<T>): () => void {
  let stopped = false;
  let controller: AbortController | null = null;
  let pollTimer: number | null = null;
  let retryTimer: number | null = null;
  let attempt = 0;

  const startPolling = () => {
    if (pollTimer !== null || stopped) return;

    const tick = () =>
      poll()
        .then((snapshot) => !stopped && onSnapshot(snapshot))
        .catch(() => undefined);

    void tick();
    pollTimer = window.setInterval(tick, pollMs);
  };

  const stopPolling = () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
  };

  const connect = async () => {
    if (stopped) return;

    controller = new AbortController();
    const bearer = token();

    try {
      const response = await fetch(url, {
        headers: { Accept: "text/event-stream", ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error(`stream ${response.status}`);
      }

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
          if (event.event !== eventName && event.event !== "message") continue;

          try {
            onSnapshot(JSON.parse(event.data) as T);
          } catch {
            // a broken event: wait for the next snapshot
          }
        }
      }
    } catch {
      // falls through to reconnect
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

    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
    }
  };
}
