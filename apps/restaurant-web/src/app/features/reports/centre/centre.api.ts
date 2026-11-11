import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  cleanQuery,
  downloadFile,
  fileNameFromDisposition,
  type DownloadResult,
} from "../../../lib/file-download";

import {
  currentReportPaper,
} from "../../../lib/report-paper";

import {
  printHtml,
} from "../../pos/pos-print";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import type {
  DataEntity,
  ExportCatalogItem,
  FileFormat,
  ImportReport,
} from "./centre-logic";

import {
  isPdfResponse,
  withPrintPaper,
  type PrintOrientation,
  type PrintRequest,
} from "./print-logic";

import type {
  GlueSettings,
  NumberingSetting,
} from "./numbering-glue-logic";

/*
 * ==========================================
 * REPORTS CENTRE — REQUESTS
 * ==========================================
 *
 * Files are fetched with the session token and
 * saved as blobs (SYS §0). A PDF without a PDF
 * engine (503 PDF_ENGINE_UNAVAILABLE) is asked
 * again as the print-ready copy (T1 §1).
 */
const api = () => getApiClient();

const KEY = ["reports-centre"] as const;

export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const box = data && typeof data === "object" ? (data as { items?: unknown; rows?: unknown; data?: unknown }) : {};

  if (Array.isArray(box.items)) return box.items as T[];
  if (Array.isArray(box.rows)) return box.rows as T[];
  if (Array.isArray(box.data)) return box.data as T[];

  return [];
}

export function pagedOf<T>(data: unknown): { items: T[]; total: number } {
  const items = listOf<T>(data);
  const total = data && typeof data === "object" ? Number((data as { total?: unknown }).total) : Number.NaN;

  return { items, total: Number.isFinite(total) ? total : items.length };
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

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

function headersOf(raw: unknown): Record<string, string> {
  const headers: Record<string, string> = {};

  for (const [key, value] of Object.entries((raw ?? {}) as Record<string, unknown>)) {
    if (typeof value === "string") headers[key.toLowerCase()] = value;
  }

  return headers;
}

export interface FileResult extends DownloadResult {
  fallback: boolean;
}

/*
 * One request that answers with a file — GET or
 * POST. `pdf` without an engine is retried once
 * with allow_html_fallback=true.
 */
export async function fetchFile(
  method: "get" | "post",
  path: string,
  query: Record<string, unknown>,
  fallbackName: string,
  body?: unknown,
): Promise<FileResult> {
  const send = async (extra: Record<string, unknown>) => {
    const config = { params: cleanQuery({ ...query, ...extra }), responseType: "blob" as const, timeout: 180_000 };
    const response = method === "post" ? await api().post<Blob>(path, body ?? {}, config).catch(blobError) : await api().get<Blob>(path, config).catch(blobError);

    return response;
  };

  let fallback = false;
  let response;

  try {
    response = await send({});
  } catch (error) {
    if (query.format === "pdf" && toApiError(error).code === "PDF_ENGINE_UNAVAILABLE") {
      fallback = true;
      response = await send({ allow_html_fallback: true });
    } else {
      throw error;
    }
  }

  const headers = headersOf(response.headers);
  const fileName = fileNameFromDisposition(headers["content-disposition"], fallbackName);

  saveBlob(response.data, fileName);

  return { fileName, headers, fallback };
}

export { downloadFile };

async function upload<T>(path: string, fields: Record<string, string | boolean | undefined>, file: File): Promise<T> {
  const form = new FormData();

  form.append("file", file, file.name);

  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== "") form.append(key, String(value));
  }

  const { data } = await api().post<T>(path, form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 180_000 });

  return data;
}

function useCentreMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>, scope: readonly unknown[] = KEY) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: scope });
    },
  });
}

const idem = () => ({ headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } });

/*
 * ---------- catalogue + output (R1 §2–4, N3 §1, T1 §2) ----------
 */
export function useReportCatalog() {
  return useQuery({
    queryKey: [...KEY, "catalog"],
    queryFn: async () => (await api().get("/reports/catalog")).data as unknown,
    staleTime: 5 * 60_000,
  });
}

export interface OutputSettings {
  enabled_formats?: string[];
  pdf_html_fallback?: boolean;
}

