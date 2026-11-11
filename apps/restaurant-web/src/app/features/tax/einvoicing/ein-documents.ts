import type {
  DocumentRejection,
} from "./einvoicing-logic";

/*
 * ==========================================
 * E-INVOICING DOCUMENTS — PURE LOGIC (EIN §4–§5)
 * ==========================================
 *
 * Documents sent (or waiting to be sent) to the
 * tax authority: statuses, which buttons each
 * status offers, list filters and where the
 * sale behind a document lives in the app.
 */
export const EIN_DOC = {
  settingsView: "ein.settings.view",
  settingsConfigure: "ein.settings.configure",
  view: "ein.document.view",
  submit: "ein.document.submit",
  retry: "ein.document.retry",
  cancel: "ein.document.cancel",
  reportView: "ein.report.view",
} as const;

export const EIN_STATUSES = ["draft", "pending", "submitted", "accepted", "rejected", "failed", "cancelled"] as const;

export type EinStatus = (typeof EIN_STATUSES)[number];

export const EIN_SOURCE_TYPES = ["pos_invoice", "pos_refund", "sal_invoice", "sal_credit_note", "sal_invoice_void"] as const;

export type EinSourceType = (typeof EIN_SOURCE_TYPES)[number];

export const EIN_KINDS = ["invoice", "credit_note"] as const;

export type EinKind = (typeof EIN_KINDS)[number];

export interface EinDocument {
  id: string;
  source_type: EinSourceType | string;
  source_id: string;
  branch_id: string | null;
  country_code: string | null;
  document_kind: EinKind | string;
  local_number: string | null;
  uuid?: string | null;
  icv?: number | string | null;
  status: EinStatus | string;
  submission_attempts?: number | null;
  auto_attempts?: number | null;
  next_attempt_at?: string | null;
  last_error_code?: string | null;
  last_error_message?: string | null;
  authority_reference?: string | null;
  qr_payload?: string | null;
  qr_is_final?: boolean | null;
  currency_code?: string | null;
  net_amount?: string | null;
  tax_amount?: string | null;
  total_amount?: string | null;
  ref_document_id?: string | null;
  document_hash?: string | null;
  deadline_at?: string | null;
  submitted_at?: string | null;
  accepted_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  // W6 §1.2 (additive): the classified rejection
  rejection?: DocumentRejection | null;
}

export interface EinAttempt {
  id: string;
  attempt_no: number;
  started_at: string | null;
  finished_at?: string | null;
  outcome: "accepted" | "rejected" | "pending" | "transient_error" | string;
  http_status?: number | null;
  error_code?: string | null;
  error_message?: string | null;
  response_excerpt?: string | null;
}

export interface EinDocumentDetail extends EinDocument {
  request_payload?: unknown;
  response_payload?: unknown;
  attempts?: EinAttempt[];
}

export interface EinSummary {
  by_country_status?: { country_code: string; status: string; count: number; total_amount?: string | null }[];
  by_status?: Partial<Record<string, number>>;
  by_source_type?: { source_type: string; status: string; count: number }[];
  oldest_pending_at?: string | null;
  needs_attention?: number;
  past_deadline?: number;
  near_deadline?: number;
}

export type Tone = "success" | "warning" | "error" | "info" | "pending" | "inactive";

export const EIN_STATUS_TONE: Record<EinStatus, Tone> = {
  draft: "inactive",
  pending: "pending",
  submitted: "info",
  accepted: "success",
  rejected: "error",
  failed: "error",
  cancelled: "inactive",
};

export const statusTone = (status: string): Tone => EIN_STATUS_TONE[status as EinStatus] ?? "inactive";

export const isKnownStatus = (status: string): status is EinStatus => (EIN_STATUSES as readonly string[]).includes(status);

export type EinAction = "retry" | "resubmit" | "cancel" | "report-original";

const RETRYABLE = new Set(["pending", "failed", "draft", "submitted"]);
const REBUILDABLE = new Set(["failed", "rejected", "pending", "draft"]);

