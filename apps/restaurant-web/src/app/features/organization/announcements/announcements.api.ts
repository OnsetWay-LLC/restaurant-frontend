import {
  getApiClient,
} from "@onsetway/api-client";

import {
  mapAnnouncement,
} from "./announcement-logic";

import type {
  Announcement,
  AnnouncementDto,
  AnnouncementPageDto,
  CreateAnnouncementDto,
} from "./announcements.types";

/*
 * ==========================================
 * ANNOUNCEMENTS API (contract N-5 §3)
 * ==========================================
 *
 *   POST   /notifications/announcements       ntf.announcement.create
 *   GET    /notifications/announcements       ntf.announcement.create
 *          ?page&limit&include_withdrawn      (tenant: all · else: mine)
 *   DELETE /notifications/announcements/:id   withdraw
 *
 * "All" and "roles" need the permission on the
 * whole restaurant; "branches" only branches in
 * your scope (else 403 SCOPE_OUT_OF_BOUNDS).
 */
export async function listAnnouncements(
  page: number,
  limit: number,
  includeWithdrawn: boolean,
): Promise<{ items: Announcement[]; hasMore: boolean }> {
  const { data } = await getApiClient().get<AnnouncementPageDto>("/notifications/announcements", {
    params: { page, limit, include_withdrawn: includeWithdrawn || undefined },
  });

  return {
    items: data.items.map(mapAnnouncement),
    hasMore: data.items.length >= limit,
  };
}

export async function createAnnouncement(body: CreateAnnouncementDto): Promise<Announcement> {
  const { data } = await getApiClient().post<AnnouncementDto>("/notifications/announcements", body);

  return mapAnnouncement(data);
}

export async function withdrawAnnouncement(id: string): Promise<void> {
  await getApiClient().delete(`/notifications/announcements/${id}`);
}