export interface OutputCapabilities {
  formats?: string[];
  pdf_engine?: { active?: string | null; available?: boolean; pure_js_available?: boolean; font_source?: string | null } | null;
  [key: string]: unknown;
}

export function useOutputSettings(enabled = true) {
  return useQuery({
    queryKey: [...KEY, "output-settings"],
    queryFn: async () => ((await api().get<OutputSettings>("/reports/output/settings")).data ?? {}) as OutputSettings,
    enabled,
    staleTime: 5 * 60_000,
  });
}

export const useSaveOutputSettings = () =>
  useCentreMutation(async (body: OutputSettings) => (await api().put<OutputSettings>("/reports/output/settings", body)).data);

export function useOutputCapabilities(enabled = true) {
  return useQuery({
    queryKey: [...KEY, "capabilities"],
    queryFn: async () => ((await api().get<OutputCapabilities>("/reports/output/capabilities")).data ?? {}) as OutputCapabilities,
    enabled,
  });
}

export interface RunState {
  run_id?: string;
  status?: string;
  progress_pct?: number | null;
  error_code?: string | null;
  [key: string]: unknown;
}

export const startRun = async (code: string, params: Record<string, unknown>, lang: string) =>
  (await api().post<RunState>(`/reports/${encodeURIComponent(code)}/runs`, { params, mode: "auto", lang })).data;

export const getRun = async (id: string) => (await api().get<RunState>(`/reports/runs/${encodeURIComponent(id)}`)).data;

export const getRunResult = async (id: string) => (await api().get(`/reports/runs/${encodeURIComponent(id)}/result`, { params: { page: 1, limit: 500 } })).data as unknown;

export const cancelRun = async (id: string) => (await api().post(`/reports/runs/${encodeURIComponent(id)}/actions/cancel`, {})).data;

export function downloadReport(code: string, format: FileFormat, params: Record<string, unknown>, lang: string, orientation: string) {
  return fetchFile("post", `/reports/output/report/${encodeURIComponent(code)}`, { format, lang, orientation }, `${code}.${format}`, { params, lang, orientation });
}

/*
 * ---------- direct print (R1 §4) ----------
 *
 * The print endpoints answer ready HTML with
 * the letterhead. It is fetched with the
 * session token and printed here through a
 * hidden iframe, on the letterhead's paper and
 * the asked orientation (wins over any @page
 * the page sets). `autoprint` is never sent.
 * A real PDF (server PDF engine on) opens in a
 * new tab to print from there.
 */
export type PrintResult = "html" | "pdf";

async function printResponse(request: () => Promise<{ data: Blob; headers: unknown }>, orientation: PrintOrientation): Promise<PrintResult> {
  const response = await request().catch(blobError);
  const headers = headersOf(response.headers);

  if (isPdfResponse(headers["content-type"] ?? response.data.type)) {
    const url = URL.createObjectURL(response.data);

    // "noopener" would always answer null: drop the opener by hand instead
    const tab = window.open(url, "_blank");

    if (tab) tab.opener = null;
    else saveBlob(response.data, fileNameFromDisposition(headers["content-disposition"], "report.pdf"));

    setTimeout(() => URL.revokeObjectURL(url), 60_000);

    return "pdf";
  }

  const paper = await currentReportPaper();

  printHtml(withPrintPaper(await response.data.text(), paper, orientation));

  return "html";
}

const PRINT_CONFIG = { responseType: "blob" as const, timeout: 180_000 };

/*
 * A catalogue report with the current filters.
 */
export const printReport = (code: string, params: Record<string, unknown>, lang: string, orientation: PrintOrientation) =>
  printResponse(() => api().post<Blob>(`/reports/${encodeURIComponent(code)}/print`, { params, lang, orientation }, PRINT_CONFIG), orientation);

/*
 * A finished run, as shown.
 */
export const printRun = (runId: string, orientation: PrintOrientation) =>
  printResponse(() => api().get<Blob>(`/reports/runs/${encodeURIComponent(runId)}/print`, { ...PRINT_CONFIG, params: { orientation } }), orientation);

/*
 * Any list shown on screen.
 */
export const printTable = (body: PrintRequest) =>
  printResponse(() => api().post<Blob>("/reports/print", body, PRINT_CONFIG), body.orientation);