/*
 * §4.5: which buttons a document offers.
 * - A credit note waiting for its original to be
 *   accepted gets none (it moves on its own).
 * - A credit note whose original was issued
 *   before e-invoicing was on can report it.
 * - Accepted documents never change (a credit
 *   note corrects them).
 */
export function documentActions(
  doc: Pick<EinDocument, "status" | "document_kind" | "last_error_code">,
  can: { retry: boolean; cancel: boolean; submit: boolean },
): EinAction[] {
  const status = String(doc.status);
  const code = doc.last_error_code ?? "";

  if (status === "accepted" || status === "cancelled") return [];
  if (status === "pending" && code === "EIN_ORIGINAL_NOT_ACCEPTED") return can.cancel ? ["cancel"] : [];

  const out: EinAction[] = [];

  if (can.submit && doc.document_kind === "credit_note" && code === "EIN_ORIGINAL_NOT_FOUND") out.push("report-original");
  if (can.retry && REBUILDABLE.has(status)) out.push("resubmit");
  if (can.retry && RETRYABLE.has(status)) out.push("retry");
  if (can.cancel) out.push("cancel");

  return out;
}

/*
 * A submitted document's "retry" only asks the
 * authority where it stands.
 */
export const retryLabelKey = (status: string) => (status === "submitted" ? "einDocs.actions.checkStatus" : "einDocs.actions.retry");

export const CANCEL_REASON_MIN = 3;
export const CANCEL_REASON_MAX = 500;

export function cancelReasonProblem(reason: string): string | null {
  const length = reason.trim().length;

  if (length < CANCEL_REASON_MIN) return "einDocs.cancel.errors.short";
  if (length > CANCEL_REASON_MAX) return "einDocs.cancel.errors.long";

  return null;
}

// ---------- list filters ----------
export interface DocFilters {
  status: string;
  country: string;
  branchId: string;
  sourceType: string;
  kind: string;
  number: string;
  from: string;
  to: string;
}

export const EMPTY_FILTERS: DocFilters = { status: "", country: "", branchId: "", sourceType: "", kind: "", number: "", from: "", to: "" };

export function documentParams(filters: DocFilters, limit: number, offset: number) {
  const number = filters.number.trim();

  return {
    status: filters.status || undefined,
    country_code: /^[A-Z]{2}$/.test(filters.country) ? filters.country : undefined,
    branch_id: filters.branchId || undefined,
    source_type: filters.sourceType || undefined,
    document_kind: filters.kind || undefined,
    local_number: number || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
    limit,
    offset,
  };
}

export const hasFilters = (filters: DocFilters) => Object.values(filters).some((value) => value !== "");

// ---------- where the sale lives ----------
export function sourcePath(doc: Pick<EinDocument, "source_type" | "source_id">): string | null {
  if (!doc.source_id) return null;

  switch (doc.source_type) {
    case "pos_invoice":
      return `/pos/invoices/${doc.source_id}`;
    case "pos_refund":
      return `/pos/refunds/${doc.source_id}`;
    case "sal_invoice":
    case "sal_invoice_void":
      return `/sales/invoices/${doc.source_id}`;
    case "sal_credit_note":
      return `/sales/credit-notes/${doc.source_id}`;
    default:
      return null;
  }
}

// ---------- validation errors in the authority's reply ----------
export interface ValidationRow {
  code: string | null;
  message: string | null;
  field: string | null;
}

/*
 * response_payload.validation.errors[] — the
 * shape isn't fixed in the contract: strings,
 * or objects with code/message/field.
 */
export function validationRows(payload: unknown): ValidationRow[] {
  const validation = payload && typeof payload === "object" ? (payload as { validation?: unknown }).validation : null;
  const errors = validation && typeof validation === "object" ? (validation as { errors?: unknown }).errors : null;

  if (!Array.isArray(errors)) return [];

  return errors.map((row) => {
    if (typeof row === "string") return { code: /^[A-Z][A-Z0-9_]+$/.test(row) ? row : null, message: /^[A-Z][A-Z0-9_]+$/.test(row) ? null : row, field: null };

    const box = (row && typeof row === "object" ? row : {}) as Record<string, unknown>;
    const text = (key: string) => (typeof box[key] === "string" && box[key] ? (box[key] as string) : null);

    return { code: text("code"), message: text("message") ?? text("detail"), field: text("field") ?? text("path") };
  });
}

