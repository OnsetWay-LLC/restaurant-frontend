import {
  getApiClient,
} from "@onsetway/api-client";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  z,
} from "zod";

import {
  apiGet,
  apiSend,
  DECIMAL,
  toNumber,
  usePurMutation,
  usePurQuery,
  type Page,
} from "../pur-api";

import {
  lineSchema,
  linesBody,
  optionalDay,
  type DocEvent,
  type RfqStatus,
} from "./doc-common";

/*
 * ==========================================
 * QUOTATION REQUESTS (PUR v1.1 §5)
 * ==========================================
 *
 * draft → sent (an email with a personal link
 * to each supplier) → quoted →
 * partially_awarded → awarded; cancelled.
 *
 * Award the whole of one quote, or line by
 * line: each winning supplier gets a draft
 * order. A dearer choice above the setting
 * needs a justification.
 */
export type EmailStatus = "not_sent" | "sent" | "failed" | "viewed" | "responded" | "no_response";

export const RFQ_EMAIL_ERRORS = ["SUPPLIER_EMAIL_MISSING", "RFQ_BASE_URL_NOT_CONFIGURED", "EMAIL_DELIVERY_FAILED"] as const;

/*
 * The text key for a failed email: a known
 * reason, else "other" (the code is shown).
 */
export function emailErrorKey(code: string | null | undefined): string | null {
  if (!code) return null;

  return (RFQ_EMAIL_ERRORS as readonly string[]).includes(code) ? `rfqs.emailError.${code}` : "rfqs.emailError.other";
}

export interface RfqSupplier {
  supplier_id: string;
  name: string;
  has_quote: boolean;
  email_to: string | null;
  email_status: EmailStatus;

  /*
   * Why the email failed (only when failed;
   * cleared after a send that works).
   */
  email_error?: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  responded_at: string | null;
  attachments?: RfqAttachment[];
  quote_mode?: QuoteMode | null;
  total_amount?: string | null;
}

export interface RfqLine {
  id: string;
  line_no: number;
  item_id: string;
  qty: string;
  uom_id: string;
  notes: string | null;
  item_name: string | null;
  uom_code: string | null;
  uom_symbol: string | null;
}

export interface RfqQuoteLine {
  id: string;
  rfq_line_id: string;
  unit_price: string;
  tax_group_code: string;
  lead_time_days: number | null;
  award_status: "pending" | "awarded" | "not_awarded";
  award_note: string | null;
  awarded_order_id: string | null;
}

export interface RfqQuote {
  id: string;
  supplier_id: string;
  supplier_name: string;
  valid_until: string | null;
  payment_terms_days: number | null;
  notes: string | null;
  subtotal: string;
  received_at: string;
  lines: RfqQuoteLine[];
  quote_mode?: QuoteMode | null;
  total_amount?: string | null;
}

/*
 * 2026-11-16: a supplier may answer with
 * prices, a file, or both.
 */
export type QuoteMode = "lines" | "file" | "both";

export interface RfqAttachment {
  id: string;
  file_name: string;
  size_bytes: number;
  content_type: string;
  uploaded_at: string;
}

export const ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_MAX_FILES = 5;
export const ATTACHMENT_ACCEPT = ".pdf,.jpg,.jpeg,.png,.xlsx,.xls,.csv,.docx";
const ATTACHMENT_EXTENSIONS = ["pdf", "jpg", "jpeg", "png", "xlsx", "xls", "csv", "docx"];

/*
 * Checked before sending (the server checks
 * the real content again).
 */
export function attachmentProblem(file: { name: string; size: number }, count: number): "type" | "size" | "limit" | null {
  if (count >= ATTACHMENT_MAX_FILES) return "limit";

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (!ATTACHMENT_EXTENSIONS.includes(extension)) return "type";

  return file.size > ATTACHMENT_MAX_BYTES ? "size" : null;
}

export interface RfqListItem {
  id: string;
  rfq_number: string;
  warehouse_id: string;
  status: RfqStatus;
  deadline: string | null;
  source_request_id: string | null;
  notes: string | null;
  awarded_order_id: string | null;
  awarded_order_number: string | null;
  cancel_reason: string | null;
  warehouse_name: string | null;
  supplier_count: number;
  quote_count: number;
}

export interface Rfq extends RfqListItem {
  suppliers: RfqSupplier[];
  lines: RfqLine[];
  quotes: RfqQuote[];
  events?: DocEvent[];
}

export interface RfqComparison {
  lines: {
    rfq_line_id: string;
    item_name: string | null;
    uom_code: string | null;
    qty: string;
    offers: { supplier_id: string; unit_price: string; line_net: string; tax_group_code: string; lead_time_days: number | null; is_lowest: boolean }[];
    lowest_supplier_id: string | null;
  }[];
  suppliers: { supplier_id: string; quote_id: string; supplier_name: string; valid_until: string | null; payment_terms_days: number | null; subtotal: string; lines_quoted: number; covers_all_lines: boolean; expired: boolean }[];
  recommended_quote_id: string | null;
}

