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
} from "../../../lib/file-download";

import {
  createIdempotencyKey,
  IDEMPOTENCY_HEADER,
} from "../../../lib/idempotency";

import type {
  EinAttempt,
  EinDocument,
  EinDocumentDetail,
  EinSourceType,
  EinSummary,
} from "./ein-documents";

import {
  qrStillMoving,
  saleQrOf,
  type SaleQr,
} from "./sale-einvoice";

import type {
  ComplianceResult,
  EinCountry,
  EinSettings,
  TestResult,
} from "./ein-settings";

/*
 * ==========================================
 * E-INVOICING API (EIN v1.0)
 * ==========================================
 *
 * Countries, settings, Saudi onboarding,
 * documents and the summary. Everything under
 * ["einvoicing", …] so writes refresh it all.
 */
const api = () => getApiClient();

const KEY = ["einvoicing"] as const;

function itemsOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const items = data && typeof data === "object" ? (data as { items?: unknown }).items : null;

  return Array.isArray(items) ? (items as T[]) : [];
}

function useEinWrite<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: KEY });
    },
  });
}

// ---------- §2 countries ----------
export function useEinCountries(enabled = true) {
  return useQuery({
    queryKey: [...KEY, "countries"],
    queryFn: async () => itemsOf<EinCountry>((await api().get("/einvoicing/countries")).data),
    enabled,
  });
}

/*
 * One country (X4 addendum): adds `endpoints`
 * with the address in use. A failure only hides
 * that line, the settings form still works.
 */
export function useEinCountry(code: string | undefined) {
  return useQuery({
    queryKey: [...KEY, "country", code],
    queryFn: async () => (await api().get<EinCountry>(`/einvoicing/countries/${code}`)).data,
    enabled: Boolean(code),
    retry: false,
  });
}

// ---------- §3 settings ----------
export function useEinSettings(code: string | undefined) {
  return useQuery({
    queryKey: [...KEY, "settings", code],
    queryFn: async () => (await api().get<EinSettings>(`/einvoicing/settings/${code}`)).data,
    enabled: Boolean(code),
  });
}

export function useSaveEinSettings(code: string) {
  return useEinWrite(async (body: Record<string, unknown>) => (await api().put<EinSettings>(`/einvoicing/settings/${code}`, body)).data);
}

export function useTestConnection(code: string) {
  return useMutation({
    mutationFn: async () => (await api().post<TestResult>(`/einvoicing/settings/${code}/actions/test-connection`, {})).data,
  });
}

// ---------- §3.6 Saudi onboarding ----------
export interface CsrResult {
  csr_pem?: string;
  csr_base64?: string;
  egs_serial?: string | null;
  common_name?: string | null;
  curve?: string | null;
  template_name?: string | null;
  private_key_stored?: boolean;
  next_step?: string | null;
}

export interface CsidResult {
  request_id?: string | null;
  disposition_message?: string | null;
  certificate_subject?: string | null;
  certificate_valid_to?: string | null;
  next_step?: string | null;
}

const SA = "/einvoicing/settings/SA/actions";

export const useGenerateCsr = () => useEinWrite(async (force: boolean) => (await api().post<CsrResult>(`${SA}/generate-csr`, force ? { force: true } : {})).data);

export const useComplianceCsid = () => useEinWrite(async (otp: string) => (await api().post<CsidResult>(`${SA}/compliance-csid`, { otp: otp.trim() })).data);

export const useComplianceChecks = () => useEinWrite(async () => (await api().post<ComplianceResult & { next_step?: string | null }>(`${SA}/run-compliance-checks`, {})).data);

export const useProductionCsid = () => useEinWrite(async () => (await api().post<CsidResult>(`${SA}/production-csid`, {})).data);

// ---------- §4 documents ----------
export interface DocumentParams {
  status?: string;
  country_code?: string;
  branch_id?: string;
  source_type?: string;
  document_kind?: string;
  local_number?: string;
  from?: string;
  to?: string;
  limit: number;
  offset: number;
}

export function useEinDocuments(params: DocumentParams) {
  return useQuery({
    queryKey: [...KEY, "documents", params],
    queryFn: async () => {
      const { data } = await api().get("/einvoicing/documents", { params: cleanQuery({ ...params }) });
      const box = (data && typeof data === "object" ? data : {}) as { total?: number };

      return { items: itemsOf<EinDocument>(data), total: typeof box.total === "number" ? box.total : null };
    },
    placeholderData: keepPreviousData,
  });
}

export function useEinDocument(id: string | undefined) {
  return useQuery({
    queryKey: [...KEY, "document", id],
    queryFn: async () => (await api().get<EinDocumentDetail>(`/einvoicing/documents/${id}`)).data,
    enabled: Boolean(id),
  });
}

export function useEinAttempts(id: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "document", id, "attempts"],
    queryFn: async () => itemsOf<EinAttempt>((await api().get(`/einvoicing/documents/${id}/attempts`)).data),
    enabled: Boolean(id) && enabled,
  });
}

export const useDocumentAction = () =>
  useEinWrite(async ({ id, action, reason }: { id: string; action: "retry" | "resubmit" | "cancel" | "report-original"; reason?: string }) =>
    (await api().post<EinDocument>(`/einvoicing/documents/${id}/actions/${action}`, action === "cancel" ? { reason: reason?.trim() } : {})).data);

/*
 * §4.5 submit-for: for a sale the queue missed.
 * Meant for buttons on the sale's own screen
 * (POS / sales invoice), which know its id.
 */
export const useSubmitFor = () =>
  useEinWrite(async (body: { source_type: EinSourceType; source_id: string }) => (await api().post<EinDocument>("/einvoicing/documents/actions/submit-for", body)).data);

/*
 * §7 GET /qr: a sale's QR and its document (no
 * error for the country). Asked again every
 * 10 s while the QR is a placeholder on its way
 * (about two minutes at most).
 */
export function useSaleQr(sourceType: EinSourceType, sourceId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [...KEY, "sale-qr", sourceType, sourceId],
    queryFn: async () => saleQrOf((await api().get<SaleQr>("/einvoicing/qr", { params: { source_type: sourceType, source_id: sourceId } })).data),
    enabled: Boolean(sourceId) && enabled,
    retry: false,
    refetchInterval: (query) => (qrStillMoving(query.state.data) && query.state.dataUpdateCount <= 12 ? 10_000 : false),
  });
}

/*
 * W6 §1.3: archive one accepted document now.
 */
export const useArchiveDocument = () =>
  useEinWrite(async (id: string) => (await api().post<unknown>(`/einvoicing/documents/${id}/actions/archive`, {}, { headers: { [IDEMPOTENCY_HEADER]: createIdempotencyKey() } })).data);

export const useRunQueue = () =>
  useEinWrite(async () => (await api().post<{ processed?: number; polled?: number; swept?: number }>("/einvoicing/documents/actions/run-queue", {})).data);

// ---------- §5 summary ----------
export function useEinSummary(params: { branch_id?: string; from?: string; to?: string }, enabled: boolean) {
  return useQuery({
    queryKey: [...KEY, "summary", params],
    queryFn: async () => (await api().get<EinSummary>("/einvoicing/reports/summary", { params: cleanQuery({ ...params }) })).data,
    enabled,
    placeholderData: keepPreviousData,
  });
}
