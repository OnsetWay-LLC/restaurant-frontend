import {
  z,
} from "zod";

import {
  ADVANCE_STATUSES,
  type Advance,
  type AdvanceDto,
  type AdvanceStatus,
  type CreateAdvanceDto,
  type DisburseDto,
  type EligibilityCheck,
  type EligibilityCheckDto,
  type EligibilityReason,
  type EligibilityReasonDto,
  type MyAdvanceSummary,
  type MyAdvanceSummaryDto,
  type HrApproveDto,
  type PlanType,
  type RepaymentDto,
} from "./advances.types";

// ---------- money (4 decimals, kept exact) ----------
const SCALE = 10_000;

/*
 * "33.3333" / 33.3333 → 333333 (whole units of
 * 0.0001), so sums and splits never drift.
 */
export function toUnits(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;

  return Math.round(Number(value) * SCALE);
}

export function fromUnits(units: number): number {
  return units / SCALE;
}

const month = (day: string | null | undefined) => (day ? day.slice(0, 7) : null);

/*
 * W3 §1: reasons come as codes, or as
 * { code, suggested_installments }.
 */
export function mapEligibilityReasons(list: readonly EligibilityReasonDto[] | null | undefined): EligibilityReason[] {
  return (list ?? [])
    .map((entry) =>
      typeof entry === "string"
        ? { code: entry, suggestedInstallments: null }
        : { code: String(entry?.code ?? ""), suggestedInstallments: typeof entry?.suggested_installments === "number" ? entry.suggested_installments : null },
    )
    .filter((entry) => entry.code !== "");
}

const optionalNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

export function mapAdvance(dto: AdvanceDto): Advance {
  return {
    id: dto.id,
    number: dto.request_number,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    amount: Number(dto.amount),
    reason: dto.reason,
    neededBy: dto.needed_by,
    status: dto.status,
    planType: dto.plan_type,
    installmentsCount: dto.installments_count,
    firstDueMonth: month(dto.first_due_month),
    percentOfSalary: optionalNumber(dto.percent_of_salary),
    percentageBase: dto.percentage_base ?? null,
    eligibility: {
      status: dto.eligibility_status ?? "not_checked",
      reasons: mapEligibilityReasons(dto.eligibility_reasons),
      overrideReason: dto.eligibility_override_reason ?? null,
      overrideAt: dto.eligibility_override_at ?? null,
    },
    remaining: Number(dto.remaining_balance),
    managerDecidedAt: dto.manager_decided_at,
    managerNote: dto.manager_note,
    hrDecidedAt: dto.hr_decided_at,
    hrNote: dto.hr_note,
    rejectionReason: dto.rejection_reason,
    cancelledAt: dto.cancelled_at,
    disbursementReference: dto.disbursement_reference,
    disbursementEntryId: dto.disbursement_journal_entry_id,
    disbursedAt: dto.disbursed_at,
    settledAt: dto.settled_at,
    createdAt: dto.created_at,
    lines: (dto.lines ?? [])
      .map((line) => ({
        id: line.id,
        number: line.installment_number,
        month: month(line.due_month) ?? "",
        expected: Number(line.expected_amount),
        paid: Number(line.paid_amount),
        left: fromUnits(Math.max(0, toUnits(line.expected_amount) - toUnits(line.paid_amount))),
        status: line.status,
        payrollRunId: line.payroll_run_id,
      }))
      .sort((a, b) => a.number - b.number),
    transactions: (dto.transactions ?? [])
      .map((tx) => ({
        id: tx.id,
        amount: Number(tx.amount),
        source: tx.source,
        payrollRunId: tx.payroll_run_id,
        reference: tx.reference,
        journalEntryId: tx.journal_entry_id,
        at: tx.created_at,
      }))
      .sort((a, b) => b.at.localeCompare(a.at)),
  };
}

// ---------- statuses ----------
/*
 * One open request per employee (409
 * ADVANCE_ALREADY_OPEN).
 */
