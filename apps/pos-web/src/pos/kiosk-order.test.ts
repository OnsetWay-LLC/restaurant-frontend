import {
  describe,
  expect,
  it,
} from "vitest";

import {
  kioskDueFirst,
  kioskInfo,
} from "./kiosk-order";

describe("kiosk orders on the cashier screen", () => {
  it("spots a pay-at-counter kiosk order that is not paid yet", () => {
    expect(kioskInfo({ status: "confirmed", source_channel: "kiosk", notes: "KIOSK K-01 | سامي | PAY AT COUNTER", paid_at: null })).toEqual({ kiosk: true, counterDue: true, guestName: "سامي" });
  });

  it("reads the note when source_channel is missing", () => {
    expect(kioskInfo({ status: "in_kitchen", notes: "PAY AT COUNTER | KIOSK K-02" })).toEqual({ kiosk: true, counterDue: true, guestName: null });
  });

  it("a paid or cancelled counter order is no longer due", () => {
    expect(kioskInfo({ status: "paid", source_channel: "kiosk", notes: "KIOSK K-01 | PAY AT COUNTER" }).counterDue).toBe(false);
    expect(kioskInfo({ status: "confirmed", source_channel: "kiosk", notes: "KIOSK K-01 | PAY AT COUNTER", paid_at: "2026-11-19T12:00:00Z" }).counterDue).toBe(false);
    expect(kioskInfo({ status: "cancelled", notes: "KIOSK K-01 | PAY AT COUNTER" }).counterDue).toBe(false);
  });

  it("a card kiosk order is kiosk but not due at the counter", () => {
    expect(kioskInfo({ status: "confirmed", source_channel: "kiosk", notes: "KIOSK K-01 | Lina" })).toEqual({ kiosk: true, counterDue: false, guestName: "Lina" });
  });

  it("ignores other orders", () => {
    expect(kioskInfo({ status: "confirmed", source_channel: "web", notes: "no onions" }).kiosk).toBe(false);
    expect(kioskInfo({ status: "confirmed", notes: "kiosky sauce" }).kiosk).toBe(false);
    expect(kioskInfo(null).kiosk).toBe(false);
  });

  it("puts the waiting kiosk orders first, oldest first", () => {
    const rows = [
      { id: "a", status: "confirmed" as const, created_at: "2026-11-19T12:05:00Z" },
      { id: "b", status: "confirmed" as const, source_channel: "kiosk", notes: "KIOSK K-1 | PAY AT COUNTER", created_at: "2026-11-19T12:04:00Z" },
      { id: "c", status: "confirmed" as const, created_at: "2026-11-19T12:03:00Z" },
      { id: "d", status: "confirmed" as const, notes: "KIOSK K-1 | PAY AT COUNTER", created_at: "2026-11-19T12:01:00Z" },
    ];

    expect(kioskDueFirst(rows).map((row) => row.id)).toEqual(["d", "b", "a", "c"]);
  });
});
