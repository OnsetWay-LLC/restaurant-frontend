import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  actOnNotification,
  archiveAllNotifications,
  getNotificationCounts,
  getNotificationPreferences,
  listNotifications,
  muteNotificationType,
  readAllNotifications,
  unarchiveAllNotifications,
  updateNotificationPreferences,
  type NotificationAction,
} from "./notifications.api";

import type {
  NotificationFilters,
  NotificationPreferences,
  UpdatePreferencesDto,
} from "./notifications.types";

/*
 * Until live updates (N-4): the bell asks
 * every minute, and again when the user comes
 * back to the tab.
 */
export const COUNTS_REFRESH_MS = 60_000;

export const notificationKeys = {
  all: ["notifications"] as const,
  counts: ["notifications", "counts"] as const,
  list: (filters: NotificationFilters, limit: number) => ["notifications", "list", filters, limit] as const,
  preferences: ["notifications", "preferences"] as const,
};

export function useNotificationCounts(enabled = true) {
  return useQuery({
    queryKey: notificationKeys.counts,
    queryFn: getNotificationCounts,
    enabled,
    staleTime: 15_000,
    refetchInterval: COUNTS_REFRESH_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });
}

/*
 * Pages of 20 with "Show more" (cursor).
 * When the count changes, the open list
 * refreshes too (see useRefreshOnNewCount).
 */
export function useNotificationList(filters: NotificationFilters, limit = 20, enabled = true) {
  return useInfiniteQuery({
    queryKey: notificationKeys.list(filters, limit),
    queryFn: ({ pageParam }) => listNotifications(filters, pageParam, limit),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor,
    enabled,
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });
}

export function useNotificationPreferences(enabled = true) {
  return useQuery({
    queryKey: notificationKeys.preferences,
    queryFn: getNotificationPreferences,
    enabled,
  });
}

/*
 * Any change refreshes the lists and the
 * counts (the bell everywhere).
 */
function useRefresh() {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: notificationKeys.all });
}

export function useNotificationAction() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: NotificationAction }) => actOnNotification(id, action),
    onSuccess: refresh,
  });
}

export function useReadAllNotifications() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (filters: NotificationFilters) => readAllNotifications(filters),
    onSuccess: refresh,
  });
}

export function useArchiveAllNotifications() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: ({ filters, includeUnread }: { filters: NotificationFilters; includeUnread?: boolean }) =>
      archiveAllNotifications(filters, includeUnread),
    onSuccess: refresh,
  });
}

export function useUnarchiveAllNotifications() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: (archivedAt: string) => unarchiveAllNotifications(archivedAt),
    onSuccess: refresh,
  });
}

/*
 * Saves right away; the screen shows the new
 * value at once and rolls back on an error.
 */
export function useSaveNotificationPreferences() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdatePreferencesDto) => updateNotificationPreferences(body),
    onSuccess: (saved) => {
      client.setQueryData<NotificationPreferences>(notificationKeys.preferences, saved);
      void client.invalidateQueries({ queryKey: notificationKeys.counts });
    },
  });
}

export function useMuteNotificationType() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: ({ type, muted }: { type: string; muted: boolean }) => muteNotificationType(type, muted),
    onSuccess: (saved) => {
      client.setQueryData<NotificationPreferences>(notificationKeys.preferences, saved);
    },
  });
}
