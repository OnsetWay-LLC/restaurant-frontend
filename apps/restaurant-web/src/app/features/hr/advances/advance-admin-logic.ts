import {
  z,
} from "zod";

import {
  addMonths,
  isValidSalaryPercent,
  MAX_INSTALLMENTS,
  type Advance,
  type Installment,
  type PercentageBase,
} from "@onsetway/self-service";

import type {
  AdvanceDashboard,
  AdvanceDashboardDto,
  AdvancePolicy,
  AdvancePolicyDto,
  AdvancePolicyRequestDto,
  DeferDto,
  Enforcement,
  MaxAmountType,
  OverdueLine,
  OverdueLineDto,
  PlanChange,
  PlanChangeDto,
  PlanSnapshot,
  PlanSnapshotDto,
  RescheduleDto,
  ReschedulePlanType,
} from "./advance-admin.types";

/*
 * ==========================================
 * ADVANCES ADMIN LOGIC (W3 HR §1, §3, §4)
 * ==========================================
 *
 * Pure: DTO → model, who may change what,
 * form rules (messages are keys of
 * restaurant/advances), DTO builders.
 */

const toNumber = (value: string | number | null | undefined): number | null => {
  if (value === null || value === undefined || value === "") return null;

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : null;
};

const toMonth = (day: string | null | undefined): string | null => (day ? day.slice(0, 7) : null);

// ---------- §1 policy ----------
export const DEFAULT_MAX_DEFERRALS = 2;

export function mapPolicy(dto: AdvancePolicyDto): AdvancePolicy {
  return {
    id: dto.id,
    branchId: dto.branch_id ?? null,
    branchName: dto.branch_name ?? null,
    active: dto.is_active,
    maxAmountType: dto.max_amount_type ?? "none",
    maxAmountValue: toNumber(dto.max_amount_value),
    minServiceMonths: dto.min_service_months ?? null,
    maxConcurrent: dto.max_concurrent ?? null,
    maxInstallments: dto.max_installments ?? null,
    maxPercentOfSalary: toNumber(dto.max_percent_of_salary),
    percentageBase: dto.percentage_base ?? "gross",
    minNetSalary: toNumber(dto.min_net_salary),
    maxDeferrals: dto.max_deferrals ?? DEFAULT_MAX_DEFERRALS,
    enforcement: dto.enforcement ?? "block",
    updatedAt: dto.updated_at ?? null,
  };
}

/*
 * GET /employee-advances/policies may answer a
 * list or a page; the default policy first,
 * then branches by name.
 */
export function mapPolicies(data: AdvancePolicyDto[] | { items?: AdvancePolicyDto[] } | null | undefined): AdvancePolicy[] {
  const rows = Array.isArray(data) ? data : (data?.items ?? []);

  return rows.map(mapPolicy).sort((a, b) => {
    if (a.branchId === null) return -1;
    if (b.branchId === null) return 1;

    return (a.branchName ?? "").localeCompare(b.branchName ?? "");
  });
}

