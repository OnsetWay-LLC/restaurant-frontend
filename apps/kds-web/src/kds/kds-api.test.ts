import { describe, expect, it } from "vitest";

import { ackWaiting, acksFrom, isEscalated, newAckIds, openAcks } from "./kds-api";

const NOW = Date.parse("2026-11-09T18:00:00Z");

describe("kitchen change acknowledgements (W2 §5)", () => {
  const snapshot = acksFrom({
    items: [
      { id: "1", line_name: "Burger", change_type: "void", status: "pending", seconds_waiting: 30 },
      { id: "2", line_name: "Salad", change_type: "modifiers", status: "escalated", seconds_waiting: 200 },
      { id: "3", line_name: "Soup", change_type: "swap", status: "acknowledged", seconds_waiting: 10 },
      { id: "4", line_name: "Fries", change_type: "void", status: "pending", seconds_waiting: 90 },
    ],
    escalate_after_seconds: 120,
  });

  it("reads the list and the branch's wait", () => {
    expect(snapshot.items).toHaveLength(4);
    expect(snapshot.escalateAfter).toBe(120);
    expect(acksFrom({ items: [] }).escalateAfter).toBe(120);
  });

  it("open notices: escalated first, then the longest waiting", () => {
    expect(openAcks(snapshot.items).map((row) => row.id)).toEqual(["2", "4", "1"]);
  });

  it("waiting time keeps counting between snapshots and turns red past the wait", () => {
    const fries = snapshot.items[3]!;

    expect(ackWaiting(fries, NOW, NOW + 25_000)).toBe(115);
    expect(isEscalated(fries, 115, 120)).toBe(false);
    expect(isEscalated(fries, 120, 120)).toBe(true);
    expect(isEscalated({ status: "escalated" }, 0, 120)).toBe(true);
  });

  it("rings only for notices not seen before (never on the first snapshot)", () => {
    expect(newAckIds(null, snapshot.items)).toEqual([]);
    expect(newAckIds(new Set(["2", "4"]), snapshot.items)).toEqual(["1"]);
  });
});
