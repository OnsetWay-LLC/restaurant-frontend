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
  listOf,
} from "./tax-engine-logic";

/*
 * ==========================================
 * TAX ENGINE — PERMISSIONS + REQUESTS
 * ==========================================
 *
 * ACC Output Tax addendum (GET
 * /accounting/tax-ledger/output) and T2 §5–§8
 * (templates, regimes, assignments, customs,
 * adjustments, return classes, special tax,
 * settings and period locks). Every write
 * refreshes ["accounting", "tax-return"] too —
 * the return reads all of these.
 */
export const TAXE = {
  ledgerView: "acc.trial-balance.view",
  templateView: "acc.tax-template.view",
  templateManage: "acc.tax-template.manage",
  customsView: "acc.tax-customs.view",
  customsManage: "acc.tax-customs.manage",
  adjustmentManage: "acc.tax-adjustment.manage",
  setupManage: "acc.tax-setup.manage",
  lockRelease: "acc.tax-lock.release",
} as const;

const BASE = "/accounting";

async function get<T>(path: string, params: Record<string, unknown> = {}): Promise<T> {
  return (await getApiClient().get<T>(`${BASE}${path}`, { params: cleanQuery(params) })).data;
}

async function send<T>(method: "post" | "put" | "patch" | "delete", path: string, body?: unknown): Promise<T> {
  const client = getApiClient();
  const url = `${BASE}${path}`;

  if (method === "delete") return (await client.delete<T>(url)).data;

  return (await client[method]<T>(url, body ?? {})).data;
}

function useTaxQuery<T>(key: readonly unknown[], fn: () => Promise<T>, enabled = true) {
  return useQuery({ queryKey: ["accounting", "tax-engine", ...key], queryFn: fn, enabled, placeholderData: keepPreviousData, retry: false });
}

function useTaxMutation<TVars, TResult>(fn: (vars: TVars) => Promise<TResult>) {
  const client = useQueryClient();

  return useMutation({
    mutationFn: fn,
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ["accounting", "tax-engine"] }),
        client.invalidateQueries({ queryKey: ["accounting", "tax-return"] }),
      ]);
    },
  });
}

// ---------- output tax ledger (ACC addendum §1) ----------
export interface TreatmentAmounts {
  taxable_base: string;
  zero_rated_amount: string;
  exempt_amount: string;
  unknown_amount: string;
  tax_amount: string;
  net_amount: string;
}

export interface OutputSummaryRow extends TreatmentAmounts {
  tax_treatment: string;
  tax_group_code: string | null;
  tax_rate: string | null;
  lines: number;
  documents: number;
}

export interface OutputDocumentLine extends TreatmentAmounts {
  tax_group_code: string | null;
  tax_treatment: string;
  tax_rate: string | null;
  exempted_by_decision?: boolean | null;
}

export interface OutputDocument {
  document_type: string;
  document_id: string;
  document_number: string;
  document_date: string;
  journal_entry_id: string | null;
  branch_id: string | null;
  party_name: string | null;
  net_amount: string;
  tax_amount: string;
  gl_tax: string | null;
  rounding: string | null;
  lines?: OutputDocumentLine[];
}

export interface OutputReconciliation {
  status: string;
  ledger_report_tax?: string | null;
  gl_output_vat?: string | null;
  difference?: string | null;
  documents_rounding?: string | null;
  other_gl_movements?: string | null;
  documents_without_gl?: number | null;
  gl_by_source?: { source_module: string; entry_type: string; amount: string }[];
  gl_net_sales?: string | null;
  ledger_report_net?: string | null;
}

export interface OutputLedger {
  book_branch_id: string | null;
  branch_id: string | null;
  from: string;
  to: string;
  summary: OutputSummaryRow[];
  by_rate: { rate: string; taxable_base: string; tax_amount: string }[];
  totals: TreatmentAmounts;
  by_document_type: { document_type: string; documents: number; net_amount: string; tax_amount: string }[];
  reconciliation: OutputReconciliation | null;
  documents: { items: OutputDocument[]; total: number; page: number; page_size: number };
}

export interface OutputParams {
  from: string;
  to: string;
  branch_id?: string;
  book_branch_id?: string;
  page?: number;
  page_size?: number;
}

