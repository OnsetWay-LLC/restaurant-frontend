import {
  z,
} from "zod";

import type {
  CreateDisciplineDto,
  Discipline,
  DisciplineCategory,
  DisciplineDto,
  DisciplineStatus,
  DisciplineType,
} from "./discipline.types";

/*
 * "2026-09-01" → "2026-09".
 */
const toPeriod = (day: string | null | undefined): string | null => (day ? day.slice(0, 7) : null);

const num = (value: string | null | undefined): number | null => (value === null || value === undefined || value === "" ? null : Number(value));

export function mapDiscipline(dto: DisciplineDto): Discipline {
  const period = toPeriod(dto.period_month) ?? "";
  const original = toPeriod(dto.original_period_month);

  return {
    id: dto.id,
    employeeId: dto.employee_id ?? "",
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id ?? "",
    type: dto.action_type,
    category: dto.category,
    reason: dto.reason,
    amount: num(dto.amount),
    days: num(dto.days),
    period,
    movedFrom: original && original !== period ? original : null,
    recurring: Boolean(dto.is_recurring),
    source: dto.source,
    latenessLevel: dto.lateness_tier_level,
    latenessCount: dto.lateness_count,
    status: dto.status,
    decidedAt: dto.decided_at,
    rejectionReason: dto.rejection_reason,
    createdAt: dto.created_at ?? null,
  };
}

// ---------- categories ----------
export const CATEGORY_TYPE: Record<DisciplineCategory, DisciplineType> = {
  warning: "penalty",
  written_warning: "penalty",
  deduction: "penalty",
  bonus: "incentive",
};

/*
 * Only a deduction or a bonus carries an
 * amount or days (else 422
 * AMOUNT_NOT_ALLOWED / AMOUNT_OR_DAYS_REQUIRED).
 */
export function carriesValue(category: DisciplineCategory | ""): boolean {
  return category === "deduction" || category === "bonus";
}

export const DISCIPLINE_TONE: Record<DisciplineStatus, "pending" | "success" | "error" | "inactive"> = {
  pending_approval: "pending",
  approved: "success",
  rejected: "error",
  cancelled: "inactive",
};

/*
 * Buttons on one row:
 * - waiting + approve permission → approve /
 *   reject (HR)
 * - waiting + create permission → withdraw
 * Nobody acts on their own record (the server
 * says CANNOT_ACT_ON_SELF): hidden when the
 * row is the signed-in employee's.
 */
export function disciplineActions(
  row: Pick<Discipline, "status" | "employeeId">,
  perms: { approve: boolean; create: boolean },
  myEmployeeId?: string | null,
) {
  const waiting = row.status === "pending_approval";
  const mine = Boolean(myEmployeeId) && row.employeeId === myEmployeeId;

  return {
    decide: waiting && perms.approve && !mine,
    cancel: waiting && perms.create && !mine,
  };
}

// ---------- form ----------
const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

const DECIMALS = (places: number) => new RegExp(`^\\d+(\\.\\d{1,${places}})?$`);

export const MAX_DISCIPLINE_DAYS = 31;

export function disciplineSchema(withEmployee = true) {
  return z
    .object({
      employeeId: z.string(),
      category: z.union([z.enum(["warning", "written_warning", "deduction", "bonus"]), z.literal("")]),
      reason: z.string().trim().max(500, "form.tooLong"),
      valueMode: z.enum(["amount", "days"]),
      amount: z.string().trim(),
      days: z.string().trim(),
      period: z.string(),
      recurring: z.boolean(),
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (withEmployee && !v.employeeId) issue("employeeId", "form.employeeRequired");
      if (!v.category) issue("category", "form.categoryRequired");
      if (!v.reason.trim()) issue("reason", "form.reasonRequired");
      if (!PERIOD.test(v.period)) issue("period", "form.periodRequired");

      if (!carriesValue(v.category)) return;

      if (v.valueMode === "amount") {
        if (!v.amount) issue("amount", "form.amountRequired");
        else if (!DECIMALS(4).test(v.amount) || Number(v.amount) <= 0) issue("amount", "form.amountPositive");
      } else if (!v.days) {
        issue("days", "form.daysRequired");
      } else if (!DECIMALS(2).test(v.days) || Number(v.days) <= 0) {
        issue("days", "form.daysPositive");
      } else if (Number(v.days) > MAX_DISCIPLINE_DAYS) {
        issue("days", "form.daysTooMany");
      }
    });
}

export type DisciplineFormValues = z.infer<ReturnType<typeof disciplineSchema>>;

export function emptyDisciplineForm(period: string, employeeId = ""): DisciplineFormValues {
  return {
    employeeId,
    category: "",
    reason: "",
    valueMode: "amount",
    amount: "",
    days: "",
    period,
    recurring: false,
  };
}

/*
 * Only what the category allows: no value
 * for warnings, "recurring" for a bonus only.
 */
export function toDisciplineRequest(v: DisciplineFormValues): CreateDisciplineDto {
  const body: CreateDisciplineDto = {
    employee_id: v.employeeId,
    category: v.category as DisciplineCategory,
    reason: v.reason.trim(),
    period: v.period,
  };

  if (carriesValue(v.category)) {
    if (v.valueMode === "amount") body.amount = Number(v.amount);
    else body.days = Number(v.days);
  }

  if (v.category === "bonus" && v.recurring) body.is_recurring = true;

  return body;
}
