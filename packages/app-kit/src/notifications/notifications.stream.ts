import type {
  InfiniteData,
  QueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapCounts,
  mapNotification,
} from "./notification-logic";

import type {
  AppNotification,
  NotificationCountsDto,
  NotificationDto,
} from "./notifications.types";

/*
 * ==========================================
 * LIVE NOTIFICATIONS (contract N-4 · SSE)
 * ==========================================
 *
 * One connection per tab, opened by the bell:
 *
 * 1. POST /notifications/stream-ticket (the
 *    usual Bearer; a 401 goes through the
 *    normal token refresh) → a one-time ticket
 *    good for 30 seconds.
 * 2. GET /notifications/stream?ticket=…
 *    [&last_event_id=…] with EventSource.
 *
 * Events:
 * - counts.changed → the bell and the tabs
 *   (first thing after opening, then after
 *   every change). An open list reloads too:
 *   "read all", "clear all" and "undo" only
 *   send counts.
 * - notification.created → the open lists
 *   reload (the counts follow).
 * - notification.updated → patched in place by
 *   id (read, done, more in its group);
 *   archived → taken out.
 * - heartbeat → nothing.
 *
 * The server closes the stream after an hour,
 * or the network drops: a new ticket, with the
 * last event id (the missed ones come back —
 * upsert, never twice), after 2, 5, 10, then
 * every 30 seconds. While it isn't live the
 * bell asks for the counts every minute, as
 * before (COUNTS_REFRESH_MS).
 */
const RETRY_SECONDS = [2, 5, 10, 30] as const;

const LIST_RELOAD_MS = 300;

const keys = {
  counts: ["notifications", "counts"] as const,
  lists: ["notifications", "list"] as const,
};

type Page = { items: AppNotification[]; nextCursor: string | null };

// ---------- the "live" flag (for the bell's fallback polling) ----------
let live = false;

const listeners = new Set<() => void>();

function setLive(next: boolean) {
  if (live === next) return;

  live = next;
  listeners.forEach((listener) => listener());
}

export function isNotificationStreamLive(): boolean {
  return live;
}

export function subscribeNotificationStream(listener: () => void): () => void {
  listeners.add(listener);

  return () => listeners.delete(listener);
}

// ---------- applying events to the cache ----------
/*
 * One notification changed: every cached list
 * page gets the new copy (or loses it when it
 * was archived). Exported for the tests.
 */
export function patchNotificationLists(client: QueryClient, changed: AppNotification, archived: boolean) {
  client.setQueriesData<InfiniteData<Page>>({ queryKey: keys.lists }, (data) => {
    if (!data) return data;

    return {
      ...data,
      pages: data.pages.map((page) => ({
        ...page,
        items: archived
          ? page.items.filter((item) => item.id !== changed.id)
          : page.items.map((item) => (item.id === changed.id ? changed : item)),
      })),
    };
  });
}

export async function createStreamTicket(): Promise<string> {
  const { data } = await getApiClient().post<{ ticket: string; expires_at: string }>("/notifications/stream-ticket");

  return data.ticket;
}

export function streamUrl(ticket: string, lastEventId: string | null): string {
  return getApiClient().getUri({
    url: "/notifications/stream",
    params: { ticket, last_event_id: lastEventId ?? undefined },
  });
}

// ---------- the connection ----------
let users = 0;

let stopCurrent: (() => void) | null = null;

/*
 * Starts the tab's connection (once, however
 * many bells ask) and returns "I'm done".
 * Without EventSource (tests, old browsers)
 * nothing starts: the polling stays.
 */
export function startNotificationStream(client: QueryClient): () => void {
  users += 1;

  if (users === 1 && typeof window !== "undefined" && typeof window.EventSource === "function") {
    stopCurrent = connect(client);
  }

  return () => {
    users = Math.max(0, users - 1);

    if (users === 0) {
      stopCurrent?.();
      stopCurrent = null;
    }
  };
}

function connect(client: QueryClient): () => void {
  let source: EventSource | null = null;
  let timer: number | undefined;
  let reloadTimer: number | undefined;
  let attempt = 0;
  let lastEventId: string | null = null;
  let stopped = false;
  let firstCounts = true;

  const remember = (event: MessageEvent) => {
    if (event.lastEventId) lastEventId = event.lastEventId;
  };

  const reloadLists = () => {
    window.clearTimeout(reloadTimer);
    reloadTimer = window.setTimeout(() => {
      void client.invalidateQueries({ queryKey: keys.lists });
    }, LIST_RELOAD_MS);
  };

  const retry = () => {
    if (stopped) return;

    setLive(false);

    const seconds = RETRY_SECONDS[Math.min(attempt, RETRY_SECONDS.length - 1)];

    attempt += 1;
    timer = window.setTimeout(() => void open(), seconds * 1000);
  };

  const open = async () => {
    if (stopped) return;

    let ticket: string;

    try {
      ticket = await createStreamTicket();
    } catch {
      retry();

      return;
    }

    if (stopped) return;

    const es = new EventSource(streamUrl(ticket, lastEventId));

    source = es;

    es.onopen = () => {
      attempt = 0;
      setLive(true);
    };

    es.addEventListener("counts.changed", (event) => {
      remember(event);
      client.setQueryData(keys.counts, mapCounts(JSON.parse(event.data) as NotificationCountsDto));

      // The first counts only say where we are; later ones mean something changed.
      if (firstCounts) {
        firstCounts = false;
      } else {
        reloadLists();
      }
    });

    es.addEventListener("notification.created", (event) => {
      remember(event);
      reloadLists();
    });

    es.addEventListener("notification.updated", (event) => {
      remember(event);

      const dto = JSON.parse(event.data) as NotificationDto;

      patchNotificationLists(client, mapNotification(dto), Boolean(dto.archived_at));
    });

    es.addEventListener("heartbeat", remember);

    es.onerror = () => {
      es.close();

      if (source === es) source = null;

      retry();
    };
  };

  void open();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    window.clearTimeout(reloadTimer);
    source?.close();
    source = null;
    setLive(false);
  };
}
