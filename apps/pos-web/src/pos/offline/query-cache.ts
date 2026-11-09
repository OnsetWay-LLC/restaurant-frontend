import type {
  QueryClient,
} from "@tanstack/react-query";

/*
 * ==========================================
 * OFFLINE CACHE OF SERVER REPLIES
 * ==========================================
 *
 * The last good reply of what the counter
 * needs to keep selling — the shift and
 * drawer, the menu per channel, the floor,
 * the orders being worked on, payments and
 * recent customers — is kept on this device
 * (localStorage) and put back into React
 * Query when the app starts. With
 * networkMode "offlineFirst" a failed fetch
 * keeps showing it.
 */
const STORE_KEY = "onsetway:pos:cache:v1";
const KEPT = new Set(["work", "menu", "floor", "order", "orders", "payments", "customers"]);
const MAX_ORDERS = 40;

interface Entry {
  key: unknown[];
  data: unknown;
  at: number;
}

export function isKeptKey(key: readonly unknown[]): boolean {
  return key[0] === "pos" && typeof key[1] === "string" && KEPT.has(key[1]);
}

/*
 * Keep the newest orders/payments only.
 */
export function trimEntries(entries: Record<string, Entry>): Record<string, Entry> {
  const list = Object.entries(entries);
  const heavy = list.filter(([, entry]) => entry.key[1] === "order" || entry.key[1] === "payments").sort((a, b) => b[1].at - a[1].at);
  const dropped = new Set(heavy.slice(MAX_ORDERS * 2).map(([hash]) => hash));

  return Object.fromEntries(list.filter(([hash]) => !dropped.has(hash)));
}

function read(): Record<string, Entry> {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);

    return raw ? (JSON.parse(raw) as Record<string, Entry>) : {};
  } catch {
    return {};
  }
}

/*
 * Put the saved replies back, then keep
 * saving fresh ones.
 */
export function persistPosQueries(queryClient: QueryClient): () => void {
  let entries = read();

  for (const entry of Object.values(entries)) {
    if (Array.isArray(entry.key) && queryClient.getQueryData(entry.key) === undefined) {
      queryClient.setQueryData(entry.key, entry.data, { updatedAt: entry.at });
    }
  }

  let timer: number | null = null;

  const flush = () => {
    timer = null;

    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(trimEntries(entries)));
    } catch {
      // storage full: drop the menus (largest) and try once more
      entries = Object.fromEntries(Object.entries(entries).filter(([, entry]) => entry.key[1] !== "menu"));

      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify(entries));
      } catch {
        // give up quietly: the cache is a convenience
      }
    }
  };

  return queryClient.getQueryCache().subscribe((event) => {
    const query = event.query;

    if (event.type !== "updated" || !isKeptKey(query.queryKey) || query.state.data === undefined) {
      return;
    }

    entries = { ...entries, [query.queryHash]: { key: [...query.queryKey], data: query.state.data, at: query.state.dataUpdatedAt || Date.now() } };

    if (timer === null) {
      timer = window.setTimeout(flush, 500);
    }
  });
}
