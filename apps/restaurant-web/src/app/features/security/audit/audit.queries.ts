import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  cleanQuery,
  downloadFile,
} from "../../../lib/file-download";

import {
  auditDate,
} from "./audit-logic";

import type {
  AuditEvent,
  AuditPage,
  RetentionPolicy,
} from "./audit-logic";

const withDates = (filters: AuditFilters): AuditFilters => ({ ...filters, from: auditDate(filters.from), to: auditDate(filters.to) });

/*
 * ==========================================
 * AUDIT LOG API (W5 §1)
 * ==========================================
 *
 * Append only: search, one event, CSV export,
 * my own activity, and how long it is kept.
 */
export interface AuditFilters {
  actor_user_id?: string;
  module?: string;
  action?: string;
  branch_id?: string;
  severity?: string;
  q?: string;
  from?: string;
  to?: string;
}

const api = () => getApiClient();

function toPage(data: unknown, page: number, limit: number): AuditPage {
  const box = (data && typeof data === "object" ? data : {}) as Partial<AuditPage>;

  return {
    items: Array.isArray(box.items) ? box.items : Array.isArray(data) ? (data as AuditEvent[]) : [],
    total: typeof box.total === "number" ? box.total : 0,
    page: typeof box.page === "number" ? box.page : page,
    limit: typeof box.limit === "number" ? box.limit : limit,
  };
}

export const auditKeys = {
  all: ["audit"] as const,
  events: (filters: AuditFilters, page: number, limit: number) => ["audit", "events", filters, page, limit] as const,
  mine: (from: string, to: string, page: number) => ["audit", "mine", from, to, page] as const,
  retention: ["audit", "retention"] as const,
};

export function useAuditEvents(filters: AuditFilters, page: number, limit: number) {
  return useQuery({
    queryKey: auditKeys.events(filters, page, limit),
    queryFn: async () => {
      const { data } = await api().get("/audit/events", { params: cleanQuery({ ...withDates(filters), page, limit }) });

      return toPage(data, page, limit);
    },
    placeholderData: keepPreviousData,
  });
}

export function useMyActivity(from: string, to: string, page: number, limit: number) {
  return useQuery({
    queryKey: auditKeys.mine(from, to, page),
    queryFn: async () => {
      const { data } = await api().get("/audit/my-activity", { params: cleanQuery({ from: auditDate(from), to: auditDate(to), page, limit }) });

      return toPage(data, page, limit);
    },
    placeholderData: keepPreviousData,
  });
}

export function exportAuditEvents(filters: AuditFilters) {
  return downloadFile("/audit/events/export", { ...withDates(filters) }, "audit-events.csv");
}

export function useRetentionPolicy(enabled: boolean) {
  return useQuery({
    queryKey: auditKeys.retention,
    queryFn: async () => (await api().get<RetentionPolicy>("/audit/retention-policy")).data,
    enabled,
  });
}

export function useSaveRetentionPolicy() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (body: { retention_days: number; log_sensitive_reads: boolean; extra_redact_keys: string[] }) =>
      (await api().put<RetentionPolicy>("/audit/retention-policy", body)).data,
    onSuccess: (policy) => {
      client.setQueryData(auditKeys.retention, policy);
    },
  });
}
