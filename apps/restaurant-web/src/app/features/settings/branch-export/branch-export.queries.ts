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
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  isActive,
  POLL_MS,
  toPage,
  type BranchExportJob,
  type ExportFile,
} from "./branch-export-logic";

/*
 * ==========================================
 * BRANCH EXPORT API (X1 §2)
 * ==========================================
 *
 * POST /system/branch-exports              → 202, job queued
 * GET  /system/branch-exports              page, limit (≤100), status, branch_id
 * GET  /system/branch-exports/:id          + progress / manifest
 * GET  /system/branch-exports/:id/download?format=xlsx|csv|dat  → the file
 *
 * All need sys.branch_export.run at tenant
 * scope.
 */
const api = () => getApiClient();

const BASE = "/system/branch-exports";

export const branchExportKeys = {
  all: ["system", "branch-exports"] as const,
  list: (filters: { status?: string; branchId?: string }, page: number, limit: number) => ["system", "branch-exports", "list", filters, page, limit] as const,
  detail: (id: string) => ["system", "branch-exports", "detail", id] as const,
};

export function useBranchExports(filters: { status?: string; branchId?: string }, page: number, limit: number) {
  return useQuery({
    queryKey: branchExportKeys.list(filters, page, limit),
    queryFn: async () => toPage((await api().get(BASE, { params: cleanQuery({ status: filters.status, branch_id: filters.branchId, page, limit }) })).data),
    placeholderData: keepPreviousData,
    // while a job waits or runs, check again every few seconds
    refetchInterval: (query) => ((query.state.data?.items ?? []).some(isActive) ? POLL_MS : false),
  });
}

export function useBranchExport(id: string | null) {
  return useQuery({
    queryKey: branchExportKeys.detail(id ?? ""),
    queryFn: async () => (await api().get<BranchExportJob>(`${BASE}/${encodeURIComponent(id ?? "")}`)).data,
    enabled: Boolean(id),
    refetchInterval: (query) => (query.state.data && isActive(query.state.data) ? POLL_MS : false),
  });
}

export function useStartBranchExport() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ body, key }: { body: Record<string, unknown>; key: string }) =>
      (await api().post<BranchExportJob>(BASE, body, { headers: { [IDEMPOTENCY_HEADER]: key } })).data,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: branchExportKeys.all });
    },
  });
}

/*
 * The file comes back as-is (not JSON), with
 * X-Content-SHA256. Big branches → a long
 * timeout.
 */
export async function downloadBranchExport(job: Pick<BranchExportJob, "id">, file: ExportFile) {
  const result = await downloadFile(`${BASE}/${encodeURIComponent(job.id)}/download`, { format: file.format }, file.file_name, { timeout: 30 * 60_000 });

  return { fileName: result.fileName, sha256: result.headers["x-content-sha256"] ?? null };
}
