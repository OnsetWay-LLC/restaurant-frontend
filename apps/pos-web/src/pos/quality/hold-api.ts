import { getApiClient, toApiError } from "@onsetway/api-client";

import { isOfflineNow } from "../offline/sync-store";

import { ItemOnHold } from "../pos-errors";

import { HoldCache, UNAVAILABLE_TTL_MS, readHoldCheck, unavailableStatus } from "./hold-logic";

/*
 * ==========================================
 * POS — "is this item on hold?" (K4 QLT §5)
 * ==========================================
 *
 * One cache for the till. Offline, or no
 * answer in time, the sale goes on.
 */
const cache = new HoldCache();

const CHECK_TIMEOUT_MS = 4_000;

/*
 * Dropped when the cashier changes branch or
 * signs out — and handy in tests.
 */
export const clearHoldCache = () => cache.clear();

export async function isItemOnHold(itemId: string, branchId: string): Promise<boolean> {
  if (!itemId || !branchId || isOfflineNow()) return false;

  const known = cache.get(itemId, branchId);

  if (known !== null) return known;

  try {
    const response = await getApiClient().get<unknown>(`/quality/batch-holds/menu-items/${encodeURIComponent(itemId)}/check`, { params: { branch_id: branchId }, timeout: CHECK_TIMEOUT_MS });
    const { onHold } = readHoldCheck(response.data);

    cache.set(itemId, branchId, onHold);

    return onHold;
  } catch (error) {
    if (unavailableStatus(toApiError(error).status)) cache.set(itemId, branchId, false, UNAVAILABLE_TTL_MS);

    return false;
  }
}

/*
 * Before adding: a held item stops here and
 * the POS error text names it.
 */
export async function assertNotOnHold(itemId: string, branchId: string, itemName: string): Promise<void> {
  if (await isItemOnHold(itemId, branchId)) throw new ItemOnHold(itemName);
}
