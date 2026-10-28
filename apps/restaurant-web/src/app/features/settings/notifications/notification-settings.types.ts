/*
 * Notification settings (contract N-5 §2) —
 * the owner's reminders, run times and how
 * long notifications are kept.
 */
export interface NotificationSettingsDto {
  scheduler_enabled: boolean;
  daily_run_hour: number;
  shift_reminder_minutes: number;
  absent_after_minutes: number;
  missing_checkout_minutes: number;
  document_expiry_days: number;
  contract_ending_days: number;
  probation_ending_days: number;
  period_closing_days: number;
  overdue_approval_hours: number;
  retention_read_days: number;
  retention_all_days: number;
  updated_at: string | null;
  updated_by: string | null;
}

export type JobStatus = "ok" | "error" | "running" | string;

export interface NotificationJobDto {
  job_code: string;
  frequency: "minute" | "daily" | string;
  last_run_at: string | null;
  last_run_date: string | null;
  last_status: JobStatus | null;
  last_count: number | null;
  last_error: string | null;
}

export interface NotificationSettingsResponseDto {
  settings: NotificationSettingsDto;
  jobs: NotificationJobDto[];
}

/*
 * The numbers the owner can change, with their
 * limits (§2 PUT).
 */
export const SETTING_FIELDS = [
  "daily_run_hour",
  "shift_reminder_minutes",
  "absent_after_minutes",
  "missing_checkout_minutes",
  "document_expiry_days",
  "contract_ending_days",
  "probation_ending_days",
  "period_closing_days",
  "overdue_approval_hours",
  "retention_read_days",
  "retention_all_days",
] as const;

export type SettingField = (typeof SETTING_FIELDS)[number];

export const SETTING_LIMITS: Record<SettingField, { min: number; max: number }> = {
  daily_run_hour: { min: 0, max: 23 },
  shift_reminder_minutes: { min: 0, max: 720 },
  absent_after_minutes: { min: 0, max: 720 },
  missing_checkout_minutes: { min: 0, max: 1440 },
  document_expiry_days: { min: 0, max: 365 },
  contract_ending_days: { min: 0, max: 365 },
  probation_ending_days: { min: 0, max: 365 },
  period_closing_days: { min: 0, max: 60 },
  overdue_approval_hours: { min: 0, max: 720 },
  retention_read_days: { min: 7, max: 3650 },
  retention_all_days: { min: 30, max: 3650 },
};

export type UpdateNotificationSettingsDto = Partial<Pick<NotificationSettingsDto, "scheduler_enabled" | SettingField>>;

/*
 * The jobs "Run now" can start (§2).
 */
export const JOB_CODES = [
  "shift_starting",
  "absent_today",
  "missing_checkout",
  "documents_expiry",
  "contracts_ending",
  "batches_expiry",
  "period_closing",
  "overdue_digest",
  "retention",
] as const;
