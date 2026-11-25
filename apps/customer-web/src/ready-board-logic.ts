/*
 * ==========================================
 * ORDER-READY BOARD — PURE LOGIC
 * ==========================================
 *
 * QR v1.0 §1.4: GET /public/qr/board?branch=<uuid>
 * → { branch_id, ready:[no], preparing:[no],
 * generated_at } — kiosk and takeaway orders
 * (no table), last 12 hours. Kept apart from
 * the screen so it can be tested on its own.
 */
export const BOARD_POLL_MS = 4000;

// A number that just became ready stands out this long.
export const BOARD_FLASH_MS = 10_000;

// The most numbers one column shows (a TV, read from afar).
export const BOARD_MAX_SHOWN = 24;

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BoardReply {
  branchId: string;
  ready: string[];
  preparing: string[];
  generatedAt: string | null;
}

const box = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

/*
 * Order numbers as text (the server may send
 * 12 or "K-012"), no blanks, no repeats.
 */
function numbers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  const out: string[] = [];

  for (const entry of value) {
    const raw = typeof entry === "object" && entry !== null ? (box(entry).order_no ?? box(entry).number) : entry;

    if (typeof raw !== "string" && typeof raw !== "number") continue;

    const text = String(raw).trim();

    if (text && !out.includes(text)) out.push(text);
  }

  return out;
}

export function readBoard(data: unknown): BoardReply {
  const root = box(data);
  const ready = numbers(root.ready);

  return {
    branchId: String(root.branch_id ?? ""),
    ready,
    // Ready wins: a number never shows in both columns.
    preparing: numbers(root.preparing).filter((number) => !ready.includes(number)),
    generatedAt: typeof root.generated_at === "string" ? root.generated_at : null,
  };
}

/*
 * The branch id from a public menu reply
 * (C1 §6: branch{ id, code, … }), so the board
 * link can carry the branch code.
 */
export function branchIdOf(data: unknown): string | null {
  const root = box(data);
  const id = box(root.branch).id ?? root.branch_id;

  return typeof id === "string" && UUID.test(id) ? id : null;
}

export interface BoardState {
  loaded: boolean;
  ready: string[];
  preparing: string[];

  // When this screen first saw each ready number.
  seenAt: Record<string, number>;

  // Until when a just-ready number flashes.
  flashUntil: Record<string, number>;
}

export const EMPTY_BOARD: BoardState = { loaded: false, ready: [], preparing: [], seenAt: {}, flashUntil: {} };

/*
 * The numbers that became ready since the last
 * reply. Nothing on the first reply (the screen
 * was just switched on: no flash, no chime).
 */
export function newlyReady(previous: BoardState, ready: readonly string[]): string[] {
  if (!previous.loaded) return [];

  return ready.filter((number) => previous.seenAt[number] === undefined);
}

/*
 * Newest ready first; numbers seen together keep
 * the server's order.
 */
export function orderReady(ready: readonly string[], seenAt: Record<string, number>): string[] {
  return ready
    .map((number, index) => ({ number, index, at: seenAt[number] ?? 0 }))
    .sort((a, b) => b.at - a.at || a.index - b.index)
    .map((row) => row.number);
}

/*
 * The next screen state from a reply, and the
 * numbers that just became ready (to chime).
 * A collected number drops out; if it comes back
 * it counts as new again.
 */
export function nextBoard(previous: BoardState, reply: BoardReply, now: number): { state: BoardState; fresh: string[] } {
  const fresh = newlyReady(previous, reply.ready);
  const seenAt: Record<string, number> = {};
  const flashUntil: Record<string, number> = {};

  for (const number of reply.ready) {
    seenAt[number] = previous.seenAt[number] ?? now;

    const until = fresh.includes(number) ? now + BOARD_FLASH_MS : previous.flashUntil[number];

    if (until !== undefined && until > now) flashUntil[number] = until;
  }

  return {
    state: { loaded: true, ready: orderReady(reply.ready, seenAt), preparing: reply.preparing, seenAt, flashUntil },
    fresh,
  };
}

export const isFlashing = (state: BoardState, number: string, now: number) => (state.flashUntil[number] ?? 0) > now;

/*
 * At most `max` numbers, and how many more wait.
 */
export function capList(list: readonly string[], max = BOARD_MAX_SHOWN): { shown: string[]; more: number } {
  const limit = Math.max(0, max);

  return { shown: list.slice(0, limit), more: Math.max(0, list.length - limit) };
}
