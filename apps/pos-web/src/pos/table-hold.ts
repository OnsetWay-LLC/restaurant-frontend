/*
 * ==========================================
 * TABLE RESERVATIONS + BLOCKED CUSTOMERS (X1)
 * ==========================================
 *
 * The floor marks a table with a reservation
 * coming up (`reservation_hold`); opening an
 * order may answer with `table_hold` (warn
 * mode) or refuse with POS_TABLE_RESERVED
 * (confirm / block mode) — then the cashier
 * confirms and the same request goes again
 * with acknowledge_table_hold: true.
 *
 * The shapes aren't spelled out in the
 * contract, so they are read defensively.
 */
export interface TableHold {
  reservationId: string | null;
  from: string | null;
  guestName: string | null;
  guests: number | null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);

export function readHold(raw: unknown): TableHold | null {
  if (raw === null || raw === undefined || raw === false) return null;

  if (raw === true) return { reservationId: null, from: null, guestName: null, guests: null };

  if (typeof raw === "string") return { reservationId: null, from: text(raw), guestName: null, guests: null };

  if (typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;
  const nested = box.reservation && typeof box.reservation === "object" ? (box.reservation as Record<string, unknown>) : {};
  const pick = (...keys: string[]) => keys.map((key) => text(box[key]) ?? text(nested[key])).find(Boolean) ?? null;
  const guests = Number(box.party_size ?? box.guests ?? box.covers ?? nested.party_size ?? nested.guests);

  return {
    reservationId: pick("reservation_id", "id"),
    from: pick("reserved_from", "starts_at", "start_at", "reserved_at", "from", "time"),
    guestName: pick("guest_name", "customer_name", "name"),
    guests: Number.isFinite(guests) && guests > 0 ? guests : null,
  };
}

/*
 * The error body of POS_TABLE_RESERVED may
 * carry the hold itself or nest it.
 */
export function holdFromError(data: unknown): TableHold {
  const box = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;

  return readHold(box.table_hold ?? box.reservation_hold ?? box.details ?? box) ?? { reservationId: null, from: null, guestName: null, guests: null };
}

/*
 * HH:MM in the cashier's language, or null.
 */
export function holdTime(hold: Pick<TableHold, "from">, language: string): string | null {
  if (!hold.from) return null;

  const at = new Date(hold.from);

  return Number.isNaN(at.getTime()) ? null : at.toLocaleTimeString(language, { hour: "2-digit", minute: "2-digit" });
}

/*
 * customer_warning (warn mode): a sentence,
 * a code, or an object with either.
 */
export function readCustomerWarning(raw: unknown): { code: string | null; message: string | null } | null {
  if (!raw) return null;

  if (typeof raw === "string") return /^[A-Z][A-Z0-9_]+$/.test(raw) ? { code: raw, message: null } : { code: null, message: raw };

  if (typeof raw !== "object") return null;

  const box = raw as Record<string, unknown>;

  return { code: text(box.code), message: text(box.message) ?? text(box.reason) ?? text(box.blacklist_reason) };
}

/*
 * Payment methods the blacklist stops
 * (X1 §3).
 */
export const BLACKLIST_BLOCKED_METHODS = ["on_account", "credit", "cheque", "wallet", "loyalty_points"] as const;

export const isBlacklistBlocked = (method: string) => (BLACKLIST_BLOCKED_METHODS as readonly string[]).includes(method);
