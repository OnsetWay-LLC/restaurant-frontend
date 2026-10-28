import { describe, expect, it } from "vitest";

import {
  buildNotificationSettingsPatch,
  formatHour,
  notificationSettingsSchema,
  settingsToValues,
} from "./notification-settings-logic";

import type { NotificationSettingsDto } from "./notification-settings.types";

const saved: NotificationSettingsDto = {
  scheduler_enabled: true,
  daily_run_hour: 8,
  shift_reminder_minutes: 30,
  absent_after_minutes: 30,
  missing_checkout_minutes: 60,
  document_expiry_days: 30,
  contract_ending_days: 30,
  probation_ending_days: 14,
  period_closing_days: 3,
  overdue_approval_hours: 24,
  retention_read_days: 90,
  retention_all_days: 180,
  updated_at: null,
  updated_by: null,
};

describe("notification settings (contract N-5 §2)", () => {
  it("the form starts from the saved settings and sends only what changed", () => {
    const values = settingsToValues(saved);

    expect(values.daily_run_hour).toBe("8");
    expect(buildNotificationSettingsPatch(saved, values)).toEqual({});
    expect(buildNotificationSettingsPatch(saved, { ...values, shift_reminder_minutes: "15", scheduler_enabled: false })).toEqual({
      shift_reminder_minutes: 15,
      scheduler_enabled: false,
    });
  });

  it("whole numbers inside each range; 0 turns a reminder off", () => {
    const values = settingsToValues(saved);

    expect(notificationSettingsSchema.safeParse({ ...values, shift_reminder_minutes: "0" }).success).toBe(true);
    expect(notificationSettingsSchema.safeParse({ ...values, shift_reminder_minutes: "721" }).success).toBe(false);
    expect(notificationSettingsSchema.safeParse({ ...values, daily_run_hour: "24" }).success).toBe(false);
    expect(notificationSettingsSchema.safeParse({ ...values, document_expiry_days: "1.5" }).success).toBe(false);
    expect(notificationSettingsSchema.safeParse({ ...values, retention_read_days: "6" }).success).toBe(false);
  });

  it("keeping everything can't be shorter than keeping what was read", () => {
    const values = settingsToValues(saved);
    const result = notificationSettingsSchema.safeParse({ ...values, retention_read_days: "200", retention_all_days: "180" });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({ path: ["retention_all_days"], message: "settings.errors.retention" });
  });

  it("writes the run hour as a time", () => {
    expect(formatHour(8, "en-GB")).toBe("08:00");
    expect(formatHour(0, "en-GB")).toBe("00:00");
  });
});
