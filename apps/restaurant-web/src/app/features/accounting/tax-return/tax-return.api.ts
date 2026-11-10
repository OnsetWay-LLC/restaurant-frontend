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
  downloadFile,
} from "../../../lib/file-download";

/*
 * ==========================================
 * INTERNAL TAX RETURN (Accounting v4.0 §14)
 * ==========================================
 *
 * JO_GST (general sales tax) / JO_SPECIAL.
 * Internal only: nothing is sent anywhere —
 * the accountant files on the portal and
 * records the notice number here. Every
 * answer carries official_filing: false and
 * a notice shown at the top.
 *
 *   GET  tax-returns/preview?form&from&to&book_branch_id&branch_id   trial-balance.view
 *   GET  tax-returns · tax-returns/:id                              trial-balance.view
 *   PUT  tax-returns/draft {form, from, to, book_branch_id?, manual_inputs}   period.update
 *   POST tax-returns/:id/actions/approve                            period.approve
 *   POST tax-returns/:id/actions/amend                              period.update
 *   POST tax-returns/:id/actions/record-filing {reference}          period.update
 *   GET  tax-input-reviews/pending?from&to                          trial-balance.view
 *   PUT  tax-input-reviews {items:[{document_type, document_id, status, reason?}]}  period.update
 *
 * Input tax counts only once its document is
 * marked eligible; until then the return
 * can't be complete.
 */
/*
 * T2 §0: `form` is now a template code (any
 * country). These two are the shipped Jordan
 * forms, offered when the server lists no
 * available template for the branch.
 */
export const TAX_FORMS = ["JO_GST", "JO_SPECIAL"] as const;

export type TaxForm = string;

export type BoxSource = "ledger" | "documents" | "prior_return" | "manual" | "defaulted" | "formula" | "needs_input";

export type BoxSection = "sales" | "purchases" | "totals" | "adjustments";

export interface BoxAmount {
  amount: string | null;
  source: BoxSource;
}

export interface BoxRate {
  rate: string;
  value: string;
  tax: string;
}

export interface TaxBox {
  key: string;
  label: string;
  label_ar?: string | null;
  label_en?: string | null;
  official_no?: string | null;
  verification?: "official_text" | "sample_return" | "user" | null;
  section: BoxSection;
  memo: string | null;
  value: BoxAmount | null;
  tax: BoxAmount | null;
  required_source: string | null;
  rates?: BoxRate[] | null;
}

export type ReturnStatus = "draft" | "approved" | "amended" | "superseded";

export interface TaxReturnRecord {
  id: string;
  form: TaxForm;
  status: ReturnStatus;
  from: string;
  to: string;
  book_branch_id: string | null;
  prepared_by: string | null;
  approved_by: string | null;
  approved_at: string | null;
  filing_reference: string | null;
  filed_at: string | null;
  amends_id: string | null;
  snapshot_hash: string | null;
  manual_inputs: ManualInputs;
  created_at: string;
}

export type ManualInputs = Record<string, { value?: string; tax?: string }>;

export interface OutputLedgerSummary {
  documents?: number | null;
  by_rate?: BoxRate[];
  zero_rated?: string | null;
  exempt?: string | null;
  unknown?: { value: string; tax: string; lines: number } | null;
  tax_on_non_taxable?: string | null;
  report_tax?: string | null;
  gl_output_vat?: string | null;
  difference?: string | null;
  documents_rounding?: string | null;
  other_gl_movements?: string | null;
  reconciliation_status?: string | null;
}

export interface TaxWarning {
  code: string;
  message: string;
  blocking?: boolean | null;
}

export interface TaxComputed {
  form_code: string;
  boxes: TaxBox[];
  net_payable: string;
  complete: boolean;
  warnings: TaxWarning[];
  missing?: string[];
  output_ledger?: OutputLedgerSummary | null;
}

export interface TemplateRef {
  code: string;
  version: number;
  name_ar: string;
  name_en: string;
  official_form_code: string | null;
  country_code: string | null;
}

export interface ReturnPayment {
  state: "unpaid" | "partial" | "paid" | "refund_due" | "nothing_due";
  net_payable: string;
  paid_amount: string;
  remaining: string;
  paid_on: string | null;
  payment_reference: string | null;
}

export interface LatePenalty {
  days_late: number;
  weeks_late: number;
  amount: string;
  rate_per_week: string;
  source?: string | null;
}

export interface TaxReturnView {
  return?: TaxReturnRecord;
  computed: TaxComputed;
  due_date_estimate: string;
  due_date?: string | null;
  template?: TemplateRef | null;
  payment?: ReturnPayment | null;
  late_penalty?: LatePenalty | null;
  official_filing: false;
  notice: string;
}

export interface PendingReview {
  document_type: "invoice" | "supplier_return" | "customs_declaration";
  document_id: string;
  document_number: string;
  document_date: string;
  supplier_name: string | null;
  taxable: string;
  tax: string;
}