export const OPEN_ADVANCE_STATUSES: readonly AdvanceStatus[] = ["pending_manager", "pending_hr", "approved"];

export function isOpenAdvance(status: AdvanceStatus): boolean {
  return OPEN_ADVANCE_STATUSES.includes(status);
}

export const ADVANCE_TONE: Record<AdvanceStatus, "pending" | "info" | "success" | "error" | "inactive" | "warning"> = {
  pending_manager: "pending",
  pending_hr: "pending",
  approved: "info",
  disbursed: "warning",
  settled: "success",
  rejected: "error",
  cancelled: "inactive",
};

/*
 * The list's tabs: one per status (the server
 * filters on one), "All" first.
 */
export const ADVANCE_TABS = ["all", ...ADVANCE_STATUSES] as const;

export type AdvanceTab = (typeof ADVANCE_TABS)[number];

export function tabStatus(tab: AdvanceTab): AdvanceStatus | undefined {
  return tab === "all" ? undefined : tab;
}

/*
 * The tab each role opens on: what waits for
 * them first.
 */
export function defaultAdvanceTab(perms: AdvancePermissions): AdvanceTab {
  if (perms.managerApprove && !perms.hrApprove) return "pending_manager";
  if (perms.hrApprove) return "pending_hr";
  if (perms.disburse) return "approved";
  if (perms.repay) return "disbursed";

  return "all";
}

export interface AdvancePermissions {
  managerApprove: boolean;
  hrApprove: boolean;
  disburse: boolean;
  repay: boolean;
}

/*
 * Buttons on one advance (manager screens):
 *
 * - pending_manager → manager approve / reject
 * - pending_hr      → HR approve with a plan / reject
 * - approved        → pay out (accountant) / cancel (HR)
 * - disbursed       → record a cash repayment
 *
 * Nobody approves, rejects or pays out their
 * own advance (403 CANNOT_APPROVE_OWN_REQUEST).
 */
export function advanceActions(row: Pick<Advance, "status">, perms: AdvancePermissions, own: boolean) {
  const managerStep = row.status === "pending_manager" && perms.managerApprove && !own;
  const hrStep = row.status === "pending_hr" && perms.hrApprove && !own;

  return {
    managerApprove: managerStep,
    hrApprove: hrStep,
    reject: managerStep || hrStep,
    disburse: row.status === "approved" && perms.disburse && !own,
    cancel: row.status === "approved" && perms.hrApprove,
    repay: row.status === "disbursed" && perms.repay,
  };
}

/*
 * The employee may withdraw a request still
 * waiting for a decision.
 */
export function canCancelMyAdvance(status: AdvanceStatus): boolean {
  return status === "pending_manager" || status === "pending_hr";
}

/*
 * Share of the advance paid back (0–100).
 */
export function repaidPercent(advance: Pick<Advance, "amount" | "remaining">): number {
  const total = toUnits(advance.amount);

  if (total <= 0) return 0;

  return Math.max(0, Math.min(100, Math.round(((total - toUnits(advance.remaining)) / total) * 100)));
}

// ---------- months ----------
const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export function addMonths(period: string, count: number): string {
  const [year, monthNumber] = period.split("-").map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1 + count, 1));

  return date.toISOString().slice(0, 7);
}

// ---------- repayment plan ----------
export interface PlannedInstallment {
  number: number;
  /*
   * "YYYY-MM"
   */
  month: string;
  amount: number;
}

/*
 * Equal monthly installments; what the split
 * leaves over goes on the last one (100 ÷ 3 =
 * 33.3333 + 33.3333 + 33.3334), as the server
 * does it.
 */
export function previewInstallments(amount: number, count: number, firstMonth: string): PlannedInstallment[] {
  if (!(count >= 1) || !Number.isInteger(count) || !PERIOD.test(firstMonth) || !(amount > 0)) return [];

  const total = toUnits(amount);
  const each = Math.floor(total / count);

  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    month: addMonths(firstMonth, index),
    amount: fromUnits(index === count - 1 ? total - each * (count - 1) : each),
  }));
}

