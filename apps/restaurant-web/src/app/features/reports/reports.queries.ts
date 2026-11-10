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
} from "../../lib/file-download";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../lib/idempotency";

import {
  CERTIFIABLE,
  issueParams,
  stampFromHeaders,
  type IssueValues,
  type IssuedReport,
  type ReportTemplate,
} from "./reports-logic";

/*
 * ==========================================
 * CERTIFIED REPORTS API (W5 §4)
 * ==========================================
 */
const api = () => getApiClient();

const KEY = ["reports", "certified"] as const;

export function useCertifiedCatalog(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "catalog"],
    queryFn: async () => {
      const { data } = await api().get<{ key: string; export_url?: string }[]>("/reports/certified-catalog");
      const keys = (Array.isArray(data) ? data : []).map((entry) => entry.key).filter(Boolean);

      return keys.length ? keys : [...CERTIFIABLE];
    },
    enabled,
    staleTime: 10 * 60_000,
  });
}

export function useReportTemplate(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "template"],
    queryFn: async () => (await api().get<Partial<ReportTemplate>>("/reports/template")).data,
    enabled,
  });
}

export function useSaveReportTemplate() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (body: Partial<Record<keyof ReportTemplate, string | null>>) => (await api().put<Partial<ReportTemplate>>("/reports/template", body)).data,
    onSuccess: (template) => {
      client.setQueryData([...KEY, "template"], template);
    },
  });
}

export interface IssuedParams {
  report_key?: string;
  status?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
}

export function useIssuedReports(params: IssuedParams) {
  return useQuery({
    queryKey: [...KEY, "issued", params],
    queryFn: async () => {
      const { data } = await api().get("/reports/issued", { params: cleanQuery({ ...params }) });
      const box = (data && typeof data === "object" ? data : {}) as { items?: IssuedReport[]; total?: number };
      const items = Array.isArray(data) ? (data as IssuedReport[]) : Array.isArray(box.items) ? box.items : [];

      return { items, total: typeof box.total === "number" ? box.total : items.length };
    },
    placeholderData: keepPreviousData,
  });
}

export function useIssuedReport(idOrSerial: string | null) {
  return useQuery({
    queryKey: [...KEY, "issued", "one", idOrSerial],
    queryFn: async () => (await api().get<IssuedReport>(`/reports/issued/${encodeURIComponent(idOrSerial ?? "")}`)).data,
    enabled: Boolean(idOrSerial),
  });
}

export function useRevokeReport() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason: string }) =>
      (await api().post(`/reports/issued/${encodeURIComponent(id)}/actions/revoke`, { reason }, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

/*
 * GET /exports/<key>?certify=true: the file is
 * saved, the stamp comes back from the headers.
 */
export function useIssueReport() {
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (values: IssueValues) => {
      const result = await downloadFile(`/exports/${values.key}`, issueParams(values), `${values.key}.${values.format}`);

      return { fileName: result.fileName, stamp: stampFromHeaders(result.headers) };
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: [...KEY, "issued"] });
    },
  });
}
