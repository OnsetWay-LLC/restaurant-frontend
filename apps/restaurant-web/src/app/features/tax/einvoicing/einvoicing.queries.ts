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
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  exportParams,
  type ArchiveExportLog,
  type ArchiveItem,
  type EinPolicy,
  type ExportValues,
  type RejectionReason,
  type UnmappedCode,
} from "./einvoicing-logic";

/*
 * ==========================================
 * E-INVOICING API (W6 §1)
 * ==========================================
 *
 * Retry / keeping policy, the rejection
 * reasons catalogue, and the archive with its
 * exports. Everything under ["einvoicing"].
 */
const api = () => getApiClient();

const KEY = ["einvoicing"] as const;

function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const items = data && typeof data === "object" ? (data as { items?: unknown }).items : null;

  return Array.isArray(items) ? (items as T[]) : [];
}

function useEinMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

// ---------- §1.1 ----------
export function useEinPolicy() {
  return useQuery({
    queryKey: [...KEY, "policy"],
    queryFn: async () => (await api().get<EinPolicy>("/einvoicing/policy")).data,
  });
}

export function useSaveEinPolicy() {
  return useEinMutation(async (body: Record<string, unknown>) => (await api().put<EinPolicy>("/einvoicing/policy", body)).data);
}

// ---------- §1.2 ----------
export function useRejectionReasons(params: { country_code?: string; category?: string; q?: string }) {
  return useQuery({
    queryKey: [...KEY, "reasons", params],
    queryFn: async () => listOf<RejectionReason>((await api().get("/einvoicing/rejection-reasons", { params: cleanQuery(params) })).data),
    placeholderData: keepPreviousData,
  });
}

export function useUnmappedCodes(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "reasons", "unmapped"],
    queryFn: async () => listOf<UnmappedCode>((await api().get("/einvoicing/rejection-reasons/unmapped")).data),
    enabled,
  });
}

export function useCreateReason() {
  return useEinMutation(async (body: Record<string, unknown>) => (await api().post<RejectionReason>("/einvoicing/rejection-reasons", body)).data);
}

export function useUpdateReason() {
  return useEinMutation(async ({ id, body }: { id: string; body: Record<string, unknown> }) =>
    (await api().patch<RejectionReason>(`/einvoicing/rejection-reasons/${id}`, body, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data);
}

// ---------- §1.3 ----------
export interface ArchiveParams {
  branch_id?: string;
  country_code?: string;
  from?: string;
  to?: string;
  limit: number;
  offset: number;
}

export function useArchive(params: ArchiveParams) {
  return useQuery({
    queryKey: [...KEY, "archive", params],
    queryFn: async () => {
      const { data } = await api().get("/einvoicing/archive", { params: cleanQuery({ ...params }) });
      const box = (data && typeof data === "object" ? data : {}) as { total?: number };
      const items = listOf<ArchiveItem>(data);

      return { items, total: typeof box.total === "number" ? box.total : null };
    },
    placeholderData: keepPreviousData,
  });
}

export function useArchiveExports(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "archive", "exports"],
    queryFn: async () => listOf<ArchiveExportLog>((await api().get("/einvoicing/archive/exports")).data),
    enabled,
  });
}

export function useExportArchive() {
  return useEinMutation(async (values: ExportValues) => {
    const result = await downloadFile("/einvoicing/archive/export", exportParams(values), `einvoice-archive-${values.from}-${values.to}.${values.format}`);
    const count = Number(result.headers["x-archive-documents"]);

    return { fileName: result.fileName, documents: Number.isFinite(count) ? count : null };
  });
}

export function useRunArchive() {
  return useEinMutation(async () => (await api().post<Record<string, unknown>>("/einvoicing/archive/actions/run", {}, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data);
}
