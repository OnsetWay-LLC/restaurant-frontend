/*
 * ==========================================
 * BACKUPS — ENCRYPTION AND SECOND-PERSON
 * APPROVAL (W5 §5) — PURE LOGIC
 * ==========================================
 */
export const BACKUP = {
  manage: "system.backup.manage",
  approve: "system.restore.approve",
} as const;

export const RESTORE_PHRASE = "RESTORE";

export const REQUEST_STATUSES = ["pending", "approved", "rejected", "executed", "cancelled"] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export interface BackupSettings {
  backup_encrypt?: boolean;
  restore_requires_approval?: boolean;
  // SYS §3.6 nightly backup
  backup_enabled?: boolean;
  backup_hour?: number | null;
  retention_days?: number | null;
  last_auto_backup_at?: string | null;
  [key: string]: unknown;
}

export interface Backup {
  id: string;
  created_at?: string | null;
  finished_at?: string | null;
  status?: string | null;
  note?: string | null;
  file_name?: string | null;
  size_bytes?: number | string | null;
  encrypted?: boolean;
  key_id?: string | null;
  created_by_name?: string | null;
  kind?: "manual" | "scheduled" | "pre_restore" | string | null;
  file_exists?: boolean;
}

export const BACKUP_KINDS = ["manual", "scheduled", "pre_restore"] as const;

export const INTERVAL_HOURS = [6, 12, 24] as const;

/*
 * SYS §3.6: backup_hour 0–23, retention 1–3650 days.
 */
export function scheduleProblems(hour: string, retention: string): { hour?: true; retention?: true } {
  const problems: { hour?: true; retention?: true } = {};
  const h = Number(hour);
  const r = Number(retention);

  if (!Number.isInteger(h) || h < 0 || h > 23) problems.hour = true;
  if (!Number.isInteger(r) || r < 1 || r > 3650) problems.retention = true;

  return problems;
}

/*
 * A running backup can't be deleted (409
 * BACKUP_RUNNING); a removed file can't be
 * downloaded or restored.
 */
export function backupActions(backup: Backup): { download: boolean; restore: boolean; remove: boolean } {
  const done = !backup.status || backup.status === "completed";
  const hasFile = backup.file_exists !== false;

  return { download: done && hasFile, restore: done && hasFile, remove: backup.status !== "running" };
}

export interface RestoreRequest {
  id: string;
  backup_id: string;
  status: RequestStatus | string;
  reason?: string | null;
  requested_by?: string | null;
  requested_by_name?: string | null;
  decided_by_name?: string | null;
  decision_note?: string | null;
  note?: string | null;
  created_at?: string | null;
  expires_at?: string | null;
}

export function formatBytes(value: unknown, locale: string): string | null {
  const bytes = Number(value);

  if (!Number.isFinite(bytes) || bytes <= 0) return null;

  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = bytes;
  let unit = 0;

  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }

  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: unit === 0 ? 0 : 1 }).format(size)} ${units[unit]}`;
}

/*
 * The file name also says it: an encrypted
 * dump ends with ".dump.enc".
 */
export function isEncrypted(backup: Backup): boolean {
  return backup.encrypted === true || Boolean(backup.file_name?.endsWith(".dump.enc"));
}

/*
 * What "Restore" does for this backup:
 *   direct    no approval needed → confirm
 *   request   approval needed, none asked yet
 *   pending   asked, waiting for a second person
 *   approved  approved (2 h) → confirm with it
 */
export type RestoreStep =
  | { step: "direct" }
  | { step: "request" }
  | { step: "pending"; request: RestoreRequest }
  | { step: "approved"; request: RestoreRequest };

export function restoreStep(backupId: string, requiresApproval: boolean, requests: readonly RestoreRequest[], now: Date = new Date()): RestoreStep {
  if (!requiresApproval) return { step: "direct" };

  const mine = requests.filter((request) => request.backup_id === backupId);
  const live = (request: RestoreRequest) => !request.expires_at || new Date(request.expires_at).getTime() > now.getTime();
  const approved = mine.find((request) => request.status === "approved" && live(request));

  if (approved) return { step: "approved", request: approved };

  const pending = mine.find((request) => request.status === "pending" && live(request));

  if (pending) return { step: "pending", request: pending };

  return { step: "request" };
}

export function restoreProblems(phrase: string, password: string): { phrase?: string; password?: string } {
  const problems: { phrase?: string; password?: string } = {};

  if (phrase.trim() !== RESTORE_PHRASE) problems.phrase = "backup.restore.errors.phrase";
  if (!password) problems.password = "backup.restore.errors.password";

  return problems;
}

export function requestTone(status: string): "pending" | "success" | "error" | "inactive" | "info" {
  switch (status) {
    case "pending":
      return "pending";
    case "approved":
      return "success";
    case "rejected":
      return "error";
    case "executed":
      return "info";
    default:
      return "inactive";
  }
}
