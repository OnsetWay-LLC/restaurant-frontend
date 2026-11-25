import {
  isCalendarDay,
} from "../../../lib/calendar-day";

/*
 * ==========================================
 * INCOME TAX — internal return (2026-11-23 §2)
 * ==========================================
 *
 * Not an official filing: the profit of the
 * period from the books, the accountant's
 * add-backs and deductions, a carried-forward
 * loss, the rate set by hand. On approval one
 * entry, dated the period's end:
 *   Dr income_tax_expense (6901001)
 *   Cr income_tax_payable (2102002)
 * Zero tax → no entry.
 *
 * draft → approved → voided
 */
export type IncomeTaxStatus = "draft" | "approved" | "voided";

export type AdjustmentKind = "add_back" | "deduction";

export const ADJUSTMENT_KINDS: readonly AdjustmentKind[] = ["add_back", "deduction"];

export interface IncomeTaxAdjustmentDto {
  id?: string | null;
  kind: AdjustmentKind;
  label: string;
  amount: string;
}

export interface IncomeTaxSettingsDto {
  configured: boolean;
  book_branch_id?: string | null;
  income_tax_rate: string | null;
  national_contribution_rate?: string | null;
}

export interface IncomeTaxReturnDto {
  id: string;
  status: IncomeTaxStatus;
  book_branch_id?: string | null;
  from?: string | null;
  to?: string | null;
  period_from?: string | null;
  period_to?: string | null;
  loss_carried_forward?: string | null;
  advance_payments?: string | null;
  notes?: string | null;
  income_tax_rate?: string | null;
  national_contribution_rate?: string | null;
  taxable_profit?: string | null;
  income_tax?: string | null;
  net_due?: string | null;
  journal_entry_id?: string | null;
  journal_entry_number?: string | null;
  reversal_entry_id?: string | null;
  reversal_entry_number?: string | null;
  void_reason?: string | null;
  approved_at?: string | null;
  voided_at?: string | null;
  created_at?: string | null;
  adjustments?: IncomeTaxAdjustmentDto[] | null;
}

export type EntryPreviewDto =
  | {
      entry_date?: string | null;
      date?: string | null;
      lines?: unknown[] | null;
    }
  | unknown[]
  | null;

export interface IncomeTaxViewDto {
  computed: Record<string, unknown> | null;
  return: IncomeTaxReturnDto | null;
  adjustments?: IncomeTaxAdjustmentDto[] | null;
  entry_preview?: EntryPreviewDto;
}

// ---------- reading the answer ----------
function text(value: unknown): string | null {
  if (typeof value === "string" && value.trim() !== "") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);

  return null;
}

function pick(source: Record<string, unknown> | null | undefined, names: readonly string[]): string | null {
  if (!source) return null;

  for (const name of names) {
    const value = text(source[name]);

    if (value !== null) return value;
  }

  return null;
}

/*
 * The figures, in the order they're worked
 * out. The contract names the steps, not every
 * field, so each figure takes the names it may
 * come under; a missing one isn't shown.
 */
export const FIGURES = [
  { key: "accountingProfit", names: ["accounting_profit", "profit", "net_profit"] },
  { key: "addBacks", names: ["add_backs", "add_backs_total", "total_add_backs"], sign: "+" },
  { key: "deductions", names: ["deductions", "deductions_total", "total_deductions"], sign: "-" },
  { key: "profitBeforeLosses", names: ["profit_before_losses", "adjusted_profit"], strong: true },
  { key: "lossUsed", names: ["loss_used", "loss_utilized", "used_loss"], sign: "-" },
  { key: "taxableProfit", names: ["taxable_profit", "taxable_income"], strong: true },
  { key: "incomeTax", names: ["income_tax", "tax", "tax_amount"], rate: ["income_tax_rate", "rate"] },
  { key: "nationalContribution", names: ["national_contribution", "national_contribution_amount"], rate: ["national_contribution_rate"], sign: "+" },
  { key: "advancePayments", names: ["advance_payments"], sign: "-" },
  { key: "netDue", names: ["net_due", "net_payable"], strong: true },
  { key: "lossToCarry", names: ["loss_to_carry", "remaining_loss"] },
] as const;

export type FigureKey = (typeof FIGURES)[number]["key"];

export interface FigureRow {
  key: FigureKey;
  amount: string;
  rate: string | null;
  sign: "+" | "-" | null;
  strong: boolean;
}

export function figureRows(computed: Record<string, unknown> | null | undefined): FigureRow[] {
  if (!computed) return [];

  return FIGURES.flatMap((figure) => {
    const amount = pick(computed, figure.names);

    if (amount === null) return [];

    // Nothing to show for an optional step that didn't happen.
    if ((figure.key === "nationalContribution" || figure.key === "lossUsed" || figure.key === "lossToCarry" || figure.key === "advancePayments") && Number(amount) === 0) return [];

    return [
      {
        key: figure.key,
        amount,
        rate: "rate" in figure ? pick(computed, figure.rate) : null,
        sign: "sign" in figure ? figure.sign : null,
        strong: "strong" in figure ? figure.strong : false,
      },
    ];
  });
}

