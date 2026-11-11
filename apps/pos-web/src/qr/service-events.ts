import type {
  WaiterRequest,
} from "./qr-api";

/*
 * ==========================================
 * SERVICE CALLS STREAM — PURE PARTS (C1 §8)
 * ==========================================
 *
 * Reading the event stream and its snapshots
 * (no network here, so it can be tested).
 */
export const RETRY_FIRST_MS = 2000;
export const RETRY_MAX_MS = 60_000;

export interface ServiceSnapshot {
  ringIntervalSeconds: number | null;
  calls: WaiterRequest[];
}

/*
 * One event's data → the calls, or null when
 * it isn't a service-calls snapshot.
 */
export function parseServiceEvent(data: string): ServiceSnapshot | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(data);
  } catch {
    return null;
  }

  const box = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  const calls = box ? box.calls : parsed;

  if (!Array.isArray(calls)) return null;

  const interval = Number(box?.ring_interval_seconds);

  return {
    ringIntervalSeconds: Number.isFinite(interval) && interval > 0 ? interval : null,
    calls: (calls as WaiterRequest[]).map((call) => ({ ...call, lines: Array.isArray(call.lines) ? call.lines : [] })),
  };
}

/*
 * Reads server-sent events from a response
 * body; `onEvent` gets each complete event.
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

export const nextRetry = (ms: number) => Math.min(ms * 2, RETRY_MAX_MS);