export const rfqSchema = z.object({
  warehouse_id: z.string().min(1, "docs.errors.warehouse"),
  deadline: optionalDay,
  notes: z.string().trim().max(500, "docs.errors.tooLong"),
  supplier_ids: z.array(z.string()).min(1, "docs.errors.noSuppliers").max(30, "docs.errors.tooManySuppliers"),
  lines: z.array(lineSchema).min(1, "docs.errors.noLines").max(300, "docs.errors.tooManyLines"),
});

export type RfqValues = z.infer<typeof rfqSchema>;

export function rfqBody(values: RfqValues, sourceRequestId?: string | null, editing = false) {
  return {
    warehouse_id: values.warehouse_id,
    ...(values.deadline ? { deadline: values.deadline } : editing ? { deadline: null } : {}),
    ...(values.notes ? { notes: values.notes } : editing ? { notes: null } : {}),
    ...(sourceRequestId && !editing ? { source_request_id: sourceRequestId } : {}),
    supplier_ids: values.supplier_ids,
    lines: linesBody(values.lines),
  };
}

export type RfqAction = "edit" | "send" | "quote" | "award" | "cancel";

export function rfqActions(status: RfqStatus, canManage: boolean): RfqAction[] {
  if (!canManage) return [];

  const out: RfqAction[] = [];

  if (status === "draft") out.push("edit", "send");
  if (status === "sent" || status === "quoted") out.push("quote");
  if (status === "quoted" || status === "partially_awarded") out.push("award");
  if (status === "draft" || status === "sent" || status === "quoted") out.push("cancel");

  return out;
}

export interface QuoteLineValues {
  rfq_line_id: string;
  unit_price: string;
  tax_group_code: string;
  lead_time_days: string;
}

export interface QuoteValues {
  supplier_id?: string;
  valid_until: string;
  payment_terms_days: string;
  notes: string;
  lines: QuoteLineValues[];
  total_amount?: string;
}

/*
 * A supplier quotes the lines it can: empty
 * rows stay out. Each quoted line needs a price
 * and a tax group (§5.8). null = not sendable.
 */
/*
 * taxOptional: the supplier's public page
 * doesn't ask for a tax group (the restaurant
 * knows its items' tax); it's left out when
 * empty.
 */
export function quoteBody(values: QuoteValues, options: { taxOptional?: boolean; hasFiles?: boolean } = {}): Record<string, unknown> | null {
  const lines = [];

  for (const line of values.lines) {
    if (!line.unit_price.trim()) continue;
    if (!DECIMAL.test(line.unit_price.trim()) || (!line.tax_group_code && !options.taxOptional)) return null;
    if (line.lead_time_days && !(/^\d+$/.test(line.lead_time_days) && Number(line.lead_time_days) <= 365)) return null;

    lines.push({
      rfq_line_id: line.rfq_line_id,
      unit_price: toNumber(line.unit_price),
      ...(line.tax_group_code ? { tax_group_code: line.tax_group_code } : {}),
      ...(line.lead_time_days ? { lead_time_days: Number(line.lead_time_days) } : {}),
    });
  }

  /*
   * No prices is fine when a file is attached
   * (2026-11-16): the restaurant enters them
   * from the file.
   */
  if (!lines.length && !options.hasFiles) return null;
  if (values.total_amount?.trim() && !DECIMAL.test(values.total_amount.trim())) return null;
  if (values.payment_terms_days && !(/^\d+$/.test(values.payment_terms_days) && Number(values.payment_terms_days) <= 365)) return null;

  return {
    ...(values.supplier_id ? { supplier_id: values.supplier_id } : {}),
    ...(values.valid_until ? { valid_until: values.valid_until } : {}),
    ...(values.payment_terms_days ? { payment_terms_days: Number(values.payment_terms_days) } : {}),
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    ...(values.total_amount?.trim() ? { total_amount: toNumber(values.total_amount) } : {}),
    ...(lines.length ? { lines } : {}),
  };
}

/*
 * Lines not yet decided, the only ones that can
 * still be awarded (LINE_ALREADY_DECIDED).
 */
export function undecidedLines(rfq: Pick<Rfq, "lines" | "quotes">): RfqLine[] {
  const decided = new Set(rfq.quotes.flatMap((quote) => quote.lines.filter((line) => line.award_status !== "pending").map((line) => line.rfq_line_id)));

  return rfq.lines.filter((line) => !decided.has(line.id));
}

export function awardLinesBody(picks: Record<string, string>, declined: Record<string, string>, justification: string): Record<string, unknown> | null {
  const awards = Object.entries(picks).filter(([, quoteId]) => quoteId).map(([rfq_line_id, quote_id]) => ({ rfq_line_id, quote_id }));
  const not_awarded = Object.entries(declined).filter(([id, note]) => note.trim() && !picks[id]).map(([rfq_line_id, note]) => ({ rfq_line_id, note: note.trim() }));

  if (!awards.length && !not_awarded.length) return null;

  return {
    ...(awards.length ? { awards } : {}),
    ...(not_awarded.length ? { not_awarded } : {}),
    ...(justification.trim() ? { justification: justification.trim() } : {}),
  };
}

