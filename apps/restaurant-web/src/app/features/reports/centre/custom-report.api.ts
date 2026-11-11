import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  cleanQuery,
} from "../../../lib/file-download";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import {
  listOf,
} from "./centre.api";

import type {
  CustomReport,
} from "./custom-report-logic";

/*
 * ==========================================
 * CUSTOM REPORTS — REQUESTS (N3_EXPORTS §2)
 * ==========================================
 *
 * Writes carry an Idempotency-Key (one per
 * operation). Saving refreshes the catalogue
 * too: an active report shows there.
 */
const api = () => getApiClient();

const BASE = "/reports/output/custom";

const KEY = ["reports-centre", "custom"] as const;

const idem = (key?: string) => ({ headers: { [IDEMPOTENCY_HEADER]: key ?? createIdempotencyKey() } });

function useCustomMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["reports-centre"] });
    },
  });
}

export function useCustomReports(enabled = true) {
  return useQuery({
    queryKey: [...KEY, "list"],
    queryFn: async () => listOf<CustomReport>((await api().get(BASE)).data),
    enabled,
  });
}

export function useCustomReport(id: string | null) {
  return useQuery({
    queryKey: [...KEY, "one", id],
    queryFn: async () => (await api().get<CustomReport>(`${BASE}/${encodeURIComponent(id ?? "")}`)).data,
    enabled: Boolean(id),
  });
}

/*
 * A dry check of the definition; nothing saved.
 */
export const useValidateCustom = () =>
  useMutation({ mutationFn: async (body: Record<string, unknown>) => (await api().post<unknown>(`${BASE}/validate`, body)).data });

export const useSaveCustom = () =>
  useCustomMutation(async ({ id, body, key }: { id?: string; body: Record<string, unknown>; key: string }) =>
    id ? (await api().put<CustomReport>(`${BASE}/${encodeURIComponent(id)}`, body, idem(key))).data : (await api().post<CustomReport>(BASE, body, idem(key))).data);

export const useToggleCustom = () =>
  useCustomMutation(async ({ id, active }: { id: string; active: boolean }) =>
    (await api().post<CustomReport>(`${BASE}/${encodeURIComponent(id)}/actions/${active ? "activate" : "deactivate"}`, {}, idem())).data);

async function blobError(error: unknown): Promise<never> {
  const response = (error as { response?: { data?: unknown } } | null)?.response;

  if (response && typeof Blob !== "undefined" && response.data instanceof Blob) {
    try {
      response.data = JSON.parse(await response.data.text()) as unknown;
    } catch {
      response.data = {};
    }
  }

  throw error;
}

/*
 * Run for the screen: the CSV of the report
 * (first table), read as text, not saved.
 */
export async function previewCustom(code: string, params: Record<string, unknown>, lang: string): Promise<string> {
  const response = await api()
    .post<Blob>(`/reports/output/report/${encodeURIComponent(code)}`, { params, lang }, { params: cleanQuery({ format: "csv", lang }), responseType: "blob", timeout: 180_000 })
    .catch(blobError);

  return response.data.text();
}
