import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapCounts,
  mapNotification,
  mapPreferences,
} from "./notification-logic";

import type {
  AppNotification,
  NotificationCounts,
  NotificationCountsDto,
  NotificationDto,
  NotificationFilters,
  NotificationPageDto,
  NotificationPreferences,
  NotificationPreferencesDto,
  UpdatePreferencesDto,
} from "./notifications.types";

/*
 * ==========================================
 * NOTIFICATIONS API (contract N-1)
 * ==========================================
 *
 * No permission: everyone reads and changes
 * their own notifications only (anyone else's
 * → 404 NOTIFICATION_NOT_FOUND).
 *
 * GET  /notifications                 list (cursor)
 * GET  /notifications/counts          bell + tabs
 * POST /notifications/:id/read|unread|archive|unarchive
 * POST /notifications/read-all?<filters>
 * POST /notifications/archive-all?<filters>&include_unread
 * POST /notifications/unarchive-all   { archived_at }
 * GET  /notifications/preferences  ·  PUT
 * POST /notifications/types/:type/mute  ·  DELETE
 */
const client = () => getApiClient();

export function filterParams(f: NotificationFilters) {
  const category = Array.isArray(f.category) ? f.category.join(",") : f.category;

  return {
    status: f.status && f.status !== "all" ? f.status : undefined,
    priority: f.priority,
    category: category || undefined,
    q: f.q?.trim() || undefined,
    branch_id: f.branchId,
    from: f.from,
    to: f.to,
  };
}

export async function listNotifications(
  filters: NotificationFilters,
  cursor: string | null,
  limit = 20,
): Promise<{ items: AppNotification[]; nextCursor: string | null }> {
  const { data } = await client().get<NotificationPageDto>("/notifications", {
    params: { ...filterParams(filters), cursor: cursor ?? undefined, limit },
  });

  return {
    items: data.items.map(mapNotification),
    nextCursor: data.next_cursor,
  };
}

export async function getNotificationCounts(): Promise<NotificationCounts> {
  const { data } = await client().get<NotificationCountsDto>("/notifications/counts");

  return mapCounts(data);
}

export type NotificationAction = "read" | "unread" | "archive" | "unarchive";

export async function actOnNotification(id: string, action: NotificationAction): Promise<AppNotification> {
  const { data } = await client().post<NotificationDto>(`/notifications/${id}/${action}`);

  return mapNotification(data);
}

export async function readAllNotifications(filters: NotificationFilters): Promise<number> {
  const { data } = await client().post<{ updated: number }>("/notifications/read-all", undefined, {
    params: filterParams(filters),
  });

  return data.updated;
}

export async function archiveAllNotifications(
  filters: NotificationFilters,
  includeUnread = false,
): Promise<{ archived: number; archivedAt: string | null }> {
  const { data } = await client().post<{ archived: number; archived_at: string | null }>("/notifications/archive-all", undefined, {
    params: { ...filterParams(filters), include_unread: includeUnread },
  });

  return { archived: data.archived, archivedAt: data.archived_at };
}

export async function unarchiveAllNotifications(archivedAt: string): Promise<number> {
  const { data } = await client().post<{ restored: number }>("/notifications/unarchive-all", { archived_at: archivedAt });

  return data.restored;
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const { data } = await client().get<NotificationPreferencesDto>("/notifications/preferences");

  return mapPreferences(data);
}

export async function updateNotificationPreferences(body: UpdatePreferencesDto): Promise<NotificationPreferences> {
  const { data } = await client().put<NotificationPreferencesDto>("/notifications/preferences", body);

  return mapPreferences(data);
}

export async function muteNotificationType(type: string, muted: boolean): Promise<NotificationPreferences> {
  const path = `/notifications/types/${encodeURIComponent(type)}/mute`;
  const { data } = muted
    ? await client().post<NotificationPreferencesDto>(path)
    : await client().delete<NotificationPreferencesDto>(path);

  return mapPreferences(data);
}