export const useOutputLedger = (params: OutputParams, enabled = true) =>
  useTaxQuery(["output-ledger", params], () => get<OutputLedger>("/tax-ledger/output", { ...params, format: "json" }), enabled && Boolean(params.from && params.to));

export const downloadOutputLedger = (params: OutputParams) =>
  downloadFile(`${BASE}/tax-ledger/output`, { ...params, page: undefined, page_size: undefined, format: "csv" }, `output-tax-${params.from}-${params.to}.csv`);

// ---------- templates (T2 §5) ----------
export interface TemplateIssue {
  severity: "error" | "warning";
  code: string;
  box?: string | null;
  message: string;
}

export interface CellSpec {
  kind: string;
  source?: string;
  expr?: string;
  [key: string]: unknown;
}

export interface TemplateBox {
  key: string;
  section: string;
  sort_order?: number;
  label_ar: string;
  label_en: string;
  memo?: string | null;
  official_no?: string | null;
  verification?: string | null;
  value?: CellSpec | null;
  tax?: CellSpec | null;
  help_ar?: string | null;
  help_en?: string | null;
}

export interface TaxTemplate {
  id: string;
  code: string;
  version: number;
  status: string;
  regime_code?: string | null;
  country_code: string;
  tax_kind: string;
  name_ar: string;
  name_en: string;
  official_form_code?: string | null;
  period_months?: number | null;
  due_date_rule?: Record<string, unknown> | null;
  penalty_rule?: Record<string, unknown> | null;
  net_payable_expr?: string;
  carry_box?: string | null;
  checks?: { code: string; expr: string; message_ar: string; message_en: string; blocking: boolean }[];
  boxes?: TemplateBox[];
  in_use?: boolean;
  created_at?: string;
  activated_at?: string | null;
}

export interface AvailableTemplate {
  code: string;
  name_ar: string;
  name_en: string;
  country_code?: string | null;
  version?: number;
  official_form_code?: string | null;
  via?: string | null;
}

export const useTemplates = (params: { status?: string; country_code?: string; code?: string } = {}, enabled = true) =>
  useTaxQuery(["templates", params], async () => listOf<TaxTemplate>(await get<unknown>("/tax-templates", params)), enabled);

export const useTemplate = (id: string | undefined) =>
  useTaxQuery(["template", id], () => get<{ template: TaxTemplate; issues: TemplateIssue[] }>(`/tax-templates/${id}`), Boolean(id));

export const useAvailableTemplates = (params: { branch_id?: string; on?: string }, enabled = true) =>
  useTaxQuery(["templates-available", params], async () => listOf<AvailableTemplate>(await get<unknown>("/tax-templates/available", params)), enabled);

export const useCreateTemplate = () => useTaxMutation((body: Record<string, unknown>) => send<TaxTemplate>("post", "/tax-templates", body));

export const useUpdateTemplate = () => useTaxMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<TaxTemplate>("put", `/tax-templates/${id}`, body));

export const useDeleteTemplate = () => useTaxMutation((id: string) => send<unknown>("delete", `/tax-templates/${id}`));

export const useCloneTemplate = () => useTaxMutation(({ id, body }: { id: string; body: Record<string, string> }) => send<TaxTemplate>("post", `/tax-templates/${id}/actions/clone`, body));

export const useTemplateState = () => useTaxMutation(({ id, action }: { id: string; action: "activate" | "archive" }) => send<TaxTemplate>("post", `/tax-templates/${id}/actions/${action}`));

export interface ValidateResult {
  valid: boolean;
  issues: TemplateIssue[];
}

export const useValidateTemplate = () =>
  useMutation({ mutationFn: ({ id, body }: { id?: string; body?: Record<string, unknown> }) => send<ValidateResult>("post", id ? `/tax-templates/${id}/actions/validate` : "/tax-templates/actions/validate", body) });

export interface PreviewBox {
  key: string;
  label?: string;
  label_ar?: string;
  label_en?: string;
  official_no?: string | null;
  section?: string;
  value?: { amount: string | null; source: string } | null;
  tax?: { amount: string | null; source: string } | null;
}

export interface TemplatePreview {
  mode: "books" | "sample";
  issues: TemplateIssue[];
  result: { boxes: PreviewBox[]; net_payable: string; complete: boolean; warnings: { code: string; message: string }[]; missing?: string[] };
  facts?: Record<string, unknown>;
}

