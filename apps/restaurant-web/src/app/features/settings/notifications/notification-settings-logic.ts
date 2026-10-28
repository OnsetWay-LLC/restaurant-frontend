import {
  z,
} from "zod";

import {
  SETTING_FIELDS,
  SETTING_LIMITS,
  type NotificationSettingsDto,
  type SettingField,
  type UpdateNotificationSettingsDto,
} from "./notification-settings.types";

/*
 * The owner's notification settings form
 * (contract N-5 §2). Numbers are typed as
 * text; each must be whole and inside its
 * range. Messages = keys in
 * restaurant/notifications.
 */
const whole = (field: SettingField) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, "settings.errors.whole")
    .refine((value) => {
      const number = Number(value);
      const limits = SETTING_LIMITS[field];

      return number >= limits.min && number <= limits.max;
    }, "settings.errors.range");

const shape = Object.fromEntries(SETTING_FIELDS.map((field) => [field, whole(field)])) as Record<
  SettingField,
  ReturnType<typeof whole>
>;

export const notificationSettingsSchema = z
  .object({
    scheduler_enabled: z.boolean(),
    ...shape,
  })
  .refine((values) => Number(values.retention_all_days) >= Number(values.retention_read_days), {
    path: ["retention_all_days"],
    message: "settings.errors.retention",
  });

export type NotificationSettingsValues = z.infer<typeof notificationSettingsSchema>;

export function settingsToValues(settings: NotificationSettingsDto): NotificationSettingsValues {
  return {
    scheduler_enabled: settings.scheduler_enabled,
    ...(Object.fromEntries(SETTING_FIELDS.map((field) => [field, String(settings[field])])) as Record<SettingField, string>),
  };
}

/*
 * PUT takes any field: only what changed is
 * sent.
 */
export function buildNotificationSettingsPatch(
  current: NotificationSettingsDto,
  values: NotificationSettingsValues,
): UpdateNotificationSettingsDto {
  const patch: UpdateNotificationSettingsDto = {};

  if (values.scheduler_enabled !== current.scheduler_enabled) {
    patch.scheduler_enabled = values.scheduler_enabled;
  }

  for (const field of SETTING_FIELDS) {
    const number = Number(values[field]);

    if (number !== current[field]) {
      patch[field] = number;
    }
  }

  return patch;
}

/*
 * "08:00" in the user's language, for the
 * daily run hour.
 */
export function formatHour(hour: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 1, hour, 0)));
}
