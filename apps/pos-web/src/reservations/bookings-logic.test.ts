import {
  describe,
  expect,
  it,
} from "vitest";

import {
  groupOf,
  minutesUntil,
  readBookings,
  sortBookings,
} from "./bookings-logic";

const NOW = Date.parse("2026-11-25T12:00:00Z");
const row = (patch: Record<string, unknown>) => ({ id: "r", code: "1", status: "booked", party_size: 2, starts_at: "2026-11-25T12:30:00Z", ends_at: "2026-11-25T14:00:00Z", guest_name: "Noor", guest_phone: "+962799999999", table_code: "طاولة 1", ...patch });

describe("table bookings at the POS", () => {
  it("reads the server's rows (guest_name / guest_phone / table_code)", () => {
    expect(readBookings([row({}), { id: "bad" }])).toEqual([{ id: "r", code: "1", status: "booked", partySize: 2, startsAt: "2026-11-25T12:30:00Z", endsAt: "2026-11-25T14:00:00Z", name: "Noor", phone: "+962799999999", notes: null, table: "طاولة 1" }]);
  });

  it("due within the hour first, then seated, later today, then over / cancelled", () => {
    const [soon, later, seated, cancelled, over] = readBookings([
      row({ id: "soon" }),
      row({ id: "later", starts_at: "2026-11-25T18:00:00Z", ends_at: "2026-11-25T19:30:00Z" }),
      row({ id: "seated", starts_at: "2026-11-25T11:30:00Z", ends_at: "2026-11-25T13:00:00Z" }),
      row({ id: "cancelled", status: "cancelled" }),
      row({ id: "over", starts_at: "2026-11-25T09:00:00Z", ends_at: "2026-11-25T10:30:00Z" }),
    ]);

    expect([soon, later, seated, cancelled, over].map((entry) => groupOf(entry, NOW))).toEqual(["soon", "later", "now", "past", "past"]);
    expect(sortBookings([over, later, cancelled, seated, soon], NOW).map((entry) => entry.id)).toEqual(["soon", "seated", "later", "over", "cancelled"]);
    expect(minutesUntil(soon.startsAt, NOW)).toBe(30);
  });
});
