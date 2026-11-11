/*
 * ==========================================
 * TAX ENGINE — PURE LOGIC (T2 + ACC Output Tax)
 * ==========================================
 *
 * No React here: list shapes, links, tones,
 * form checks and request bodies for the
 * output tax ledger, the internal return and
 * the template / regime / customs / lock
 * screens. Amounts stay strings end to end;
 * rates are never assumed (shown as sent).
 */

export type Tone = "neutral" | "info" | "warning" | "success" | "danger";

export const AMOUNT_RE = /^-?\d+(\.\d{1,4})?$/;

const POSITIVE_RE = /^\d+(\.\d{1,4})?$/;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function listOf<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];

  const items = (data as { items?: unknown } | null)?.items;

  return Array.isArray(items) ? (items as T[]) : [];
}

export const cleanAmount = (raw: string) => raw.trim().replace(",", ".");

export function amountProblem(raw: string, { positive = false, required = true } = {}): string | null {
  const value = cleanAmount(raw);

  if (!value) return required ? "taxEngine.errors.required" : null;
  if (!(positive ? POSITIVE_RE : AMOUNT_RE).test(value)) return "taxEngine.errors.amount";
  if (positive && Number(value) <= 0) return "taxEngine.errors.positive";

  return null;
}

export function dayProblem(raw: string, required = true): string | null {
  if (!raw) return required ? "taxEngine.errors.required" : null;

  return DAY_RE.test(raw) ? null : "taxEngine.errors.date";
}

export function reasonProblem(raw: string, min = 3, max = 500): string | null {
  const length = raw.trim().length;

  if (!length) return "taxEngine.errors.required";

  return length < min || length > max ? "taxEngine.errors.reason" : null;
}

/*
 * Arabic text for Arabic, English for every
 * other language (the server sends both).
 */
export function pickLabel(ar: string | null | undefined, en: string | null | undefined, language: string, fallback = ""): string {
  const first = language.startsWith("ar") ? ar : en;

  return (first || en || ar || fallback).trim();
}

/*
 * A technical id (uuid) is never shown — an
 * actor or reference that looks like one is
 * left out.
 */
export const looksLikeId = (value: string | null | undefined) => Boolean(value) && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value!.trim());

// ---------- output tax ledger (ACC addendum §1) ----------
export type ReconStatus = "reconciled" | "differences" | "accounts_not_mapped";

export const RECON_TONE: Record<ReconStatus, Tone> = {
  reconciled: "success",
  differences: "warning",
  accounts_not_mapped: "danger",
};

export const reconTone = (status: string | null | undefined): Tone => RECON_TONE[status as ReconStatus] ?? "neutral";

/*
 * P2: dlv_platform_order — a delivery
 * platform's order (party = the provider,
 * number = the platform's own); it has no
 * screen of its own to open.
 */
export const OUTPUT_DOCUMENT_TYPES = ["pos_invoice", "pos_refund", "sal_invoice", "sal_credit_note", "sal_void", "dlv_platform_order"] as const;

export type OutputDocumentType = (typeof OUTPUT_DOCUMENT_TYPES)[number];

/*
 * Where a ledger row opens: POS from /pos/…,
 * sales from the invoice or the credit note
 * (a void is the invoice's reverse).
 */
export function documentLink(type: string, id: string | null | undefined): string | null {
  if (!id) return null;

  switch (type) {
    case "pos_invoice":
      return `/pos/invoices/${id}`;
    case "pos_refund":
      return `/pos/refunds/${id}`;
    case "sal_invoice":
    case "sal_void":
      return `/sales/invoices/${id}`;
    case "sal_credit_note":
      return `/sales/credit-notes/${id}`;
    default:
      return null;
  }
}

export const TREATMENTS = ["standard", "zero_rated", "exempt", "unknown"] as const;

/*
 * A rounding of a few fils is normal; more
 * than that is flagged in the row.
 */
export function roundingNotable(rounding: string | null | undefined, limit = 0.05): boolean {
  return Boolean(rounding) && Math.abs(Number(rounding)) > limit;
}

// ---------- internal return (T2 §2) ----------
/*
 * Warnings that keep `complete=false` (the
 * return can't be approved until fixed).
 */
export const BLOCKING_WARNINGS = new Set(["SALES_LINES_WITHOUT_TAX_GROUP", "CUSTOMS_DOCUMENTS_NOT_REVIEWED"]);