export const BOX_SECTIONS: readonly BoxSection[] = ["sales", "purchases", "totals", "adjustments"];

/*
 * The boxes the accountant fills: ones the
 * system has no source for (needs_input) and
 * ones already typed (manual).
 */
export function isEditable(amount: BoxAmount | null): boolean {
  return Boolean(amount) && (amount!.source === "needs_input" || amount!.source === "manual");
}

/*
 * The typed values, ready for PUT draft: only
 * filled ones, as plain decimal strings.
 */
export function toManualInputs(values: ManualInputs): ManualInputs {
  const out: ManualInputs = {};

  for (const [key, entry] of Object.entries(values)) {
    const clean: { value?: string; tax?: string } = {};

    for (const field of ["value", "tax"] as const) {
      const raw = entry[field]?.trim().replace(",", ".");

      if (raw && /^-?\d+(\.\d{1,4})?$/.test(raw)) {
        clean[field] = raw;
      }
    }

    if (Object.keys(clean).length) {
      out[key] = clean;
    }
  }

  return out;
}

/*
 * What the screen allows with a return.
 */
export function returnActions(
  record: Pick<TaxReturnRecord, "status" | "prepared_by" | "filing_reference"> | null,
  computed: Pick<TaxComputed, "complete">,
  who: { me: string | null; canUpdate: boolean; canApprove: boolean; allowSelfApproval?: boolean },
) {
  const draft = !record || record.status === "draft";
  const approved = record?.status === "approved";
  const self = Boolean(who.me && record?.prepared_by === who.me) && !who.allowSelfApproval;

  return {
    save: draft && who.canUpdate,
    approve: Boolean(record) && draft && who.canApprove,
    approveBlocked: Boolean(record) && draft && who.canApprove && (!computed.complete || self),
    selfBlocked: self,
    recordFiling: approved && who.canUpdate && !record?.filing_reference,
    amend: approved && who.canUpdate,
  };
}

const keys = {
  preview: (params: object) => ["accounting", "tax-return", "preview", params] as const,
  list: (params: object) => ["accounting", "tax-return", "list", params] as const,
  detail: (id: string) => ["accounting", "tax-return", "detail", id] as const,
  pending: (params: object) => ["accounting", "tax-return", "pending", params] as const,
};

export interface ReturnParams {
  form: TaxForm;
  from: string;
  to: string;
  bookId: string | null;
  branchId?: string | null;
}

export function useTaxPreview(params: ReturnParams, enabled: boolean) {
  return useQuery({
    queryKey: keys.preview(params),
    queryFn: async () =>
      (await getApiClient().get<TaxReturnView>("/accounting/tax-returns/preview", { params: { form: params.form, from: params.from, to: params.to, book_branch_id: params.bookId ?? undefined, branch_id: params.branchId ?? undefined } })).data,
    enabled: enabled && Boolean(params.from && params.to),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/*
 * GET tax-returns takes no filters (§14.1 —
 * the server answers 400 to any extra
 * parameter): the saved returns of this
 * form and book are picked here. A return
 * with no book is the mother's.
 */
export function returnsOf(records: readonly TaxReturnRecord[], form: TaxForm, bookId: string | null, motherId: string | null): TaxReturnRecord[] {
  return records
    .filter((record) => record.form === form && (record.book_branch_id ?? motherId) === bookId)
    .sort((a, b) => b.from.localeCompare(a.from) || b.created_at.localeCompare(a.created_at));
}

export function useTaxReturns(params: { form: TaxForm; bookId: string | null; motherId: string | null }) {
  return useQuery({
    queryKey: keys.list({}),
    queryFn: async () => {
      const { data } = await getApiClient().get<{ items: TaxReturnRecord[] } | TaxReturnRecord[]>("/accounting/tax-returns");

      return Array.isArray(data) ? data : (data.items ?? []);
    },
    select: (records) => returnsOf(records, params.form, params.bookId, params.motherId),
  });
}

export function useTaxReturn(id: string | null) {
  return useQuery({
    queryKey: keys.detail(id ?? ""),
    queryFn: async () => (await getApiClient().get<TaxReturnView>(`/accounting/tax-returns/${id}`)).data,
    enabled: Boolean(id),
  });
}

export function usePendingReviews(params: { from: string; to: string }, enabled: boolean) {
  return useQuery({
    queryKey: keys.pending(params),
    queryFn: async () => {
      const { data } = await getApiClient().get<{ items: PendingReview[] } | PendingReview[]>("/accounting/tax-input-reviews/pending", { params });

      return Array.isArray(data) ? data : data.items;
    },
    enabled: enabled && Boolean(params.from && params.to),
  });
}

function useRefresh() {
  const client = useQueryClient();

  return () => client.invalidateQueries({ queryKey: ["accounting", "tax-return"] });
}

export function useSaveDraft() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: async (body: { form: TaxForm; from: string; to: string; book_branch_id?: string; manual_inputs: ManualInputs }) =>
      (await getApiClient().put<TaxReturnView>("/accounting/tax-returns/draft", body)).data,
    onSuccess: refresh,
  });
}

