import {
  getApiClient,
} from "@onsetway/api-client";

import type {
  NotificationJobDto,
  NotificationSettingsResponseDto,
  UpdateNotificationSettingsDto,
} from "./notification-settings.types";

/*
 * ==========================================
 * NOTIFICATION SETTINGS API (contract N-5 §2)
 * ==========================================
 *
 *   GET  /notifications/settings          ntf.settings.configure
 *   PUT  /notifications/settings          ntf.settings.configure (any field)
 *   POST /notifications/jobs/:code/run    ntf.settings.configure
 *
 * Errors: 422 INVALID_RETENTION (keep-all <
 * keep-read), 404 NOTIFICATION_JOB_NOT_FOUND.
 */
export async function getNotificationSettings(): Promise<NotificationSettingsResponseDto> {
  const { data } = await getApiClient().get<NotificationSettingsResponseDto>("/notifications/settings");

  return data;
}

export async function updateNotificationSettings(body: UpdateNotificationSettingsDto): Promise<NotificationSettingsResponseDto> {
  const { data } = await getApiClient().put<NotificationSettingsResponseDto>("/notifications/settings", body);

  return data;
}

export async function runNotificationJob(code: string): Promise<NotificationJobDto> {
  const { data } = await getApiClient().post<NotificationJobDto>(`/notifications/jobs/${encodeURIComponent(code)}/run`);

  return data;
}
