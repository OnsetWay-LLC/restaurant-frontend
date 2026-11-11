/*
 * ==========================================
 * POS — QUALITY BATCH HOLD CHECK (K4 QLT §5)
 * ==========================================
 *
 * GET /quality/batch-holds/menu-items/:id/check
 * says whether an item is on hold. Until the
 * server refuses the sale itself (409
 * ITEM_ON_HOLD, deferred), the POS asks before
 * adding and blocks a held item. Answers are
 * kept briefly per item + branch; no answer
 * (offline, no permission, a failure) never
 * blocks the sale.
 */
export interface HoldAnswer {
  onHold: boolean;
}

/*
 * A held item is asked again sooner, so a
 * release reaches the till quickly.
 */
export const CLEAR_TTL_MS = 60_000;
export const HELD_TTL_MS = 20_000;

/*
 * The check can't be used (403, 404 route):
 * don't ask again for a while.
 */
export const UNAVAILABLE_TTL_MS = 5 * 60_000;

export function readHoldCheck(raw: unknown): HoldAnswer {
  const box = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;

  return { onHold: box.on_hold === true || box.code === "ITEM_ON_HOLD" };
}

interface Entry {
  onHold: boolean;
  until: number;
}

export class HoldCache {
  private readonly entries = new Map<string, Entry>();

  private readonly now: () => number;

  constructor(now: () => number = () => Date.now()) {
    this.now = now;
  }

  static key(itemId: string, branchId: string) {
    return `${branchId}:${itemId}`;
  }

  get(itemId: string, branchId: string): boolean | null {
    const key = HoldCache.key(itemId, branchId);
    const entry = this.entries.get(key);

    if (!entry) return null;

    if (entry.until <= this.now()) {
      this.entries.delete(key);
      return null;
    }

    return entry.onHold;
  }

  set(itemId: string, branchId: string, onHold: boolean, ttl = onHold ? HELD_TTL_MS : CLEAR_TTL_MS) {
    this.entries.set(HoldCache.key(itemId, branchId), { onHold, until: this.now() + ttl });
  }

  clear() {
    this.entries.clear();
  }
}

/*
 * Which failures mean "this till can't use the
 * check" (remember it) vs a passing hiccup.
 */
export function unavailableStatus(status: number | null | undefined): boolean {
  return status === 401 || status === 403 || status === 404 || status === 501;
}