export type ReturnAction = "approve" | "amend" | "record-filing" | "record-payment" | "refresh-template";

export function useReturnAction() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: async ({ id, action, reference, payment }: { id: string; action: ReturnAction; reference?: string; payment?: { amount: string; paid_on: string; reference?: string } }) =>
      (await getApiClient().post<TaxReturnView>(`/accounting/tax-returns/${id}/actions/${action}`, action === "record-filing" ? { reference } : action === "record-payment" ? payment : undefined)).data,
    onSuccess: refresh,
  });
}

export function useReviewInputs() {
  const refresh = useRefresh();

  return useMutation({
    mutationFn: async (items: { document_type: string; document_id: string; status: "eligible" | "not_eligible"; reason?: string }[]) =>
      (await getApiClient().put("/accounting/tax-input-reviews", { items })).data,
    onSuccess: refresh,
  });
}

/*
 * ==========================================
 * T2 §3–§4 — OUTPUT, EVENTS, CHAIN, DIFF,
 * RECONCILIATION, CALENDAR
 * ==========================================
 */
export interface ReturnEvent {
  event: string;
  actor: string | null;
  occurred_at: string;
  details?: Record<string, unknown> | null;
}

export interface ChainItem {
  id: string;
  return_type: string;
  status: ReturnStatus;
  amends_id: string | null;
  net_payable: string;
  snapshot_hash: string | null;
  filing_reference: string | null;
}

export interface ReturnDiff {
  changes: { box: string; label_en: string; label_ar: string; column: "value" | "tax"; before: string | null; after: string | null; delta: string }[];
  net_payable: { before: string; after: string; delta: string };
}

export interface ReconRow {
  key: "output_tax" | "input_tax" | "net_sales" | "net_for_period";
  label_ar: string;
  label_en: string;
  ledger: string | null;
  return: string | null;
  difference: string | null;
  status: "matched" | "differs";
  note_en?: string | null;
}

export interface FilingReconciliation {
  rows: ReconRow[];
  basis: "snapshot" | "live";
  complete: boolean;
  warnings: TaxWarning[];
}

export interface CalendarPeriod {
  from: string;
  to: string;
  due_date: string;
  state: string;
  return_id: string | null;
  net_payable: string | null;
  days_to_due: number | null;
  overdue: boolean;
  late_penalty?: LatePenalty | null;
}

export interface FilingCalendar {
  year: number;
  period_months: number;
  periods: CalendarPeriod[];
}

function listItems<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  return (data as { items?: T[] } | null)?.items ?? [];
}

export function useReturnEvents(id: string | null) {
  return useQuery({
    queryKey: ["accounting", "tax-return", "events", id],
    queryFn: async () => listItems<ReturnEvent>((await getApiClient().get(`/accounting/tax-returns/${id}/events`)).data),
    enabled: Boolean(id),
  });
}

export function useReturnChain(id: string | null) {
  return useQuery({
    queryKey: ["accounting", "tax-return", "chain", id],
    queryFn: async () => listItems<ChainItem>((await getApiClient().get(`/accounting/tax-returns/${id}/chain`)).data),
    enabled: Boolean(id),
  });
}

export function useReturnDiff(id: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["accounting", "tax-return", "diff", id],
    queryFn: async () => (await getApiClient().get<ReturnDiff>(`/accounting/tax-returns/${id}/diff`)).data,
    enabled: enabled && Boolean(id),
    retry: false,
  });
}

export function useFilingReconciliation(params: { form: string; from: string; to: string; bookId: string | null; branchId?: string | null }, enabled: boolean) {
  return useQuery({
    queryKey: ["accounting", "tax-return", "reconciliation", params],
    queryFn: async () =>
      (
        await getApiClient().get<FilingReconciliation>("/accounting/tax-filing/reconciliation", {
          params: { form: params.form, from: params.from, to: params.to, book_branch_id: params.bookId ?? undefined, branch_id: params.branchId ?? undefined },
        })
      ).data,
    enabled: enabled && Boolean(params.from && params.to && params.form),
    retry: false,
  });
}

export function useFilingCalendar(params: { year: number; templateCode: string; bookId: string | null }, enabled: boolean) {
  return useQuery({
    queryKey: ["accounting", "tax-return", "calendar", params],
    queryFn: async () =>
      (await getApiClient().get<FilingCalendar>("/accounting/tax-filing/calendar", { params: { year: params.year, template_code: params.templateCode, book_branch_id: params.bookId ?? undefined } })).data,
    enabled: enabled && Boolean(params.templateCode),
    retry: false,
  });
}

export function downloadReturnOutput(id: string, options: { format: string; lang: string; detail: "form" | "full" }) {
  return downloadFile(`/accounting/tax-returns/${id}/output`, { format: options.format, lang: options.lang, detail: options.detail, allow_html_fallback: true }, `tax-return.${options.format}`);
}