export function planPreview(amount: number, plan: { planType: PlanType | ""; count: string; firstMonth: string }): PlannedInstallment[] {
  if (plan.planType === "installments") return previewInstallments(amount, Number(plan.count), plan.firstMonth);
  if (plan.planType === "single_payment") return previewInstallments(amount, 1, plan.firstMonth);

  return [];
}

// ---------- forms ----------
const MONEY = /^\d+(\.\d{1,4})?$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const reasonText = z.string().trim().max(500, "form.tooLong");

export function advanceRequestSchema(withEmployee: boolean, today: string) {
  return z
    .object({
      employeeId: z.string(),
      amount: z.string().trim(),
      reason: reasonText,
      neededBy: z.string(),
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (withEmployee && !v.employeeId) issue("employeeId", "form.employeeRequired");
      if (!v.amount) issue("amount", "form.amountRequired");
      else if (!MONEY.test(v.amount) || Number(v.amount) <= 0) issue("amount", "form.amountPositive");
      if (!v.reason.trim()) issue("reason", "form.reasonRequired");
      if (v.neededBy && !DAY.test(v.neededBy)) issue("neededBy", "form.dateInvalid");
      else if (v.neededBy && v.neededBy < today) issue("neededBy", "form.neededByPast");
    });
}

export type AdvanceRequestFormValues = z.infer<ReturnType<typeof advanceRequestSchema>>;

export function toAdvanceRequest(v: AdvanceRequestFormValues): CreateAdvanceDto {
  const body: CreateAdvanceDto = {
    amount: Number(v.amount),
    reason: v.reason.trim(),
  };

  if (v.neededBy) body.needed_by = v.neededBy;
  if (v.employeeId) body.employee_id = v.employeeId;

  return body;
}

export const MAX_INSTALLMENTS = 60;

/*
 * W3 §2: a share of the salary, 0.01–100 (two
 * decimals at most).
 */
const PERCENT = /^\d{1,3}(\.\d{1,2})?$/;

export function isValidSalaryPercent(value: string): boolean {
  const text = value.trim();

  return PERCENT.test(text) && Number(text) >= 0.01 && Number(text) <= 100;
}

/*
 * HR's approval: the plan decides which
 * fields count. The first due month can't be
 * in the past (422 INVALID_FIRST_DUE_MONTH).
 */
export function hrApproveSchema(today: string) {
  const current = today.slice(0, 7);

  return z
    .object({
      planType: z.union([z.enum(["installments", "single_payment", "percent_salary", "manual_cash"]), z.literal("")]),
      count: z.string().trim(),
      percent: z.string().trim().optional(),
      firstMonth: z.string(),
      note: reasonText,
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (!v.planType) {
        issue("planType", "form.planRequired");

        return;
      }

      if (v.planType === "installments") {
        const count = Number(v.count);

        if (!v.count) issue("count", "form.countRequired");
        else if (!/^\d+$/.test(v.count) || count < 1 || count > MAX_INSTALLMENTS) issue("count", "form.countRange");
      }

      if (v.planType === "percent_salary") {
        if (!v.percent) issue("percent", "form.percentRequired");
        else if (!isValidSalaryPercent(v.percent)) issue("percent", "form.percentRange");
      }

      if (v.planType !== "manual_cash") {
        if (!PERIOD.test(v.firstMonth)) issue("firstMonth", "form.firstMonthRequired");
        else if (v.firstMonth < current) issue("firstMonth", "form.firstMonthPast");
      }
    });
}

export type HrApproveFormValues = z.infer<ReturnType<typeof hrApproveSchema>>;

export function toHrApproveRequest(v: HrApproveFormValues): HrApproveDto {
  const body: HrApproveDto = {
    plan_type: v.planType as PlanType,
  };

  if (v.planType === "installments") body.installments_count = Number(v.count);
  if (v.planType === "percent_salary") body.percent_of_salary = Number(v.percent ?? "");
  if (v.planType !== "manual_cash") body.first_due_month = v.firstMonth;
  if (v.note.trim()) body.note = v.note.trim();

  return body;
}

