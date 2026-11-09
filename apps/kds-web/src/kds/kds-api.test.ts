import { describe, expect, it } from "vitest";

import { ackWaiting, acksFrom, allReady, groupByOrder, holdView, isEscalated, newAckIds, normalizeTicket, openAcks, waitingSince, withHeld } from "./kds-api";

const NOW = Date.parse("2026-11-09T18:00:00Z");

describe("kitchen tickets (W2 §6, W6 §4)", () => {
  it("reads held lines, allergies and object modifiers", () => {
    const row = normalizeTicket({
      line_id: "l1",
      order_id: "o1",
      held: true,
      fire_at: "2026-11-09T18:05:00Z",
      allergy_warnings: [{ value: "Peanuts", severity: "severe" }, "Gluten"] as never,
      modifiers: [{ name: "No onion" }, "Extra cheese"] as never,
    });

    expect(row.held).toBe(true);
    expect(row.fire_at).toBe("2026-11-09T18:05:00Z");
    expect(row.allergy_warnings).toEqual([
      { value: "Peanuts", severity: "severe" },
      { value: "Gluten", severity: null },
    ]);
    expect(row.modifiers).toEqual(["No onion", "Extra cheese"]);
  });

  it("held lines don't count as cooking and an order with only held lines is not 'ready'", () => {
    const cooking = normalizeTicket({ line_id: "a", order_id: "o", kitchen_status: "sent", sent_at: "2026-11-09T17:50:00Z" });
    const held = normalizeTicket({ line_id: "b", order_id: "o", kitchen_status: "pending", held: true });
    const heldOnly = normalizeTicket({ line_id: "c", order_id: "p", kitchen_status: "pending", held: true });
    const [first, second] = groupByOrder([heldOnly, cooking, held]);

    expect(first?.orderId).toBe("o");
    expect(waitingSince(first!)).toBe("2026-11-09T17:50:00Z");
    expect(allReady(first!)).toBe(false);
    expect(second?.orderId).toBe("p");
    expect(allReady(second!)).toBe(false);
  });

  it("collects the order's allergies once", () => {
    const a = normalizeTicket({ line_id: "a", order_id: "o", allergy_warnings: [{ value: "Peanuts", severity: "severe" }] as never });
    const b = normalizeTicket({ line_id: "b", order_id: "o", allergy_warnings: [{ value: "peanuts", severity: "severe" }] as never });

    expect(groupByOrder([a, b])[0]?.allergyWarnings).toEqual([{ value: "Peanuts", severity: "severe" }]);
  });

  it("merges held lines of this station without duplicates", () => {
    const live = [normalizeTicket({ line_id: "a", order_id: "o", station_id: "s1" })];
    const held = [normalizeTicket({ line_id: "a", order_id: "o", held: true }), normalizeTicket({ line_id: "b", order_id: "o", station_id: "s1", held: true }), normalizeTicket({ line_id: "c", order_id: "o", station_id: "s2", held: true })];

    expect(withHeld(live, held, "s1").map((row) => row.line_id)).toEqual(["a", "b"]);
    expect(withHeld(live, held, "").map((row) => row.line_id)).toEqual(["a", "b", "c"]);
  });

  it("held countdown", () => {
    expect(holdView({ fire_at: "2026-11-09T18:01:30Z", fire_error: null }, NOW)).toEqual({ kind: "timed", secondsLeft: 90, at: "2026-11-09T18:01:30Z" });
    expect(holdView({ fire_at: "2026-11-09T17:59:00Z", fire_error: null }, NOW)).toEqual({ kind: "due" });
    expect(holdView({ fire_at: null, fire_error: null }, NOW)).toEqual({ kind: "manual" });
    expect(holdView({ fire_at: null, fire_error: "Out of stock" }, NOW)).toEqual({ kind: "error", message: "Out of stock" });
  });
});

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