export const usePreviewTemplate = () =>
  useMutation({ mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => send<TemplatePreview>("post", `/tax-templates/${id}/actions/preview`, body) });

export interface TemplateAssignment {
  id: string;
  template_code: string;
  country_code: string | null;
  branch_id: string | null;
  effective_from: string;
  effective_to: string | null;
  note: string | null;
}

export const useAssignments = (enabled = true) => useTaxQuery(["assignments"], async () => listOf<TemplateAssignment>(await get<unknown>("/tax-template-assignments")), enabled);

export const useCreateAssignment = () => useTaxMutation((body: Record<string, unknown>) => send<TemplateAssignment>("post", "/tax-template-assignments", body));

export const useDeleteAssignment = () => useTaxMutation((id: string) => send<unknown>("delete", `/tax-template-assignments/${id}`));

// ---------- regimes (T2 §5) ----------
export interface TaxRate {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  treatment: string;
  rate_value: string;
  effective_from: string;
  effective_to: string | null;
  source?: string | null;
}

export interface TaxRegime {
  id: string;
  code: string;
  country_code: string;
  tax_kind: string;
  name_ar: string;
  name_en: string;
  tax_name_ar: string;
  tax_name_en: string;
  authority_ar?: string | null;
  authority_en?: string | null;
  notes?: string | null;
  rates?: TaxRate[];
}

export const useRegimes = (params: { country_code?: string; tax_kind?: string } = {}, enabled = true) =>
  useTaxQuery(["regimes", params], async () => listOf<TaxRegime>(await get<unknown>("/tax-regimes", params)), enabled);

export const useRegime = (id: string | null) => useTaxQuery(["regime", id], () => get<TaxRegime>(`/tax-regimes/${id}`), Boolean(id));

export const useSaveRegime = () =>
  useTaxMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<TaxRegime>("patch", `/tax-regimes/${id}`, body) : send<TaxRegime>("post", "/tax-regimes", body)));

export const useAddRate = () => useTaxMutation(({ regimeId, body }: { regimeId: string; body: Record<string, unknown> }) => send<TaxRate>("post", `/tax-regimes/${regimeId}/rates`, body));

export const useDeleteRate = () => useTaxMutation(({ regimeId, rateId }: { regimeId: string; rateId: string }) => send<unknown>("delete", `/tax-regimes/${regimeId}/rates/${rateId}`));

// ---------- adjustments (T2 §7) ----------
export interface TaxAdjustment {
  id: string;
  template_code: string;
  direction: string;
  adjustment_date: string;
  amount: string;
  reason: string;
  reference: string | null;
  book_branch_id: string | null;
  branch_id: string | null;
  status?: string;
  voided_at?: string | null;
  void_reason?: string | null;
}

export const useAdjustments = (params: Record<string, string | undefined>, enabled = true) =>
  useTaxQuery(["adjustments", params], async () => listOf<TaxAdjustment>(await get<unknown>("/tax-adjustments", params)), enabled);

export const useCreateAdjustment = () => useTaxMutation((body: Record<string, unknown>) => send<TaxAdjustment>("post", "/tax-adjustments", body));

export const useVoidAdjustment = () => useTaxMutation(({ id, reason }: { id: string; reason: string }) => send<TaxAdjustment>("post", `/tax-adjustments/${id}/actions/void`, { reason }));

// ---------- customs (T2 §6) ----------
export interface CustomsDeclaration {
  id: string;
  declaration_no: string;
  declaration_type: string;
  declaration_date: string;
  status: string;
  supplier_name?: string | null;
  customs_center?: string | null;
  tax_deferred?: boolean;
  total_value?: string | null;
  total_tax?: string | null;
}

export interface CustomsDetail {
  declaration: CustomsDeclaration & Record<string, unknown>;
  lines: Record<string, unknown>[];
  review: { status: string | null; reason: string | null } | null;
  totals: Record<string, string> | null;
}

export const useCustoms = (params: Record<string, string | undefined>, enabled = true) =>
  useTaxQuery(["customs", params], async () => listOf<CustomsDeclaration>(await get<unknown>("/tax-customs", params)), enabled);

export const useCustomsDetail = (id: string | null) => useTaxQuery(["customs-detail", id], () => get<CustomsDetail>(`/tax-customs/${id}`), Boolean(id));