export function usePrintLog(page: number, limit: number) {
  return useQuery({
    queryKey: [...KEY, "print-log", page],
    queryFn: async () => pagedOf<Record<string, unknown>>((await api().get("/reports/exports", { params: { page, limit } })).data),
    placeholderData: keepPreviousData,
  });
}

/*
 * ---------- letterhead (R1 §5) ----------
 */
export interface BrandingRow {
  branch_id?: string | null;
  org_name?: string | null;
  org_name_ar?: string | null;
  address?: string | null;
  address_ar?: string | null;
  phone?: string | null;
  email?: string | null;
  tax_number?: string | null;
  footer_note?: string | null;
  copyright_text?: string | null;
  accent_color?: string | null;
  paper_size?: string | null;
  show_printed_by?: boolean;
  logo_url?: string | null;
  has_logo?: boolean;
}

export function useBranding() {
  return useQuery({
    queryKey: [...KEY, "branding"],
    queryFn: async () => {
      const data = (await api().get("/reports/branding")).data as unknown;
      const box = (data && typeof data === "object" ? data : {}) as { company?: BrandingRow; branches?: BrandingRow[] };
      const list = Array.isArray(data) ? (data as BrandingRow[]) : [];

      return {
        company: box.company ?? list.find((row) => !row.branch_id) ?? null,
        branches: Array.isArray(box.branches) ? box.branches : list.filter((row) => row.branch_id),
      };
    },
  });
}

export const useSaveBranding = () =>
  useCentreMutation(async (body: Record<string, unknown>) => (await api().put<BrandingRow>("/reports/branding", body)).data);

export const useUploadLogo = () =>
  useCentreMutation(async ({ file, branchId }: { file: File; branchId?: string | null }) => upload<BrandingRow>("/reports/branding/logo", { branch_id: branchId ?? undefined }, file));

/*
 * ---------- system exports (SYS §1) ----------
 */
export function useExportCatalog() {
  return useQuery({
    queryKey: [...KEY, "exports"],
    queryFn: async () => listOf<ExportCatalogItem>((await api().get("/exports")).data),
    staleTime: 10 * 60_000,
  });
}

/*
 * ---------- data import / export (R1 §7–8, N3 §3, T1 §4) ----------
 */
export function useDataEntities() {
  return useQuery({
    queryKey: [...KEY, "entities"],
    queryFn: async () => listOf<DataEntity>((await api().get("/data-io/entities", { params: { include_inactive: true } })).data),
  });
}

export const useToggleEntity = () =>
  useCentreMutation(async ({ key, active }: { key: string; active: boolean }) =>
    (await api().put(`/data-io/entities/${encodeURIComponent(key)}/active`, { is_active: active }, idem())).data);

export const importFile = (key: string, step: "validate" | "commit", file: File, onDuplicate: string, allOrNothing: boolean) =>
  upload<ImportReport>(`/data-io/entities/${encodeURIComponent(key)}/import/${step}`, { on_duplicate: onDuplicate, all_or_nothing: allOrNothing }, file);

export function useImportLog(page: number, limit: number) {
  return useQuery({
    queryKey: [...KEY, "imports", page],
    queryFn: async () => pagedOf<Record<string, unknown>>((await api().get("/data-io/imports", { params: { page, limit } })).data),
    placeholderData: keepPreviousData,
  });
}

export interface ExportJob {
  id: string;
  status?: string | null;
  is_full?: boolean;
  entity_keys?: string[] | null;
  format?: string | null;
  reason?: string | null;
  requested_by?: string | null;
  requested_by_name?: string | null;
  is_mine?: boolean;
  created_at?: string | null;
  approved_at?: string | null;
  expires_at?: string | null;
}

export function useExportJobs() {
  return useQuery({
    queryKey: [...KEY, "export-jobs"],
    queryFn: async () => listOf<ExportJob>((await api().get("/data-io/export-jobs")).data),
  });
}

export const useCreateExportJob = () =>
  useCentreMutation(async (body: Record<string, unknown>) => (await api().post<ExportJob>("/data-io/export-jobs", body)).data);

export const useExportJobAction = () =>
  useCentreMutation(async ({ id, action, note }: { id: string; action: "approve" | "reject" | "cancel"; note?: string }) =>
    (await api().post<ExportJob>(`/data-io/export-jobs/${encodeURIComponent(id)}/actions/${action}`, note ? { note } : {}, idem())).data);

/*
 * ---------- financial hub (R2 §2–3) ----------
 */