export const isBlockingWarning = (code: string, blocking?: boolean | null) => Boolean(blocking) || BLOCKING_WARNINGS.has(code);

export type Verification = "official_text" | "sample_return" | "user";

export const VERIFICATION_TONE: Record<Verification, Tone> = {
  official_text: "success",
  sample_return: "warning",
  user: "info",
};

export type PaymentState = "unpaid" | "partial" | "paid" | "refund_due" | "nothing_due";

export const PAYMENT_TONE: Record<PaymentState, Tone> = {
  unpaid: "danger",
  partial: "warning",
  paid: "success",
  refund_due: "info",
  nothing_due: "neutral",
};

export function canRecordPayment(payment: { state?: string | null } | null | undefined): boolean {
  return payment?.state === "unpaid" || payment?.state === "partial";
}

/*
 * record-payment: a positive amount not over
 * what's left, paid today or before.
 */
export function paymentProblems(values: { amount: string; paidOn: string }, remaining: string | null | undefined, today: string): Partial<Record<"amount" | "paidOn", string>> {
  const out: Partial<Record<"amount" | "paidOn", string>> = {};
  const amount = amountProblem(values.amount, { positive: true });

  if (amount) out.amount = amount;
  else if (remaining && Number(cleanAmount(values.amount)) > Number(remaining) + 1e-9) out.amount = "taxEngine.errors.overDue";

  const day = dayProblem(values.paidOn);

  if (day) out.paidOn = day;
  else if (values.paidOn > today) out.paidOn = "taxEngine.errors.future";

  return out;
}

export function paymentBody(values: { amount: string; paidOn: string; reference: string }) {
  return {
    amount: cleanAmount(values.amount),
    paid_on: values.paidOn,
    ...(values.reference.trim() ? { reference: values.reference.trim() } : {}),
  };
}

export const OUTPUT_FORMATS = ["pdf", "xlsx", "docx", "csv", "html"] as const;

export type OutputFormat = (typeof OUTPUT_FORMATS)[number];

export type CalendarState = "not_started" | "draft" | "approved" | "filed" | "paid" | "superseded";

export function calendarTone(state: string, overdue: boolean): Tone {
  if (overdue && state !== "paid" && state !== "superseded") return "danger";

  switch (state) {
    case "paid":
      return "success";
    case "filed":
    case "approved":
      return "info";
    case "draft":
      return "warning";
    default:
      return "neutral";
  }
}

// ---------- templates (T2 §5) ----------
export type TemplateStatus = "draft" | "active" | "archived";

export const TEMPLATE_TONE: Record<TemplateStatus, Tone> = { draft: "warning", active: "success", archived: "neutral" };

export function templateActions(status: string, canManage: boolean) {
  const draft = status === "draft";
  const active = status === "active";

  return {
    edit: canManage && draft,
    activate: canManage && draft,
    remove: canManage && draft,
    archive: canManage && active,
    clone: canManage,
    validate: true,
    preview: status !== "archived",
  };
}

/*
 * The template editor is a JSON body (boxes,
 * formulas, checks): it must parse to an
 * object with a boxes list.
 */
export function parseTemplateBody(text: string): { body: Record<string, unknown> } | { error: string } {
  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    return { error: "taxEngine.errors.json" };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { error: "taxEngine.errors.json" };
  if (!Array.isArray((parsed as { boxes?: unknown }).boxes)) return { error: "taxEngine.errors.boxes" };

  return { body: parsed as Record<string, unknown> };
}

/*
 * Only the fields PUT /tax-templates/:id
 * takes — the server's own ids, status and
 * versions stay out of the editor.
 */
const TEMPLATE_FIELDS = ["regime_code", "country_code", "tax_kind", "name_ar", "name_en", "official_form_code", "period_months", "due_date_rule", "penalty_rule", "net_payable_expr", "carry_box", "checks", "boxes"] as const;

export function editableTemplate(template: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  for (const field of TEMPLATE_FIELDS) {
    if (template && template[field] !== undefined) out[field] = template[field];
  }

  return out;
}

export function issueCounts(issues: readonly { severity?: string }[] | null | undefined) {
  const rows = issues ?? [];

  return {
    errors: rows.filter((row) => row.severity === "error").length,
    warnings: rows.filter((row) => row.severity !== "error").length,
  };
}