export function netDueOf(computed: Record<string, unknown> | null | undefined): string | null {
  return pick(computed, ["net_due", "net_payable"]);
}

/*
 * Negative net due = a credit balance (the
 * advance payments were more than the tax).
 */
export function netDueKind(value: string | null): "due" | "credit" | "nothing" {
  const amount = Number(value ?? 0);

  if (amount > 0) return "due";
  if (amount < 0) return "credit";

  return "nothing";
}

export function taxOf(computed: Record<string, unknown> | null | undefined): string | null {
  return pick(computed, ["income_tax", "tax", "tax_amount"]);
}

export interface PreviewLine {
  code: string;
  name: string;
  debit: string;
  credit: string;
}

export interface EntryPreview {
  date: string | null;
  lines: PreviewLine[];
}

/*
 * What approval will post. Lines as
 * {account_code, account_name, debit, credit}
 * or {account: {code, name}, side, amount}.
 */
export function entryPreviewOf(preview: EntryPreviewDto | undefined): EntryPreview | null {
  if (!preview) return null;

  const raw = Array.isArray(preview) ? preview : (preview.lines ?? []);
  const date = Array.isArray(preview) ? null : (preview.entry_date ?? preview.date ?? null);

  const lines = raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];

    const line = item as Record<string, unknown>;
    const account = (line.account && typeof line.account === "object" ? line.account : {}) as Record<string, unknown>;
    const side = text(line.side);
    const amount = text(line.amount);
    const debit = text(line.debit) ?? (side === "debit" ? amount : null) ?? "0";
    const credit = text(line.credit) ?? (side === "credit" ? amount : null) ?? "0";

    return [
      {
        code: text(line.account_code) ?? text(account.code) ?? "",
        name: text(line.account_name) ?? text(account.name) ?? text(line.mapping_key) ?? "",
        debit,
        credit,
      },
    ];
  });

  if (!lines.length) return null;

  return { date, lines };
}

export function returnPeriod(record: Pick<IncomeTaxReturnDto, "from" | "to" | "period_from" | "period_to">): { from: string; to: string } {
  return { from: record.from ?? record.period_from ?? "", to: record.to ?? record.period_to ?? "" };
}

// ---------- the form ----------
export interface AdjustmentValues {
  key: string;
  kind: AdjustmentKind;
  label: string;
  amount: string;
}

export interface IncomeTaxFormValues {
  from: string;
  to: string;
  adjustments: AdjustmentValues[];
  lossCarriedForward: string;
  advancePayments: string;
  notes: string;
}

const AMOUNT = /^\d{1,14}([.,]\d{1,4})?$/;

const RATE = /^\d{1,3}([.,]\d{1,4})?$/;

function clean(value: string): string {
  return value.trim().replace(",", ".");
}

/*
 * The previous calendar year: the usual
 * period of an income tax return.
 */
