/*
 * ==========================================
 * TABLE BOOKINGS AT THE POS — RULES
 * ==========================================
 *
 * The host at the door sees the day's bookings
 * (C1 DRC §9 GET /direct/reservations): who is
 * due soon first, then later today, then the
 * ones that passed or were cancelled.
 */
type Box = Record<string, unknown>;

const box = (value: unknown): Box => (value && typeof value === "object" && !Array.isArray(value) ? (value as Box) : {});
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : typeof value === "number" ? String(value) : null);

export interface PosBooking {
  id: string;
  code: string;
  status: string;
  partySize: number;
  startsAt: string;
  endsAt: string | null;
  name: string;
  phone: string;
  notes: string | null;
  table: string | null;
}

export function readBookings(data: unknown): PosBooking[] {
  const root = box(data);
  const rows = Array.isArray(data) ? data : Array.isArray(root.items) ? root.items : [];

  return rows.flatMap((value) => {
    const row = box(value);
    const id = text(row.id);
    const startsAt = text(row.starts_at);

    if (!id || !startsAt || Number.isNaN(Date.parse(startsAt))) return [];

    return [
      {
        id,
        code: text(row.code) ?? "",
        status: text(row.status) ?? "booked",
        partySize: Math.max(1, Math.round(Number(row.party_size) || 1)),
        startsAt,
        endsAt: text(row.ends_at),
        name: text(row.customer_name) ?? text(row.guest_name) ?? text(row.name) ?? "",
        phone: text(row.guest_phone) ?? text(row.phone) ?? "",
        notes: text(row.notes),
        table: text(row.table_code),
      },
    ];
  });
}

export type BookingGroup = "soon" | "later" | "now" | "past";

export const SOON_MINUTES = 60;

/*
 * soon: due within the hour (or late by up to
 * 15 min, not seated yet); now: being seated /
 * running; later: further today; past: over,
 * cancelled or no-show.
 */
export function groupOf(booking: Pick<PosBooking, "status" | "startsAt" | "endsAt">, now: number): BookingGroup {
  if (booking.status !== "booked") return "past";

  const start = Date.parse(booking.startsAt);
  const end = booking.endsAt ? Date.parse(booking.endsAt) : start + 90 * 60_000;
  const minutes = (start - now) / 60_000;

  if (now >= end) return "past";
  if (minutes <= SOON_MINUTES && minutes >= -15) return "soon";
  if (minutes < -15) return "now";

  return "later";
}

export function sortBookings(rows: readonly PosBooking[], now: number): PosBooking[] {
  const rank: Record<BookingGroup, number> = { soon: 0, now: 1, later: 2, past: 3 };

  return [...rows].sort((a, b) => rank[groupOf(a, now)] - rank[groupOf(b, now)] || a.startsAt.localeCompare(b.startsAt));
}

// minutes until the booking (negative = late)
export const minutesUntil = (startsAt: string, now: number) => Math.round((Date.parse(startsAt) - now) / 60_000);

// "YYYY-MM-DD" in this device's own calendar
export function dayOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