export const COUNTRY_RE = /^[A-Z]{2}$/;

export function cloneProblems(values: { newCode: string; country: string }): Partial<Record<"newCode" | "country", string>> {
  const out: Partial<Record<"newCode" | "country", string>> = {};

  if (values.newCode.trim() && !/^[A-Z0-9_]{2,40}$/.test(values.newCode.trim())) out.newCode = "taxEngine.errors.code";
  if (values.country.trim() && !COUNTRY_RE.test(values.country.trim())) out.country = "taxEngine.errors.country";

  return out;
}

export function cloneBody(values: { newCode: string; nameAr: string; nameEn: string; country: string }) {
  const out: Record<string, string> = {};

  if (values.newCode.trim()) out.new_code = values.newCode.trim();
  if (values.nameAr.trim()) out.name_ar = values.nameAr.trim();
  if (values.nameEn.trim()) out.name_en = values.nameEn.trim();
  if (values.country.trim()) out.country_code = values.country.trim();

  return out;
}

/*
 * sample_facts for a formula test: a JSON
 * object (empty = run on the books).
 */
export function parseSampleFacts(text: string): { facts: Record<string, unknown> | null } | { error: string } {
  if (!text.trim()) return { facts: null };

  try {
    const parsed = JSON.parse(text) as unknown;

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return { error: "taxEngine.errors.json" };

    return { facts: parsed as Record<string, unknown> };
  } catch {
    return { error: "taxEngine.errors.json" };
  }
}

/*
 * A starting body for a new template: one
 * sales box and the net formula (T2 §5).
 */
export const STARTER_TEMPLATE = {
  country_code: "",
  tax_kind: "vat",
  name_ar: "",
  name_en: "",
  period_months: 1,
  due_date_rule: { type: "end_of_month_after", months: 1 },
  net_payable_expr: 'T("S1")',
  checks: [],
  boxes: [{ key: "S1", section: "sales", label_ar: "", label_en: "", value: { kind: "data", source: "" }, tax: { kind: "data", source: "" } }],
};

// ---------- regimes + rates (T2 §5) ----------
export const TAX_KINDS = ["vat", "gst", "sales_tax", "special", "withholding", "other"] as const;

export const RATE_TREATMENTS = ["standard", "reduced", "zero_rated", "exempt", "special"] as const;

export interface RegimeValues {
  code: string;
  country: string;
  kind: string;
  nameAr: string;
  nameEn: string;
  taxNameAr: string;
  taxNameEn: string;
  authorityAr: string;
  authorityEn: string;
  notes: string;
}

export function regimeProblems(values: RegimeValues): Partial<Record<keyof RegimeValues, string>> {
  const out: Partial<Record<keyof RegimeValues, string>> = {};

  if (!/^[A-Z0-9_]{2,40}$/.test(values.code.trim())) out.code = "taxEngine.errors.code";
  if (!COUNTRY_RE.test(values.country.trim())) out.country = "taxEngine.errors.country";
  if (!values.kind) out.kind = "taxEngine.errors.required";

  for (const field of ["nameAr", "nameEn", "taxNameAr", "taxNameEn"] as const) {
    if (!values[field].trim()) out[field] = "taxEngine.errors.required";
  }

  return out;
}

export function regimeBody(values: RegimeValues, forCreate: boolean) {
  const optional = (raw: string) => (raw.trim() ? raw.trim() : undefined);

  return {
    ...(forCreate ? { code: values.code.trim(), country_code: values.country.trim(), tax_kind: values.kind } : {}),
    name_ar: values.nameAr.trim(),
    name_en: values.nameEn.trim(),
    tax_name_ar: values.taxNameAr.trim(),
    tax_name_en: values.taxNameEn.trim(),
    authority_ar: optional(values.authorityAr),
    authority_en: optional(values.authorityEn),
    notes: optional(values.notes),
  };
}

export interface RateValues {
  code: string;
  nameAr: string;
  nameEn: string;
  treatment: string;
  rate: string;
  from: string;
  to: string;
  source: string;
}

