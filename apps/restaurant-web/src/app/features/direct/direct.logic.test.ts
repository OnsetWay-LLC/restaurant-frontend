import {
  describe,
  expect,
  it,
} from "vitest";

import {
  canCancelDirect,
  canCancelReservation,
  canPush,
  canRejectDirect,
  daySummary,
  directSettingsProblems,
  pageOfOrders,
  reservationProblems,
} from "./direct-common";

const good = { slot: "30", duration: "90", open: "12:00", close: "23:00", party: "10", advance: "14", notice: "60", capacity: "100" };

describe("table bookings (C1 §9)", () => {
  it("settings: ranges, HH:MM, opens before it closes", () => {
    expect(reservationProblems(good)).toEqual({});
    expect(reservationProblems({ ...good, open: "25:00", close: "11:00" })).toMatchObject({ open: "reservations.errors.time" });
    expect(reservationProblems({ ...good, close: "11:00" })).toEqual({ close: "reservations.errors.closeBeforeOpen" });
    expect(reservationProblems({ ...good, slot: "2", capacity: "0" })).toEqual({ slot: "reservations.errors.slot", capacity: "reservations.errors.capacity" });
  });

  it("counts live bookings and their seats", () => {
    const row = (status: string, party_size: number) => ({ id: status, code: "x", status, party_size, starts_at: "", ends_at: "" });

    expect(daySummary([row("booked", 4), row("cancelled", 6), row("seated", 2)])).toEqual({ bookings: 2, seats: 6 });
    expect(canCancelReservation({ status: "booked" })).toBe(true);
    expect(canCancelReservation({ status: "cancelled" })).toBe(false);
  });
});

describe("online orders (C1 §5, §7)", () => {
  it("push only orders not in the POS and still alive", () => {
    expect(canPush({ pos_order_id: null, status: "received" })).toBe(true);
    expect(canPush({ pos_order_id: "p", status: "received" })).toBe(false);
    expect(canPush({ pos_order_id: null, status: "cancelled" })).toBe(false);
    expect(canCancelDirect({ status: "preparing" })).toBe(false);
    expect(canRejectDirect({ status: "received" })).toBe(true);
  });

  it("reads a page of orders", () => {
    expect(pageOfOrders({ items: [{ id: "a" }], total: 7 }, 1, 50).total).toBe(7);
    expect(pageOfOrders([{ id: "a" }], 1, 50).items).toHaveLength(1);
    expect(pageOfOrders(null, 2, 50)).toEqual({ items: [], total: 50 });
  });

  it("checks settings fields", () => {
    expect(directSettingsProblems({ prep: "30", days: "7", codMax: "" })).toEqual({});
    expect(directSettingsProblems({ prep: "x", days: "61", codMax: "1.2345" })).toEqual({ prep: "online.errors.prep", days: "online.errors.days", codMax: "online.errors.amount" });
  });
});

describe("booking settings: the last time the booking link offers", () => {
  it("a booking ends by closing, on the slot grid", async () => {
    const { lastBookingStart } = await import("./direct-common");

    expect(lastBookingStart("10:00", "23:00", 30, 90)).toBe("21:30");
    expect(lastBookingStart("12:00", "23:00", 45, 90)).toBe("21:00");
    expect(lastBookingStart("22:00", "23:00", 30, 90)).toBeNull();
    expect(lastBookingStart("10:00", "x", 30, 90)).toBeNull();
  });
});
