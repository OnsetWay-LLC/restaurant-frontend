import {
  describe,
  expect,
  it,
} from "vitest";

import {
  RETRY_MAX_MS,
  nextRetry,
  parseServiceEvent,
  readEvents,
} from "./service-events";

function streamOf(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();

  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

describe("service calls stream (C1 §8)", () => {
  it("reads a snapshot of calls", () => {
    const snapshot = parseServiceEvent(JSON.stringify({ branch_id: "b", ring_interval_seconds: 15, calls: [{ id: "c1", status: "pending", ring_count: 2 }] }));

    expect(snapshot?.ringIntervalSeconds).toBe(15);
    expect(snapshot?.calls[0]).toMatchObject({ id: "c1", ring_count: 2, lines: [] });
    expect(parseServiceEvent("not json")).toBeNull();
    expect(parseServiceEvent(JSON.stringify({ hello: 1 }))).toBeNull();
  });

  it("splits events across chunks", async () => {
    const seen: [string, string][] = [];

    await readEvents(streamOf([": ping\n\nevent: service_calls\nda", "ta: {\"calls\":[]}\n\n", "data: x\n\n"]), (name, data) => seen.push([name, data]));

    expect(seen).toEqual([["service_calls", "{\"calls\":[]}"], ["message", "x"]]);
  });

  it("waits longer after each drop, up to a minute", () => {
    expect(nextRetry(2000)).toBe(4000);
    expect(nextRetry(50_000)).toBe(RETRY_MAX_MS);
  });
});