/*
 * Raw payloads (XML or JSON text, or an
 * object) for support — pretty when JSON.
 */
export function payloadText(payload: unknown): string {
  if (payload === null || payload === undefined || payload === "") return "";
  if (typeof payload === "string") {
    try {
      return JSON.stringify(JSON.parse(payload), null, 2);
    } catch {
      return payload;
    }
  }

  return JSON.stringify(payload, null, 2);
}

// ---------- QR ----------
export type QrState = "none" | "placeholder" | "final";

/*
 * §7: an accepted document with an empty QR
 * prints nothing; anything not final is a
 * placeholder that is NOT a valid tax QR.
 */
export function qrState(doc: Pick<EinDocument, "qr_payload" | "qr_is_final" | "status">): QrState {
  if (!doc.qr_payload) return "none";

  return doc.qr_is_final || doc.status === "accepted" ? "final" : "placeholder";
}

// ---------- summary ----------
export function summaryCount(summary: EinSummary | undefined, status: EinStatus): number {
  return Number(summary?.by_status?.[status] ?? 0);
}

export function deadlineState(doc: Pick<EinDocument, "deadline_at" | "status">, now = Date.now()): "past" | "near" | null {
  if (!doc.deadline_at || doc.status === "accepted" || doc.status === "cancelled") return null;

  const due = Date.parse(doc.deadline_at);

  if (Number.isNaN(due)) return null;
  if (due <= now) return "past";

  return due - now < 4 * 60 * 60 * 1000 ? "near" : null;
}

/*
 * Known reasons on a document (§8) get a
 * sentence; anything else a general one.
 */
export const DOCUMENT_ERROR_CODES = [
  "EIN_VALIDATION_FAILED",
  "EIN_ORIGINAL_NOT_FOUND",
  "EIN_ORIGINAL_NOT_ACCEPTED",
  "EIN_ORIGINAL_NOT_QUEUED",
  "EIN_ORIGINAL_FAILED",
  "EIN_CREDIT_EXCEEDS_ORIGINAL",
  "EIN_MAX_ATTEMPTS_REACHED",
  "EIN_NETWORK_ERROR",
  "EIN_AUTH_FAILED",
  "EIN_AUTHORITY_UNAVAILABLE",
  "EIN_REJECTED",
  "EIN_QR_MISSING",
  "EIN_CANCELLED",
  "EIN_INTERNAL_ERROR",
  "EG_SIGNER_MISSING",
  "EG_SIGNER_UNAVAILABLE",
  "EG_DUPLICATE_SUBMISSION",
] as const;

export function errorKey(code: string | null | undefined): string | null {
  if (!code) return null;

  return (DOCUMENT_ERROR_CODES as readonly string[]).includes(code) ? `einDocs.lastError.${code}` : "einDocs.lastError.other";
}

export const VALIDATION_CODES = [
  "EG_SELLER_RIN",
  "EG_SELLER_NAME",
  "EG_CONFIG_MISSING",
  "EG_CURRENCY",
  "EG_DATE",
  "EG_NO_LINES",
  "EG_TAX_RATE",
  "EG_SPECIAL_TAX",
  "EG_REFERENCE_UUID",
  "EG_REFERENCE_KIND",
  "EG_CREDIT_REASON",
  "EG_POS_SERIAL",
  "EG_BUYER_REQUIRED",
] as const;

export function validationKey(code: string | null): string {
  if (!code) return "einDocs.validation.other";
  if ((VALIDATION_CODES as readonly string[]).includes(code)) return `einDocs.validation.${code}`;
  if (code.startsWith("EG_LINE_")) return "einDocs.validation.EG_LINE";
  if (code.startsWith("EG_RECEIVER_")) return "einDocs.validation.EG_RECEIVER";

  return "einDocs.validation.other";
}