export const policySchema = z
  .object({
    branchId: z.string(),
    active: z.boolean(),
    enforcement: z.enum(["block", "warn"]),
    maxAmountType: z.enum(["none", "fixed", "percent_of_salary"]),
    maxAmountValue: z.string().trim(),
    minServiceMonths: z.string().trim(),
    maxConcurrent: z.string().trim(),
    maxInstallments: z.string().trim(),
    maxPercentOfSalary: z.string().trim(),
    percentageBase: z.enum(["gross", "net"]),
    minNetSalary: z.string().trim(),
    maxDeferrals: z.string().trim(),
  })
  .superRefine((v, context) => {
    const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });
    const whole = (text: string) => /^\d+$/.test(text);
    const money = (text: string) => /^\d+(\.\d{1,4})?$/.test(text);

    if (v.maxAmountType === "fixed") {
      if (!v.maxAmountValue) issue("maxAmountValue", "form.amountRequired");
      else if (!money(v.maxAmountValue) || Number(v.maxAmountValue) <= 0) issue("maxAmountValue", "form.amountPositive");
    }

    if (v.maxAmountType === "percent_of_salary") {
      if (!v.maxAmountValue) issue("maxAmountValue", "form.percentRequired");
      else if (!isValidSalaryPercent(v.maxAmountValue)) issue("maxAmountValue", "form.percentRange");
    }

    if (v.minServiceMonths && !whole(v.minServiceMonths)) issue("minServiceMonths", "form.wholeNumber");
    if (v.maxConcurrent && (!whole(v.maxConcurrent) || Number(v.maxConcurrent) < 1)) issue("maxConcurrent", "form.atLeastOne");

    if (v.maxInstallments && (!whole(v.maxInstallments) || Number(v.maxInstallments) < 1 || Number(v.maxInstallments) > MAX_INSTALLMENTS)) {
      issue("maxInstallments", "form.countRange");
    }

    if (v.maxPercentOfSalary && !isValidSalaryPercent(v.maxPercentOfSalary)) issue("maxPercentOfSalary", "form.percentRange");
    if (v.minNetSalary && !money(v.minNetSalary)) issue("minNetSalary", "form.amountPositive");

    if (!v.maxDeferrals) issue("maxDeferrals", "form.wholeNumber");
    else if (!whole(v.maxDeferrals)) issue("maxDeferrals", "form.wholeNumber");
  });

export type PolicyFormValues = z.infer<typeof policySchema>;

const text = (value: number | null) => (value === null ? "" : String(value));

export function toPolicyForm(policy: AdvancePolicy | null, branchId = ""): PolicyFormValues {
  return {
    branchId: policy?.branchId ?? branchId,
    active: policy?.active ?? true,
    enforcement: policy?.enforcement ?? "block",
    maxAmountType: policy?.maxAmountType ?? "none",
    maxAmountValue: text(policy?.maxAmountValue ?? null),
    minServiceMonths: text(policy?.minServiceMonths ?? null),
    maxConcurrent: text(policy?.maxConcurrent ?? null),
    maxInstallments: text(policy?.maxInstallments ?? null),
    maxPercentOfSalary: text(policy?.maxPercentOfSalary ?? null),
    percentageBase: policy?.percentageBase ?? "gross",
    minNetSalary: text(policy?.minNetSalary ?? null),
    maxDeferrals: String(policy?.maxDeferrals ?? DEFAULT_MAX_DEFERRALS),
  };
}

/*
 * PUT /employee-advances/policy: no branch =
 * the restaurant's default. Empty limits are
 * left out (no limit).
 */
export function toPolicyRequest(v: PolicyFormValues): AdvancePolicyRequestDto {
  const body: AdvancePolicyRequestDto = {
    is_active: v.active,
    enforcement: v.enforcement as Enforcement,
    max_amount_type: v.maxAmountType as MaxAmountType,
    percentage_base: v.percentageBase as PercentageBase,
    max_deferrals: Number(v.maxDeferrals),
  };

  if (v.branchId) body.branch_id = v.branchId;
  if (v.maxAmountType !== "none" && v.maxAmountValue) body.max_amount_value = Number(v.maxAmountValue);
  if (v.minServiceMonths) body.min_service_months = Number(v.minServiceMonths);
  if (v.maxConcurrent) body.max_concurrent = Number(v.maxConcurrent);
  if (v.maxInstallments) body.max_installments = Number(v.maxInstallments);
  if (v.maxPercentOfSalary) body.max_percent_of_salary = Number(v.maxPercentOfSalary);
  if (v.minNetSalary) body.min_net_salary = Number(v.minNetSalary);

  return body;
}

/*
 * Branches that don't have their own policy
 * yet (to add one).
 */
export function branchesWithoutPolicy<T extends { id: string }>(branches: readonly T[], policies: readonly AdvancePolicy[]): T[] {
  const taken = new Set(policies.map((policy) => policy.branchId).filter(Boolean));

  return branches.filter((branch) => !taken.has(branch.id));
}

