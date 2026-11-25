import type {
  OrderStatus,
} from "./pos-types";

/*
 * ==========================================
 * KIOSK ORDERS ON THE CASHIER SCREEN
 * ==========================================
 *
 * Q1 §4.6: a kiosk order is a normal POS
 * order with source_channel = "kiosk" and the
 * note «KIOSK <kiosk code> | name». A «pay at
 * the counter» order also carries
 * «PAY AT COUNTER»: the guest walks to the
 * cashier with the number, the cashier sends it
 * to the kitchen and takes the money.
 */
export interface KioskSource {
  status: OrderStatus;
  source_channel?: string | null;
  notes?: string | null;
  paid_at?: string | null;
}

export interface KioskInfo {
  kiosk: boolean;

  /*
   * Pay at the counter, not paid yet: the
   * cashier must collect.
   */
  counterDue: boolean;

  /*
   * The name the guest typed at the kiosk.
   */
  guestName: string | null;
}

const KIOSK_NOTE = /(?:^|[\s|·-])KIOSK\b/i;

const COUNTER_NOTE = /PAY\s+AT\s+COUNTER/i;

const DONE: readonly OrderStatus[] = ["paid", "closed", "refunded", "cancelled", "merged", "voided"];

/*
 * «KIOSK K-01 | سامي | PAY AT COUNTER» → «سامي».
 */
function nameFromNote(notes: string): string | null {
  const parts = notes.split("|").map((part) => part.trim());
  const at = parts.findIndex((part) => KIOSK_NOTE.test(` ${part}`));

  if (at < 0) return null;

  const name = parts.slice(at + 1).find((part) => part && !COUNTER_NOTE.test(part));

  return name ?? null;
}

export function kioskInfo(order: KioskSource | null | undefined): KioskInfo {
  if (!order) return { kiosk: false, counterDue: false, guestName: null };

  const notes = order.notes ?? "";
  const kiosk = order.source_channel === "kiosk" || KIOSK_NOTE.test(notes);

  if (!kiosk) return { kiosk: false, counterDue: false, guestName: null };

  const unpaid = !order.paid_at && !DONE.includes(order.status);

  return { kiosk, counterDue: unpaid && COUNTER_NOTE.test(notes), guestName: notes ? nameFromNote(notes) : null };
}

/*
 * Kiosk orders waiting at the counter first
 * (oldest first: the guest has waited
 * longest), then the rest in their order.
 */
export function kioskDueFirst<T extends KioskSource & { created_at: string }>(rows: readonly T[]): T[] {
  const due = rows.filter((row) => kioskInfo(row).counterDue).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const rest = rows.filter((row) => !kioskInfo(row).counterDue);

  return [...due, ...rest];
}
