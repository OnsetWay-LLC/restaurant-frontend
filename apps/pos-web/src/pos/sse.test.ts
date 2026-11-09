import { describe, expect, it } from "vitest";

import { parseSseChunk } from "./sse";

describe("sse parser", () => {
  it("splits finished events and keeps the tail", () => {
    const { events, rest } = parseSseChunk('event: floor\ndata: {"a":1}\n\n: comment\n\nevent: floor\ndata: {"a"');

    expect(events).toEqual([{ event: "floor", data: '{"a":1}' }]);
    expect(rest).toBe('event: floor\ndata: {"a"');
  });

  it("joins multi-line data", () => {
    expect(parseSseChunk("data: a\r\ndata: b\r\n\r\n").events).toEqual([{ event: "message", data: "a\nb" }]);
  });
});
