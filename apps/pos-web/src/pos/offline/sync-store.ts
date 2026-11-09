import {
  useSyncExternalStore,
} from "react";

import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  errorMessage,
} from "../pos-errors";

import {
  backoffMs,
  enqueue,
  failItem,
  hasUnmappedLocal,
  mappingsFrom,
  nextPending,
  removeItem,
  rewriteItem,
  retryChain,
  discardChain,
  type IdMap,
  type OutboxItem,
} from "./outbox";

/*
 * ==========================================
 * SYNC — the persisted outbox and replay
 * ==========================================
 *
 * Online / offline is what the browser says
 * AND what our last request saw (a request
 * that got no answer = offline). The queue
 * replays in order on the `online` event and
 * every 10 s (with backoff); a refused call
 * (4xx/5xx) stops its order and waits in
 * "needs attention".
 */
const STORE_KEY = "onsetway:pos:outbox:v1";

export interface LocalOrderRef {
  id: string;
  label: string;
  createdAt: number;
}

interface SyncState {
  queue: OutboxItem[];
  idMap: IdMap;
  localOrders: LocalOrderRef[];
  counter: number;
  online: boolean;
  syncing: boolean;
}

interface Persisted {
  queue: OutboxItem[];
  idMap: IdMap;
  localOrders: LocalOrderRef[];
  counter: number;
}

function load(): Persisted {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);

    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Persisted>;

      return { queue: parsed.queue ?? [], idMap: parsed.idMap ?? {}, localOrders: parsed.localOrders ?? [], counter: parsed.counter ?? 0 };
    }
  } catch {
    // nothing stored / storage blocked
  }

  return { queue: [], idMap: {}, localOrders: [], counter: 0 };
}

let state: SyncState = { ...load(), online: typeof navigator === "undefined" ? true : navigator.onLine, syncing: false };

const listeners = new Set<() => void>();
const mappedListeners = new Set<(localId: string, serverId: string) => void>();
const drainedListeners = new Set<() => void>();

function set(next: Partial<SyncState>) {
  state = { ...state, ...next };

  try {
    const persisted: Persisted = { queue: state.queue, idMap: state.idMap, localOrders: state.localOrders, counter: state.counter };

    window.localStorage.setItem(STORE_KEY, JSON.stringify(persisted));
  } catch {
    // full / blocked storage: the queue still lives in memory
  }

  listeners.forEach((listener) => listener());
}

export const getSync = () => state;

export function useSync(): SyncState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
    getSync,
    getSync,
  );
}

export function onIdMapped(listener: (localId: string, serverId: string) => void): () => void {
  mappedListeners.add(listener);

  return () => mappedListeners.delete(listener);
}

export function onDrained(listener: () => void): () => void {
  drainedListeners.add(listener);

  return () => drainedListeners.delete(listener);
}

/*
 * ------------------------------------------
 * Network status
 * ------------------------------------------
 */
export function isOfflineNow(): boolean {
  return (typeof navigator !== "undefined" && !navigator.onLine) || !state.online;
}

/*
 * Server-only actions say so when offline;
 * true = stop here.
 */
export function needsServer(): boolean {
  if (isOfflineNow()) {
    toast.warning(i18n.t("pos/pos:offline.blocked"));
    return true;
  }

  return false;
}

export function markNetworkDown() {
  if (state.online) set({ online: false });
}

export function markNetworkUp() {
  if (!state.online) {
    set({ online: true });
    void replay();
  }
}

/*
 * A request that never got an answer.
 */
export const isNetworkFailure = (error: unknown) => toApiError(error).kind === "network";

/*
 * ------------------------------------------
 * Queue
 * ------------------------------------------
 */
export function queueWrite(item: Omit<OutboxItem, "seq" | "status" | "createdAt">) {
  set({ queue: enqueue(state.queue, item) });
}

/*
 * Pending calls for this order (local or
 * server id): later calls must queue behind
 * them to keep the order.
 */
export function chainBusy(orderId: string): boolean {
  return state.queue.some((row) => row.chain === orderId || state.idMap[row.chain] === orderId);
}

export function nextOfflineNumber(): number {
  const counter = state.counter + 1;

  set({ counter });

  return counter;
}

export function addLocalOrder(ref: LocalOrderRef) {
  set({ localOrders: [...state.localOrders.filter((row) => row.id !== ref.id), ref] });
}

export const resolveId = (id: string) => state.idMap[id] ?? id;

export function retryItem(id: string) {
  set({ queue: retryChain(state.queue, id) });
  void replay();
}

export function discardItem(id: string) {
  set({ queue: discardChain(state.queue, id) });
}

/*
 * ------------------------------------------
 * Replay
 * ------------------------------------------
 */
let attempt = 0;
let nextAttemptAt = 0;

async function sendItem(item: OutboxItem): Promise<unknown> {
  const headers = { "Idempotency-Key": item.key };
  const client = getApiClient();

  if (item.method === "delete") {
    return (await client.delete(item.path, { headers, data: item.body })).data;
  }

  return (await client[item.method](item.path, item.body ?? {}, { headers })).data;
}

export async function replay(): Promise<void> {
  if (state.syncing || (typeof navigator !== "undefined" && !navigator.onLine)) {
    return;
  }

  if (!nextPending(state.queue)) {
    return;
  }

  set({ syncing: true });

  try {
    for (;;) {
      const item = nextPending(state.queue);

      if (!item) break;

      /*
       * Its order was never created (the create
       * failed): it can't go.
       */
      if (hasUnmappedLocal(item, state.idMap)) {
        set({ queue: failItem(state.queue, item.id, i18n.t("pos/pos:sync.dependencyFailed"), state.idMap) });
        continue;
      }

      const ready = rewriteItem(item, state.idMap);

      try {
        const reply = await sendItem(ready);
        const mapped = mappingsFrom(item, reply);

        set({ queue: removeItem(state.queue, item.id), idMap: { ...state.idMap, ...mapped }, online: true });
        Object.entries(mapped).forEach(([localId, serverId]) => mappedListeners.forEach((listener) => listener(localId, serverId)));
        attempt = 0;
      } catch (error) {
        if (isNetworkFailure(error)) {
          attempt += 1;
          nextAttemptAt = Date.now() + backoffMs(attempt);
          set({ online: false });
          return;
        }

        /*
         * The cashier's session ended: wait for
         * the next PIN sign-in, don't fail.
         */
        if (toApiError(error).status === 401) {
          return;
        }

        set({ queue: failItem(state.queue, item.id, errorMessage(error), state.idMap) });
      }
    }

    /*
     * All sent: local orders that became real
     * leave the local list.
     */
    set({ localOrders: state.localOrders.filter((row) => !state.idMap[row.id]) });
    drainedListeners.forEach((listener) => listener());
  } finally {
    set({ syncing: false });
  }
}

let started = false;

export function startSync() {
  if (started || typeof window === "undefined") return;

  started = true;

  window.addEventListener("online", () => {
    attempt = 0;
    nextAttemptAt = 0;
    set({ online: true });
    void replay();
  });

  window.addEventListener("offline", () => set({ online: false }));

  window.setInterval(() => {
    if (Date.now() >= nextAttemptAt && nextPending(state.queue)) {
      void replay();
    }
  }, 10_000);

  void replay();
}