export function rateProblems(values: RateValues): Partial<Record<keyof RateValues, string>> {
  const out: Partial<Record<keyof RateValues, string>> = {};

  if (!/^[A-Z0-9_]{1,40}$/.test(values.code.trim())) out.code = "taxEngine.errors.code";
  if (!values.nameAr.trim()) out.nameAr = "taxEngine.errors.required";
  if (!values.nameEn.trim()) out.nameEn = "taxEngine.errors.required";
  if (!values.treatment) out.treatment = "taxEngine.errors.required";

  const rate = amountProblem(values.rate);

  if (rate) out.rate = rate;
  else if (Number(cleanAmount(values.rate)) < 0 || Number(cleanAmount(values.rate)) > 100) out.rate = "taxEngine.errors.percent";

  const from = dayProblem(values.from);

  if (from) out.from = from;

  const to = dayProblem(values.to, false);

  if (to) out.to = to;
  else if (values.to && values.from && values.to < values.from) out.to = "taxEngine.errors.range";

  return out;
}

export function rateBody(values: RateValues) {
  return {
    code: values.code.trim(),
    name_ar: values.nameAr.trim(),
    name_en: values.nameEn.trim(),
    treatment: values.treatment,
    rate_value: cleanAmount(values.rate),
    effective_from: values.from,
    ...(values.to ? { effective_to: values.to } : {}),
    ...(values.source.trim() ? { source: values.source.trim() } : {}),
  };
}

// ---------- adjustments (T2 §7) ----------
export const ADJUSTMENT_DIRECTIONS = ["in_favour_registrant", "in_favour_department"] as const;

export interface AdjustmentValues {
  templateCode: string;
  direction: string;
  date: string;
  amount: string;
  reason: string;
  reference: string;
}

export function adjustmentProblems(values: AdjustmentValues): Partial<Record<keyof AdjustmentValues, string>> {
  const out: Partial<Record<keyof AdjustmentValues, string>> = {};

  if (!values.templateCode) out.templateCode = "taxEngine.errors.required";
  if (!values.direction) out.direction = "taxEngine.errors.required";

  const date = dayProblem(values.date);

  if (date) out.date = date;

  const amount = amountProblem(values.amount, { positive: true });

  if (amount) out.amount = amount;

  const reason = reasonProblem(values.reason);

  if (reason) out.reason = reason;

  return out;
}

export function adjustmentBody(values: AdjustmentValues, bookId: string | null) {
  return {
    template_code: values.templateCode,
    direction: values.direction,
    adjustment_date: values.date,
    amount: cleanAmount(values.amount),
    reason: values.reason.trim(),
    ...(values.reference.trim() ? { reference: values.reference.trim() } : {}),
    ...(bookId ? { book_branch_id: bookId } : {}),
  };
}

// ---------- customs (T2 §6) ----------
export const DECLARATION_TYPES = ["import", "imported_service", "export"] as const;

export const CUSTOMS_TREATMENTS = ["standard", "zero_rated", "exempt"] as const;

export const CUSTOMS_TONE: Record<string, Tone> = { draft: "warning", posted: "success", voided: "neutral" };

export interface CustomsLineValues {
  description: string;
  hsCode: string;
  treatment: string;
  taxRate: string;
  value: string;
  duty: string;
  tax: string;
}

export interface CustomsValues {
  number: string;
  type: string;
  date: string;
  center: string;
  supplier: string;
  supplierCountry: string;
  deferred: boolean;
  deferralRef: string;
  deferredUntil: string;
  notes: string;
  lines: CustomsLineValues[];
}

export const emptyCustomsLine = (): CustomsLineValues => ({ description: "", hsCode: "", treatment: "standard", taxRate: "", value: "", duty: "", tax: "" });

export function customsProblems(values: CustomsValues): { fields: Partial<Record<"number" | "type" | "date" | "lines" | "deferred", string>>; lines: Partial<Record<keyof CustomsLineValues, string>>[] } {
  const fields: Partial<Record<"number" | "type" | "date" | "lines" | "deferred", string>> = {};

  if (!values.number.trim()) fields.number = "taxEngine.errors.required";
  if (!values.type) fields.type = "taxEngine.errors.required";

  const date = dayProblem(values.date);

  if (date) fields.date = date;
  if (values.deferred && values.type !== "import") fields.deferred = "taxEngine.errors.deferralImportOnly";
  if (!values.lines.length) fields.lines = "taxEngine.errors.lines";

  const lines = values.lines.map((line) => {
    const out: Partial<Record<keyof CustomsLineValues, string>> = {};
    const value = amountProblem(line.value, { positive: true });

    if (value) out.value = value;

    for (const field of ["duty", "tax", "taxRate"] as const) {
      const problem = amountProblem(line[field], { required: false });

      if (problem) out[field] = problem;
    }

    if (line.treatment === "standard" && !line.tax.trim() && !line.taxRate.trim()) out.tax = "taxEngine.errors.taxOrRate";

    return out;
  });

  return { fields, lines };
}