export const disburseSchema = z.object({
  accountId: z.string().min(1, "form.accountRequired"),
  reference: z.string().trim().max(100, "form.tooLong"),
});

export type DisburseFormValues = z.infer<typeof disburseSchema>;

export function toDisburseRequest(v: DisburseFormValues): DisburseDto {
  return v.reference.trim() ? { account_id: v.accountId, reference: v.reference.trim() } : { account_id: v.accountId };
}

/*
 * A cash repayment: above zero and never more
 * than what's left (422 AMOUNT_EXCEEDS_BALANCE).
 */
export function repaymentSchema(remaining: number) {
  return z
    .object({
      amount: z.string().trim(),
      accountId: z.string().min(1, "form.accountRequired"),
      reference: z.string().trim().max(100, "form.tooLong"),
    })
    .superRefine((v, context) => {
      const issue = (message: string) => context.addIssue({ code: "custom", path: ["amount"], message });

      if (!v.amount) issue("form.amountRequired");
      else if (!MONEY.test(v.amount) || Number(v.amount) <= 0) issue("form.amountPositive");
      else if (toUnits(v.amount) > toUnits(remaining)) issue("form.amountAboveRemaining");
    });
}

export type RepaymentFormValues = z.infer<ReturnType<typeof repaymentSchema>>;

export function toRepaymentRequest(v: RepaymentFormValues): RepaymentDto {
  const body: RepaymentDto = { amount: Number(v.amount), account_id: v.accountId };

  if (v.reference.trim()) body.reference = v.reference.trim();

  return body;
}

// ---------- W3 §1 eligibility ----------
/*
 * Reasons the policy gives; anything else is
 * shown as a general "outside the policy".
 */
export const ELIGIBILITY_REASONS = [
  "service_too_short",
  "max_amount_exceeded",
  "max_concurrent_exceeded",
  "net_salary_below_minimum",
] as const;

export function eligibilityReasonKey(code: string): string {
  return (ELIGIBILITY_REASONS as readonly string[]).includes(code) ? `eligibility.reasons.${code}` : "eligibility.reasons.other";
}

export function mapEligibilityCheck(dto: EligibilityCheckDto): EligibilityCheck {
  const reasons = mapEligibilityReasons(dto.reasons);

  return {
    eligible: dto.status !== "not_eligible" && reasons.length === 0,
    checked: dto.status !== "not_checked",
    enforcement: dto.enforcement ?? null,
    reasons,
    maxAllowed: optionalNumber(dto.max_allowed_amount),
  };
}

/*
 * 422 ADVANCE_NOT_ELIGIBLE carries reasons[]
 * and max_allowed_amount.
 */
export function eligibilityFromError(data: Record<string, unknown> | null | undefined): { reasons: EligibilityReason[]; maxAllowed: number | null } {
  const reasons = Array.isArray(data?.reasons) ? mapEligibilityReasons(data.reasons as EligibilityReasonDto[]) : [];
  const max = data?.max_allowed_amount;

  return { reasons, maxAllowed: typeof max === "string" || typeof max === "number" ? optionalNumber(max) : null };
}

/*
 * The override reason: 10–500 characters.
 */
export function overrideReasonProblem(text: string): string | null {
  const value = text.trim();

  if (!value) return "form.overrideRequired";
  if (value.length < 10) return "form.overrideTooShort";
  if (value.length > 500) return "form.tooLong";

  return null;
}

// ---------- W3 §3 my summary ----------
export function mapMyAdvanceSummary(dto: MyAdvanceSummaryDto): MyAdvanceSummary {
  const next = dto.next_installment;

  return {
    openAdvances: Number(dto.open_advances ?? 0),
    remaining: Number(dto.remaining_balance ?? 0),
    next: next
      ? {
          month: month(next.due_month ?? null),
          amount: Number(next.expected_amount ?? next.amount ?? 0),
        }
      : null,
  };
}