// ---------- §3 follow-up ----------
export function mapDashboard(dto: AdvanceDashboardDto): AdvanceDashboard {
  const due = dto.due_this_month;
  const dueObject = due !== null && typeof due === "object" ? due : null;

  return {
    outstanding: {
      advances: dto.outstanding?.advances ?? 0,
      employees: dto.outstanding?.debtor_employees ?? 0,
      balance: toNumber(dto.outstanding?.total_balance) ?? 0,
    },
    byStatus: (dto.by_status ?? []).map((row) => ({
      status: row.status,
      count: row.count ?? 0,
      amount: toNumber(row.total_amount ?? row.amount),
    })),
    overdue: {
      installments: dto.overdue?.installments ?? 0,
      employees: dto.overdue?.employees ?? 0,
      amount: toNumber(dto.overdue?.amount) ?? 0,
    },
    dueThisMonth: dueObject
      ? {
          installments: dueObject.installments ?? dueObject.count ?? null,
          amount: toNumber(dueObject.amount ?? dueObject.total) ?? 0,
        }
      : {
          installments: null,
          amount: toNumber(due as string | number | null | undefined) ?? 0,
        },
  };
}

export function mapOverdueLine(dto: OverdueLineDto): OverdueLine {
  return {
    lineId: dto.line_id,
    advanceId: dto.advance_id,
    number: dto.request_number,
    employeeId: dto.employee_id,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    installmentNumber: dto.installment_number,
    month: toMonth(dto.due_month) ?? "",
    expected: toNumber(dto.expected_amount) ?? 0,
    paid: toNumber(dto.paid_amount) ?? 0,
    outstanding: toNumber(dto.outstanding) ?? 0,
    monthsOverdue: dto.months_overdue ?? 0,
  };
}

/*
 * An installment is late once its month has
 * passed without a full deduction.
 */
export function isOverdueLine(line: Pick<Installment, "status" | "left" | "month">, currentMonth: string): boolean {
  return line.status === "upcoming" && line.left > 0 && line.month !== "" && line.month < currentMonth;
}

/*
 * How late it is: amber for a month, red for
 * more.
 */
export function overdueTone(monthsOverdue: number): "warning" | "danger" {
  return monthsOverdue > 1 ? "danger" : "warning";
}

// ---------- §4 who may change the plan ----------
export interface PlanChangePermissions {
  planAmend: boolean;
  installmentDefer: boolean;
}

/*
 * Only a paid-out advance with something left
 * (409 INVALID_ADVANCE_STATUS); never on your
 * own advance (403 CANNOT_APPROVE_OWN_REQUEST).
 */
function changeable(advance: Pick<Advance, "status" | "remaining">, own: boolean): boolean {
  return advance.status === "disbursed" && advance.remaining > 0 && !own;
}

export function canReschedule(advance: Pick<Advance, "status" | "remaining">, perms: PlanChangePermissions, own: boolean): boolean {
  return perms.planAmend && changeable(advance, own);
}

/*
 * A line nothing was deducted from yet (409
 * INSTALLMENT_ALREADY_DEDUCTED).
 */
export function canDeferLine(
  advance: Pick<Advance, "status" | "remaining">,
  line: Pick<Installment, "status" | "paid">,
  perms: PlanChangePermissions,
  own: boolean,
): boolean {
  return perms.installmentDefer && changeable(advance, own) && line.status === "upcoming" && line.paid === 0;
}

// ---------- §4 plan change form ----------
const reasonText = z.string().trim().max(500, "form.tooLong");

const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

/*
 * Applies to what's left only. The first month
 * can't be in the past.
 */
export function rescheduleSchema(today: string) {
  const current = today.slice(0, 7);

  return z
    .object({
      planType: z.enum(["installments", "single_payment", "percent_salary"]),
      count: z.string().trim(),
      percent: z.string().trim(),
      firstMonth: z.string(),
      reason: reasonText,
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (v.planType === "installments") {
        const count = Number(v.count);

        if (!v.count) issue("count", "form.countRequired");
        else if (!/^\d+$/.test(v.count) || count < 1 || count > MAX_INSTALLMENTS) issue("count", "form.countRange");
      }

      if (v.planType === "percent_salary") {
        if (!v.percent) issue("percent", "form.percentRequired");
        else if (!isValidSalaryPercent(v.percent)) issue("percent", "form.percentRange");
      }

      if (!PERIOD.test(v.firstMonth)) issue("firstMonth", "form.firstMonthRequired");
      else if (v.firstMonth < current) issue("firstMonth", "form.firstMonthPast");

      if (!v.reason.trim()) issue("reason", "form.reasonRequired");
    });
}