export const hasCustomsProblems = (problems: ReturnType<typeof customsProblems>) => Object.keys(problems.fields).length > 0 || problems.lines.some((line) => Object.keys(line).length > 0);

export function customsBody(values: CustomsValues) {
  const optional = (raw: string) => (raw.trim() ? raw.trim() : undefined);
  const amount = (raw: string) => (raw.trim() ? cleanAmount(raw) : undefined);

  return {
    declaration_no: values.number.trim(),
    declaration_type: values.type,
    declaration_date: values.date,
    customs_center: optional(values.center),
    supplier_name: optional(values.supplier),
    supplier_country: optional(values.supplierCountry),
    ...(values.type === "import" ? { tax_deferred: values.deferred } : {}),
    ...(values.deferred && values.type === "import" ? { deferral_decision_ref: optional(values.deferralRef), deferred_until: values.deferredUntil || undefined } : {}),
    notes: optional(values.notes),
    lines: values.lines.map((line) => ({
      description: optional(line.description),
      hs_code: optional(line.hsCode),
      treatment: line.treatment,
      tax_rate: amount(line.taxRate),
      value: cleanAmount(line.value),
      duty_amount: amount(line.duty),
      tax_amount: amount(line.tax),
    })),
  };
}

// ---------- return classes (T2 §7) ----------
export const RETURN_CLASSES = ["standard", "zero_rated", "export", "non_taxable", "exempt"] as const;

/*
 * Only rows whose class changed go to PUT
 * (null = drop the class).
 */
export function changedClasses(before: readonly { tax_group_code: string; return_class: string | null }[], edits: Record<string, string | null>) {
  const old = new Map(before.map((row) => [row.tax_group_code, row.return_class ?? null]));

  return Object.entries(edits)
    .filter(([code, next]) => (old.get(code) ?? null) !== next)
    .map(([code, next]) => ({ tax_group_code: code, return_class: next }));
}

// ---------- special tax (T2 §7) ----------
export interface SpecialGroupValues {
  code: string;
  nameAr: string;
  nameEn: string;
  method: string;
  unit: string;
  rate: string;
  from: string;
  country: string;
  reference: string;
}

export function specialGroupProblems(values: SpecialGroupValues, forCreate: boolean): Partial<Record<keyof SpecialGroupValues, string>> {
  const out: Partial<Record<keyof SpecialGroupValues, string>> = {};

  if (forCreate && !/^[A-Z0-9_]{1,40}$/.test(values.code.trim())) out.code = "taxEngine.errors.code";
  if (!values.nameAr.trim()) out.nameAr = "taxEngine.errors.required";
  if (!values.nameEn.trim()) out.nameEn = "taxEngine.errors.required";

  if (forCreate) {
    if (!values.method) out.method = "taxEngine.errors.required";
    if (values.method === "specific" && !values.unit.trim()) out.unit = "taxEngine.errors.required";

    const rate = amountProblem(values.rate);

    if (rate) out.rate = rate;

    const from = dayProblem(values.from);

    if (from) out.from = from;
    if (values.country.trim() && !COUNTRY_RE.test(values.country.trim())) out.country = "taxEngine.errors.country";
  }

  return out;
}

export function specialGroupBody(values: SpecialGroupValues, forCreate: boolean) {
  const optional = (raw: string) => (raw.trim() ? raw.trim() : undefined);

  if (!forCreate) return { name_ar: values.nameAr.trim(), name_en: values.nameEn.trim(), reference: optional(values.reference) };

  return {
    code: values.code.trim(),
    name_ar: values.nameAr.trim(),
    name_en: values.nameEn.trim(),
    calc_method: values.method,
    unit: values.method === "specific" ? optional(values.unit) : undefined,
    rate_value: cleanAmount(values.rate),
    effective_from: values.from,
    country_code: optional(values.country),
    reference: optional(values.reference),
  };
}

// ---------- locks (T2 §8) ----------
export const lockActive = (lock: { released_at?: string | null }) => !lock.released_at;