// ---------- hooks ----------
const BASE = "/purchasing/rfqs";

export function useRfqs(filters: { status?: string; search?: string; page: number; limit: number }) {
  return usePurQuery(["rfqs", filters], () => apiGet<Page<RfqListItem>>(BASE, { ...filters }));
}

export function useRfq(id: string) {
  return usePurQuery(["rfqs", "one", id], () => apiGet<Rfq>(`${BASE}/${id}`), Boolean(id));
}

export function useRfqComparison(id: string, enabled: boolean) {
  return usePurQuery(["rfqs", "comparison", id], () => apiGet<RfqComparison>(`${BASE}/${id}/comparison`), enabled);
}

export function useSaveRfq() {
  return usePurMutation(({ id, body }: { id?: string; body: ReturnType<typeof rfqBody> }) =>
    id ? apiSend<Rfq>("patch", `${BASE}/${id}`, body) : apiSend<Rfq>("post", BASE, body),
  );
}

export function useRfqAction() {
  return usePurMutation(({ id, action, reason }: { id: string; action: "send" | "cancel"; reason?: string }) => apiSend<Rfq>("post", `${BASE}/${id}/actions/${action}`, reason ? { reason } : undefined));
}

export function useResendRfq() {
  return usePurMutation(({ id, supplierId }: { id: string; supplierId: string }) => apiSend<Rfq>("post", `${BASE}/${id}/suppliers/${supplierId}/actions/resend`));
}

export function useRecordQuote() {
  return usePurMutation(({ id, body }: { id: string; body: Record<string, unknown> }) => apiSend<Rfq>("post", `${BASE}/${id}/quotes`, body));
}

export function useAwardQuote() {
  return usePurMutation(({ id, quoteId }: { id: string; quoteId: string }) => apiSend<{ order_id: string; po_number: string }>("post", `${BASE}/${id}/award`, { quote_id: quoteId }));
}

export function useAwardLines() {
  return usePurMutation(({ id, body }: { id: string; body: Record<string, unknown> }) =>
    apiSend<{ orders: { order_id: string; po_number: string; supplier_id: string }[] }>("post", `${BASE}/${id}/award-lines`, body),
  );
}

// ---------- the supplier's public page (§5.12, the token is the key) ----------
export interface PublicRfq {
  restaurant_name: string;
  rfq_number: string;
  deadline: string | null;
  notes: string | null;
  open: boolean;
  supplier_name: string;

  /*
   * Asked from the backend: the language the
   * email was sent in, and the tax groups the
   * supplier may pick (the signed-in list
   * can't be read without a session).
   */
  language?: string | null;
  tax_groups?: { code: string; name?: string | null; name_ar?: string | null; name_en?: string | null }[] | null;
  lines: { rfq_line_id: string; line_no: number; item_name: string; qty: string; uom_symbol: string | null; notes: string | null }[];
  my_attachments?: RfqAttachment[];
  my_quote?: {
    quote_mode?: QuoteMode | null;
    total_amount?: string | null;
    valid_until: string | null;
    payment_terms_days: number | null;
    notes: string | null;
    lines: { rfq_line_id: string; unit_price: string; tax_group_code: string; lead_time_days: number | null }[];
  } | null;
}

export function usePublicRfq(token: string) {
  return useQuery({ queryKey: ["public-rfq", token], queryFn: () => apiGet<PublicRfq>(`/public/rfq-responses/${token}`), retry: false });
}

export function useUploadRfqFile(token: string) {
  return usePurMutation((file: File) => {
    const form = new FormData();

    form.append("file", file, file.name);

    /*
     * The client defaults to JSON, which drops
     * the file (FILE_REQUIRED): say multipart.
     */
    return apiSend<RfqAttachment>("post", `/public/rfq-responses/${token}/attachments`, form, { "Content-Type": "multipart/form-data" });
  });
}

export function useDeleteRfqFile(token: string) {
  return usePurMutation((id: string) => apiSend<{ ok: boolean }>("delete", `/public/rfq-responses/${token}/attachments/${id}`));
}

/*
 * Staff download: the file comes with the
 * session, so fetch it and save the blob.
 */
export async function downloadRfqFile(rfqId: string, file: RfqAttachment): Promise<void> {
  const { data } = await getApiClient().get<Blob>(`/purchasing/rfqs/${rfqId}/attachments/${file.id}/download`, { responseType: "blob" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");

  link.href = url;
  link.download = file.file_name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function useAnswerPublicRfq(token: string) {
  return usePurMutation((body: Record<string, unknown>) => apiSend<{ ok: boolean }>("post", `/public/rfq-responses/${token}`, body));
}