export type RescheduleFormValues = z.infer<ReturnType<typeof rescheduleSchema>>;

export function toRescheduleForm(advance: Pick<Advance, "planType" | "installmentsCount" | "percentOfSalary" | "lines">, today: string): RescheduleFormValues {
  const left = advance.lines.filter((line) => line.status === "upcoming" && line.left > 0).length;
  const planType: ReschedulePlanType =
    advance.planType === "installments" || advance.planType === "single_payment" || advance.planType === "percent_salary" ? advance.planType : "installments";

  return {
    planType,
    count: String(Math.max(1, left || advance.installmentsCount || 1)),
    percent: advance.percentOfSalary === null ? "" : String(advance.percentOfSalary),
    firstMonth: today.slice(0, 7),
    reason: "",
  };
}

export function toRescheduleRequest(v: RescheduleFormValues): RescheduleDto {
  const body: RescheduleDto = {
    plan_type: v.planType,
    first_due_month: v.firstMonth,
    reason: v.reason.trim(),
  };

  if (v.planType === "installments") body.installments_count = Number(v.count);
  if (v.planType === "percent_salary") body.percent_of_salary = Number(v.percent);

  return body;
}

// ---------- §4 defer one installment ----------
export const MAX_DEFER_MONTHS = 6;

export const deferSchema = z
  .object({
    months: z.string().trim(),
    reason: reasonText,
  })
  .superRefine((v, context) => {
    const months = Number(v.months);

    if (!/^\d+$/.test(v.months) || months < 1 || months > MAX_DEFER_MONTHS) {
      context.addIssue({ code: "custom", path: ["months"], message: "form.deferRange" });
    }

    if (!v.reason.trim()) context.addIssue({ code: "custom", path: ["reason"], message: "form.reasonRequired" });
  });

export type DeferFormValues = z.infer<typeof deferSchema>;

export function toDeferRequest(v: DeferFormValues): DeferDto {
  return { months: Number(v.months), reason: v.reason.trim() };
}

/*
 * The installment and every one after it move
 * by the same number of months.
 */
export function deferPreview(lines: readonly Pick<Installment, "id" | "number" | "month" | "status">[], fromLineId: string, months: number): { number: number; from: string; to: string }[] {
  const start = lines.find((line) => line.id === fromLineId);

  if (!start || !(months >= 1)) return [];

  return lines
    .filter((line) => line.status === "upcoming" && line.number >= start.number)
    .map((line) => ({ number: line.number, from: line.month, to: addMonths(line.month, months) }));
}

// ---------- §4 history ----------
function mapSnapshot(dto: PlanSnapshotDto | null | undefined): PlanSnapshot | null {
  if (!dto || typeof dto !== "object") return null;

  return {
    planType: dto.plan_type ?? null,
    installmentsCount: dto.installments_count ?? null,
    percentOfSalary: toNumber(dto.percent_of_salary),
    firstMonth: toMonth(dto.first_due_month ?? dto.due_month ?? null),
    months: dto.months ?? null,
  };
}

export function mapPlanChange(dto: PlanChangeDto): PlanChange {
  const kind = String(dto.change_type ?? dto.action ?? "");

  return {
    id: dto.id,
    kind: kind.includes("defer") ? "defer" : kind.includes("resched") || kind.includes("plan") ? "reschedule" : "other",
    before: mapSnapshot(dto.old_plan ?? dto.old_value),
    after: mapSnapshot(dto.new_plan ?? dto.new_value),
    reason: dto.reason ?? null,
    by: dto.changed_by_name ?? dto.created_by_name ?? dto.user_name ?? null,
    at: dto.created_at ?? dto.changed_at ?? null,
  };
}

export function mapPlanChanges(data: PlanChangeDto[] | { items?: PlanChangeDto[] } | null | undefined): PlanChange[] {
  const rows = Array.isArray(data) ? data : (data?.items ?? []);

  return rows.map(mapPlanChange).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
}
