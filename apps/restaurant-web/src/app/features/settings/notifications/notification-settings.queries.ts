import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getNotificationSettings,
  runNotificationJob,
  updateNotificationSettings,
} from "./notification-settings.api";

import type {
  NotificationJobDto,
  NotificationSettingsResponseDto,
  UpdateNotificationSettingsDto,
} from "./notification-settings.types";

export const notificationSettingsKey = ["notifications", "owner-settings"] as const;

export function useNotificationSettings() {
  return useQuery({
    queryKey: notificationSettingsKey,
    queryFn: getNotificationSettings,
  });
}

export function useUpdateNotificationSettings() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (body: UpdateNotificationSettingsDto) => updateNotificationSettings(body),
    onSuccess: (saved) => client.setQueryData(notificationSettingsKey, saved),
  });
}

/*
 * "Run now": the job's new line replaces the
 * old one in the table.
 */
export function useRunNotificationJob() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: (code: string) => runNotificationJob(code),
    onSuccess: (job: NotificationJobDto) =>
      client.setQueryData<NotificationSettingsResponseDto>(notificationSettingsKey, (current) =>
        current
          ? {
              ...current,
              jobs: current.jobs.some((entry) => entry.job_code === job.job_code)
                ? current.jobs.map((entry) => (entry.job_code === job.job_code ? job : entry))
                : [...current.jobs, job],
            }
          : current,
      ),
  });
}