export function lastYear(today: string): { from: string; to: string } {
  const year = Number(today.slice(0, 4)) - 1;

  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

let adjustmentSeq = 0;

export function newAdjustment(kind: AdjustmentKind = "add_back"): AdjustmentValues {
  adjustmentSeq += 1;

  return { key: `adj-${adjustmentSeq}`, kind, label: "", amount: "" };
}

export function emptyForm(period: { from: string; to: string }): IncomeTaxFormValues {
  return { ...period, adjustments: [], lossCarriedForward: "", advancePayments: "", notes: "" };
}

function plain(value: string | null | undefined): string {
  if (!value || Number(value) === 0) return "";

  return String(Number(value));
}

export function formFromView(view: IncomeTaxViewDto): IncomeTaxFormValues | null {
  const record = view.return;

  if (!record) return null;

  const period = returnPeriod(record);
  const adjustments = view.adjustments ?? record.adjustments ?? [];

  return {
    ...period,
    adjustments: adjustments.map((item) => ({ ...newAdjustment(item.kind), label: item.label, amount: String(Number(item.amount)) })),
    lossCarriedForward: plain(record.loss_carried_forward ?? pick(view.computed, ["loss_carried_forward"])),
    advancePayments: plain(record.advance_payments ?? pick(view.computed, ["advance_payments"])),
    notes: record.notes ?? "",
  };
}

export type FormIssue =
  | { field: "from" | "to" | "period" | "lossCarriedForward" | "advancePayments" | "notes"; message: string }
  | { field: "adjustmentLabel" | "adjustmentAmount"; key: string; message: string };

export function formIssues(values: IncomeTaxFormValues): FormIssue[] {
  const issues: FormIssue[] = [];

  if (!isCalendarDay(values.from)) issues.push({ field: "from", message: "incomeTax.errors.date" });
  if (!isCalendarDay(values.to)) issues.push({ field: "to", message: "incomeTax.errors.date" });
  if (isCalendarDay(values.from) && isCalendarDay(values.to) && values.from > values.to) issues.push({ field: "period", message: "incomeTax.errors.period" });

  for (const field of ["lossCarriedForward", "advancePayments"] as const) {
    const value = values[field].trim();

    if (value && !AMOUNT.test(value)) issues.push({ field, message: "incomeTax.errors.amount" });
  }

  if (values.notes.trim().length > 1000) issues.push({ field: "notes", message: "incomeTax.errors.tooLong" });

  for (const item of values.adjustments) {
    const label = item.label.trim();

    if (!label) issues.push({ field: "adjustmentLabel", key: item.key, message: "incomeTax.errors.labelRequired" });
    else if (label.length > 200) issues.push({ field: "adjustmentLabel", key: item.key, message: "incomeTax.errors.tooLong" });

    if (!AMOUNT.test(item.amount.trim()) || Number(clean(item.amount)) <= 0) issues.push({ field: "adjustmentAmount", key: item.key, message: "incomeTax.errors.adjustmentAmount" });
  }

  return issues;
}

export interface IncomeTaxBody {
  book_branch_id?: string;
  from: string;
  to: string;
  adjustments: { kind: AdjustmentKind; label: string; amount: string }[];
  loss_carried_forward: string;
  advance_payments: string;
  notes?: string;
}

/*
 * The body of calculate and draft: amounts
 * as plain decimal strings, empty = "0".
 */
export function toIncomeTaxBody(values: IncomeTaxFormValues, bookId: string | null): IncomeTaxBody | null {
  if (formIssues(values).length) return null;

  return {
    ...(bookId ? { book_branch_id: bookId } : {}),
    from: values.from,
    to: values.to,
    adjustments: values.adjustments.map((item) => ({ kind: item.kind, label: item.label.trim(), amount: clean(item.amount) })),
    loss_carried_forward: clean(values.lossCarriedForward) || "0",
    advance_payments: clean(values.advancePayments) || "0",
    ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
  };
}

/*
 * Same figures as what's saved: no need to
 * recalculate or save again.
 */
export function sameForm(a: IncomeTaxFormValues | null, b: IncomeTaxFormValues | null): boolean {
  if (!a || !b) return a === b;

  const strip = (values: IncomeTaxFormValues) =>
    JSON.stringify({ ...values, adjustments: values.adjustments.map((item) => ({ kind: item.kind, label: item.label.trim(), amount: clean(item.amount) })), lossCarriedForward: clean(values.lossCarriedForward), advancePayments: clean(values.advancePayments), notes: values.notes.trim() });

  return strip(a) === strip(b);
}

// ---------- rates ----------
export function rateIssue(value: string, required: boolean): string | null {
  const text = value.trim();

  if (!text) return required ? "incomeTax.errors.rateRequired" : null;
  if (!RATE.test(text)) return "incomeTax.errors.rate";

  const number = Number(clean(text));

  return number < 0 || number > 100 ? "incomeTax.errors.rate" : null;
}

export function toSettingsBody(values: { incomeTaxRate: string; nationalRate: string }, bookId: string | null) {
  if (rateIssue(values.incomeTaxRate, true) || rateIssue(values.nationalRate, false)) return null;

  return {
    ...(bookId ? { book_branch_id: bookId } : {}),
    income_tax_rate: clean(values.incomeTaxRate),
    ...(values.nationalRate.trim() ? { national_contribution_rate: clean(values.nationalRate) } : {}),
  };
}

/*
 * "20.0000" → "20" for the screen.
 */
export function percentText(value: string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";

  const number = Number(value);

  return Number.isFinite(number) ? String(number) : value;
}

// ---------- what can be done ----------
export function incomeTaxActions(record: Pick<IncomeTaxReturnDto, "status"> | null, can: { prepare: boolean; approve: boolean }) {
  const draft = !record || record.status === "draft";

  return {
    edit: draft && can.prepare,
    save: draft && can.prepare,
    approve: Boolean(record) && record?.status === "draft" && can.approve,
    void: Boolean(record) && record?.status !== "voided" && can.approve,
  };
}

export const STATUS_TONE: Record<IncomeTaxStatus, "neutral" | "success" | "danger"> = {
  draft: "neutral",
  approved: "success",
  voided: "danger",
};

export function sortReturns<T extends Pick<IncomeTaxReturnDto, "from" | "to" | "period_from" | "period_to" | "created_at">>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => returnPeriod(b).from.localeCompare(returnPeriod(a).from) || (b.created_at ?? "").localeCompare(a.created_at ?? ""));
}
