import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  downloadFile,
} from "../../../lib/file-download";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import type {
  Backup,
  BackupSettings,
  RestoreRequest,
} from "./backup-logic";

/*
 * ==========================================
 * BACKUPS API (W5 §5 + existing /system routes)
 * ==========================================
 *
 * Owner only (system.backup.manage); the
 * restore requests list and decisions need
 * system.restore.approve (owner, GM).
 */
const api = () => getApiClient();

const KEY = ["system", "backups"] as const;

const idem = (key?: string) => ({ headers: { [IDEMPOTENCY_HEADER]: key ?? createIdempotencyKey() } });

function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const items = data && typeof data === "object" ? (data as { items?: unknown }).items : null;

  return Array.isArray(items) ? (items as T[]) : [];
}

function useBackupMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

/*
 * SYS §3.6 nightly backup + R1 §9 schedule.
 */
export interface BackupSchedule {
  backup_enabled?: boolean;
  interval_hours?: number | null;
  backup_hour?: number | null;
}

export function useBackupSchedule(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "schedule"],
    queryFn: async () => ((await api().get<BackupSchedule>("/system/backup-schedule")).data ?? {}) as BackupSchedule,
    enabled,
    retry: false,
  });
}

export function useSaveBackupSchedule() {
  return useBackupMutation(async (body: BackupSchedule) => (await api().put<BackupSchedule>("/system/backup-schedule", body)).data);
}

export function useDeleteBackup() {
  return useBackupMutation(async (id: string) => (await api().delete(`/system/backups/${id}`, idem())).data);
}

export function downloadBackup(backup: Backup) {
  return downloadFile(`/system/backups/${backup.id}/download`, {}, backup.file_name ?? "backup.dump");
}

export function useBackupSettings(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "settings"],
    queryFn: async () => (await api().get<BackupSettings>("/system/backup-settings")).data ?? {},
    enabled,
  });
}

export function useSaveBackupSettings() {
  return useBackupMutation(async (body: { backup_encrypt?: boolean; restore_requires_approval?: boolean; backup_enabled?: boolean; backup_hour?: number; retention_days?: number }) => (await api().put<BackupSettings>("/system/backup-settings", body)).data);
}

export function useBackups(enabled: boolean, kind?: string) {
  return useQuery({
    queryKey: [...KEY, "list", kind ?? ""],
    queryFn: async () => listOf<Backup>((await api().get("/system/backups", { params: { limit: 100, ...(kind ? { kind } : {}) } })).data),
    enabled,
    // while a backup is being made, check every few seconds until it's done
    refetchInterval: (query) => ((query.state.data ?? []).some((backup) => backup.status === "running") ? 3000 : false),
  });
}

export function useCreateBackup() {
  return useBackupMutation(async ({ note, encrypt, key }: { note?: string; encrypt: boolean; key: string }) =>
    (await api().post<Backup>("/system/backups", { ...(note ? { note } : {}), encrypt }, { ...idem(key), timeout: 600_000 })).data);
}

export function useRestoreRequests(status: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "restore-requests", status ?? ""],
    queryFn: async () => listOf<RestoreRequest>((await api().get("/system/restore-requests", { params: status ? { status } : {} })).data),
    enabled,
  });
}

export function useRequestRestore() {
  return useBackupMutation(async ({ backupId, reason }: { backupId: string; reason: string }) =>
    (await api().post<RestoreRequest>(`/system/backups/${backupId}/restore-requests`, { reason }, idem())).data);
}

export function useDecideRestore() {
  return useBackupMutation(async ({ id, decision, note }: { id: string; decision: "approve" | "reject" | "cancel"; note?: string }) =>
    (await api().post<RestoreRequest>(`/system/restore-requests/${id}/actions/${decision}`, note ? { note } : {}, idem())).data);
}

export function useRestoreBackup() {
  return useBackupMutation(async ({ backupId, password, approvalRequestId, key }: { backupId: string; password: string; approvalRequestId?: string; key: string }) =>
    (
      await api().post(
        `/system/backups/${backupId}/actions/restore`,
        { confirm_phrase: "RESTORE", password, ...(approvalRequestId ? { approval_request_id: approvalRequestId } : {}) },
        { ...idem(key), timeout: 600_000 },
      )
    ).data);
}