export function useHubJson<T>(path: string, params: Record<string, unknown>, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "hub", path, params],
    queryFn: async () => (await api().get<T>(path, { params: cleanQuery(params) })).data,
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useSalesHubList() {
  return useQuery({
    queryKey: [...KEY, "sales-hub"],
    queryFn: async () => listOf<{ slug: string; code?: string; title?: string; title_ar?: string; filters?: string[] }>((await api().get("/sales/report-hub")).data),
  });
}

/*
 * ---------- document numbering (R2 §5) ----------
 */
export function useNumberingSettings(year: number) {
  return useQuery({
    queryKey: [...KEY, "numbering", year],
    queryFn: async () => listOf<NumberingSetting>((await api().get("/document-numbering/settings", { params: { year } })).data),
  });
}

export function useNumberingHistory(docType: string | null) {
  return useQuery({
    queryKey: [...KEY, "numbering-history", docType],
    queryFn: async () => listOf<Record<string, unknown>>((await api().get(`/document-numbering/settings/${encodeURIComponent(docType ?? "")}/history`)).data),
    enabled: Boolean(docType),
  });
}

export const useSaveNumbering = () =>
  useCentreMutation(async ({ docType, body, year }: { docType: string; body: Record<string, unknown>; year?: number | null }) =>
    (await api().put<NumberingSetting>(`/document-numbering/settings/${encodeURIComponent(docType)}`, body, { ...idem(), ...(year ? { params: { year } } : {}) })).data);

/*
 * ---------- glue (Z1 §1–2) ----------
 */
export interface GlueStatus {
  numbering?: { wired_types?: { doc_type: string; wired?: boolean }[]; expected?: number };
  enforce_activation?: boolean;
  ratings_pending_sync?: number;
  cost_center_drift?: number;
  unpaid_drc_orders?: number;
  reservations_without_table?: number;
  kiosk_refunds_open?: number;
  tables_with_booking_next_4h?: number;
  rule_events?: { event?: string; count?: number; [key: string]: unknown }[];
}

export interface BranchCostCenter {
  branch_id: string;
  branch_code?: string | null;
  cost_center_id?: string | null;
  cost_center_code?: string | null;
  cost_center_name_ar?: string | null;
  cost_center_name_en?: string | null;
}

export function useGlueSettings() {
  return useQuery({
    queryKey: [...KEY, "glue", "settings"],
    queryFn: async () => ((await api().get<GlueSettings>("/glue/settings")).data ?? {}) as GlueSettings,
  });
}

export const useSaveGlueSettings = () =>
  useCentreMutation(async (body: Partial<GlueSettings>) => (await api().patch<GlueSettings>("/glue/settings", body, idem())).data);

export function useGlueStatus() {
  return useQuery({
    queryKey: [...KEY, "glue", "status"],
    queryFn: async () => ((await api().get<GlueStatus>("/glue/status")).data ?? {}) as GlueStatus,
  });
}

export function useBranchCostCenters() {
  return useQuery({
    queryKey: [...KEY, "glue", "branch-cost-centers"],
    queryFn: async () => listOf<BranchCostCenter>((await api().get("/glue/branch-cost-centers")).data),
  });
}

export interface CostCenterOption {
  id: string;
  code?: string | null;
  name_ar?: string | null;
  name_en?: string | null;
  branch_id?: string | null;
}

/*
 * The organisation's cost centers (N6 §3) — the
 * same ids N7 uses (Z1 §2 keeps them in sync).
 */
export function useCostCenterOptions(enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "glue", "cost-center-options"],
    queryFn: async () => listOf<CostCenterOption>((await api().get("/organization/cost-centers", { params: { status: "active" } })).data),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export const useSetBranchCostCenter = () =>
  useCentreMutation(async ({ branchId, costCenterId }: { branchId: string; costCenterId: string | null }) =>
    costCenterId
      ? (await api().put(`/glue/branch-cost-centers/${encodeURIComponent(branchId)}`, { cost_center_id: costCenterId }, idem())).data
      : (await api().delete(`/glue/branch-cost-centers/${encodeURIComponent(branchId)}`, idem())).data);

export const useResyncCostCenters = () =>
  useCentreMutation(async () => (await api().post<{ repaired?: number }>("/glue/cost-centers/resync", {}, idem())).data);