export const useSaveCustoms = () =>
  useTaxMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<CustomsDetail>("put", `/tax-customs/${id}`, body) : send<CustomsDetail>("post", "/tax-customs", body)));

export const useDeleteCustoms = () => useTaxMutation((id: string) => send<unknown>("delete", `/tax-customs/${id}`));

export const useCustomsAction = () =>
  useTaxMutation(({ id, action, reason }: { id: string; action: "post" | "void"; reason?: string }) => send<CustomsDetail>("post", `/tax-customs/${id}/actions/${action}`, action === "void" ? { reason } : {}));

// ---------- return classes + special tax + settings (T2 §7) ----------
export interface ReturnClassRow {
  tax_group_code: string;
  tax_group_name?: string | null;
  treatment?: string | null;
  return_class: string | null;
  note?: string | null;
}

export const useReturnClasses = (enabled = true) => useTaxQuery(["return-classes"], async () => listOf<ReturnClassRow>(await get<unknown>("/tax-setup/return-classes")), enabled);

export const useSaveReturnClasses = () => useTaxMutation((items: { tax_group_code: string; return_class: string | null; note?: string }[]) => send<unknown>("put", "/tax-setup/return-classes", { items }));

export interface SpecialGroup {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  calc_method: string;
  unit?: string | null;
  rate_value?: string | null;
  effective_from?: string | null;
  country_code?: string | null;
  reference?: string | null;
  rates?: { rate_value: string; effective_from: string; reference?: string | null }[];
}

export const useSpecialGroups = (enabled = true) => useTaxQuery(["special-groups"], async () => listOf<SpecialGroup>(await get<unknown>("/tax-setup/special-groups")), enabled);

export const useSaveSpecialGroup = () =>
  useTaxMutation(({ id, body }: { id?: string; body: Record<string, unknown> }) => (id ? send<SpecialGroup>("patch", `/tax-setup/special-groups/${id}`, body) : send<SpecialGroup>("post", "/tax-setup/special-groups", body)));

export const useAddSpecialRate = () => useTaxMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => send<SpecialGroup>("post", `/tax-setup/special-groups/${id}/rates`, body));

export interface SpecialTagRow {
  item_id: string;
  item_name?: string | null;
  name?: string | null;
  special_group_id: string | null;
}

export const useSpecialTags = (params: { scope: string; special_group_id?: string; state?: string; q?: string; page?: number; page_size?: number }, enabled = true) =>
  useTaxQuery(["special-tags", params], async () => {
    const data = await get<unknown>("/tax-setup/special-tags", params);

    return { items: listOf<SpecialTagRow>(data), total: Number((data as { total?: number } | null)?.total ?? 0) };
  }, enabled);

export const useSetSpecialTags = () => useTaxMutation((body: { scope: string; item_ids: string[]; special_group_id: string | null }) => send<unknown>("put", "/tax-setup/special-tags", body));

export const useTaxSetupSettings = (enabled = true) => useTaxQuery(["setup-settings"], () => get<{ enforce_period_lock: boolean }>("/tax-setup/settings"), enabled);

export const useSaveTaxSetupSettings = () => useTaxMutation((body: { enforce_period_lock: boolean }) => send<{ enforce_period_lock: boolean }>("put", "/tax-setup/settings", body));

// ---------- locks (T2 §8) ----------
export interface TaxLock {
  id: string;
  template_code: string;
  period_from: string;
  period_to: string;
  return_id: string | null;
  locked_at: string;
  released_at: string | null;
  release_reason: string | null;
}

export const useLocks = (params: { book_branch_id?: string; state?: string }, enabled = true) =>
  useTaxQuery(["locks", params], async () => {
    const data = await get<{ items?: TaxLock[]; enforced?: boolean }>("/tax-filing/locks", params);

    return { items: listOf<TaxLock>(data), enforced: data?.enforced !== false };
  }, enabled);

export const useLockCheck = (params: { date: string; book_branch_id?: string }, enabled = true) =>
  useTaxQuery(["lock-check", params], () => get<{ locked: boolean; locks: TaxLock[] }>("/tax-filing/locks/check", params), enabled && Boolean(params.date));

export const useReleaseLock = () => useTaxMutation(({ id, reason }: { id: string; reason: string }) => send<TaxLock>("post", `/tax-filing/locks/${id}/actions/release`, { reason }));
