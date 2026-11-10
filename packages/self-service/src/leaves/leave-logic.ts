import {
  z,
} from "zod";

import type {
  Absence,
  AbsenceDto,
  CreateLeaveRequestDto,
  CreateShortLeaveDto,
  LatenessTier,
  LatenessTierDto,
  LeaveBalance,
  LeaveBalanceDto,
  LeaveRequest,
  LeaveRequestDto,
  LeaveStatus,
  LeaveType,
  LeaveTypeDto,
  LeaveTypeRequestDto,
  LedgerLine,
  LedgerLineDto,
  ShortLeave,
  ShortLeaveDto,
} from "./leaves.types";

/*
 * ==========================================
 * LEAVE LOGIC (HR Contract v1.1 §2–§7)
 * ==========================================
 *
 * Pure: DTO → model, who can do what, form
 * rules (messages are keys of
 * restaurant/leaves), DTO builders.
 */

const num = (value: string | number | null | undefined): number => {
  const parsed = Number(value ?? 0);

  return Number.isFinite(parsed) ? parsed : 0;
};

// ---------- mappers ----------
export function mapLeaveType(dto: LeaveTypeDto): LeaveType {
  return {
    id: dto.id,
    code: dto.code,
    name: dto.name,
    paid: dto.is_paid,
    annualDays: num(dto.annual_days),
    maxConsecutiveDays: dto.max_consecutive_days,
    allowExcess: dto.allow_excess_as_deduction,
    conversionTarget: dto.is_conversion_target,
    countsWeeklyOff: dto.counts_weekly_off,
    system: dto.is_system,
    active: dto.is_active,
    sortOrder: dto.sort_order,
    carryOver: {
      enabled: dto.carry_over_enabled ?? false,
      maxDays: dto.carry_over_max_days === null || dto.carry_over_max_days === undefined || dto.carry_over_max_days === "" ? null : num(dto.carry_over_max_days),
      expiryMonths: dto.carry_over_expiry_months ?? 3,
    },
  };
}

export function mapBalance(dto: LeaveBalanceDto): LeaveBalance {
  return {
    typeId: dto.leave_type_id,
    typeCode: dto.leave_type_code,
    typeName: dto.leave_type_name,
    paid: dto.is_paid,
    entitlementId: dto.entitlement_id,
    year: dto.year,
    allocated: num(dto.allocated_days),
    used: num(dto.used_days),
    available: num(dto.available_days),
    pending: num(dto.pending_days),
  };
}

export function mapLedgerLine(dto: LedgerLineDto): LedgerLine {
  return {
    id: dto.id,
    typeName: dto.leave_type_name,
    year: dto.year,
    kind: dto.transaction_type,
    amount: num(dto.amount_days),
    balanceAfter: num(dto.balance_after),
    reason: dto.reason,
    at: dto.occurred_at,
  };
}

export function mapLeaveRequest(dto: LeaveRequestDto): LeaveRequest {
  return {
    id: dto.id,
    employeeId: dto.employee_id,
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id,
    typeId: dto.leave_type_id,
    typeCode: dto.leave_type_code,
    typeName: dto.leave_type_name,
    paid: dto.is_paid,
    startDate: dto.start_date,
    endDate: dto.end_date,
    days: num(dto.days_count),
    covered: num(dto.covered_days),
    excess: num(dto.excess_days),
    status: dto.status,
    reason: dto.reason,
    rejectionReason: dto.rejection_reason,
    hrDecidedAt: dto.hr_decided_at,
    managerDecidedAt: dto.manager_decided_at,
  };
}

export function mapShortLeave(dto: ShortLeaveDto): ShortLeave {
  return {
    id: dto.id,
    employeeId: dto.employee_id ?? "",
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    branchId: dto.branch_id ?? "",
    date: dto.request_date,
    startTime: dto.start_time.slice(0, 5),
    endTime: dto.end_time.slice(0, 5),
    minutes: dto.minutes,
    status: dto.status,
    reason: dto.reason ?? null,
    rejectionReason: dto.rejection_reason ?? null,
    convertedPeriod: dto.converted_period,
  };
}

export function mapAbsence(dto: AbsenceDto): Absence {
  return {
    id: dto.id,
    employeeId: dto.employee_id ?? "",
    employeeCode: dto.employee_code,
    employeeName: dto.employee_full_name,
    workDate: dto.work_date,
    leaveDays: num(dto.deducted_leave_days),
    salaryDays: num(dto.salary_deduction_days),
    voidedAt: dto.voided_at,
    voidReason: dto.void_reason,
  };
}

export function mapTier(dto: LatenessTierDto): LatenessTier {
  return {
    minOccurrences: dto.min_occurrences,
    penaltyType: dto.penalty_type,
    penaltyDays: dto.penalty_days === null || dto.penalty_days === undefined ? null : num(dto.penalty_days),
  };
}

// ---------- statuses & who can do what ----------
export const PENDING_STATUSES: readonly LeaveStatus[] = ["pending_hr", "pending_manager"];

export const STATUS_TONE: Record<LeaveStatus, "pending" | "info" | "success" | "error" | "inactive"> = {
  pending_hr: "pending",
  pending_manager: "info",
  approved: "success",
  rejected: "error",
  cancelled: "inactive",
};

export function isPendingLeave(status: LeaveStatus): boolean {
  return PENDING_STATUSES.includes(status);
}

export interface LeavePermissions {
  hrApprove: boolean;
  managerApprove: boolean;
  approveExcess: boolean;
}

/*
 * Buttons a manager / HR sees on a request:
 *
 * - pending_hr       → HR approve / reject
 * - pending_manager  → manager approve / reject
 * - approved, not started yet → HR cancel
 *
 * A request above the balance needs a
 * "salary deduction" confirmation, and the
 * final approval of it the extra
 * approve_excess permission.
 */
export function leaveActions(
  row: { status: LeaveStatus; excess?: number; startDate?: string },
  perms: LeavePermissions,
  today: string,
) {
  const excess = (row.excess ?? 0) > 0;
  const hr = row.status === "pending_hr" && perms.hrApprove;
  const manager = row.status === "pending_manager" && perms.managerApprove;

  return {
    hr,
    manager,
    excess,
    /*
     * Visible but blocked, with the reason.
     */
    excessBlocked: manager && excess && !perms.approveExcess,
    cancelApproved: row.status === "approved" && perms.hrApprove && Boolean(row.startDate) && (row.startDate as string) > today,
  };
}

/*
 * The employee may withdraw a request still
 * waiting for a decision.
 */
export function canCancelMine(status: LeaveStatus): boolean {
  return isPendingLeave(status);
}

// ---------- time & numbers ----------
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;

export function minutesBetween(from: string, to: string): number {
  if (!TIME.test(from) || !TIME.test(to)) return 0;

  const [fh, fm] = from.split(":").map(Number);
  const [th, tm] = to.split(":").map(Number);

  return th * 60 + tm - (fh * 60 + fm);
}

/*
 * 1 → "1", 1.5 → "1.5", 2.25 → "2.25".
 */
export function formatDays(days: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(days);
}

/*
 * Share of the allocation still available
 * (0–100) for the balance bar.
 */
export function balancePercent(balance: Pick<LeaveBalance, "allocated" | "available">): number {
  if (balance.allocated <= 0) return 0;

  return Math.max(0, Math.min(100, Math.round((balance.available / balance.allocated) * 100)));
}

/*
 * "2026-10" → previous month by default for
 * month-end jobs (conversion, lateness).
 */
export function previousPeriod(today: string): string {
  const [y, m] = today.split("-").map(Number);
  const year = m === 1 ? y - 1 : y;
  const month = m === 1 ? 12 : m - 1;

  return `${year}-${String(month).padStart(2, "0")}`;
}

// ---------- forms ----------
const reason = z.string().trim().max(500, "form.tooLong");

export function leaveRequestSchema(withEmployee = false) {
  return z
    .object({
      employeeId: z.string(),
      typeId: z.string().min(1, "form.typeRequired"),
      startDate: z.string(),
      endDate: z.string(),
      reason,
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (withEmployee && !v.employeeId) issue("employeeId", "form.employeeRequired");
      if (!DAY.test(v.startDate)) issue("startDate", "form.dateRequired");
      if (!DAY.test(v.endDate)) issue("endDate", "form.dateRequired");
      else if (DAY.test(v.startDate) && v.endDate < v.startDate) issue("endDate", "form.endBeforeStart");
      else if (DAY.test(v.startDate) && v.endDate.slice(0, 4) !== v.startDate.slice(0, 4)) issue("endDate", "form.crossesYear");
    });
}

export type LeaveRequestFormValues = z.infer<ReturnType<typeof leaveRequestSchema>>;

export function toLeaveRequest(v: LeaveRequestFormValues): CreateLeaveRequestDto {
  const body: CreateLeaveRequestDto = {
    leave_type_id: v.typeId,
    start_date: v.startDate,
    end_date: v.endDate,
  };

  if (v.reason.trim()) body.reason = v.reason.trim();
  if (v.employeeId) body.employee_id = v.employeeId;

  return body;
}

export function shortLeaveSchema(today: string, retroactive: boolean, withEmployee = false) {
  return z
    .object({
      employeeId: z.string(),
      date: z.string(),
      startTime: z.string(),
      endTime: z.string(),
      reason,
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (withEmployee && !v.employeeId) issue("employeeId", "form.employeeRequired");
      if (!DAY.test(v.date)) issue("date", "form.dateRequired");
      else if (!retroactive && v.date < today) issue("date", "form.pastDate");
      if (!TIME.test(v.startTime)) issue("startTime", "form.timeInvalid");
      if (!TIME.test(v.endTime)) issue("endTime", "form.timeInvalid");
      else if (TIME.test(v.startTime) && minutesBetween(v.startTime, v.endTime) <= 0) issue("endTime", "form.endBeforeStartTime");
    });
}

export type ShortLeaveFormValues = z.infer<ReturnType<typeof shortLeaveSchema>>;

export function toShortLeaveRequest(v: ShortLeaveFormValues): CreateShortLeaveDto {
  const body: CreateShortLeaveDto = {
    request_date: v.date,
    start_time: v.startTime,
    end_time: v.endTime,
  };

  if (v.reason.trim()) body.reason = v.reason.trim();
  if (v.employeeId) body.employee_id = v.employeeId;

  return body;
}

const optionalWhole = (min: number, max: number) =>
  z.string().refine((value) => value.trim() === "" || (/^\d+$/.test(value.trim()) && Number(value) >= min && Number(value) <= max), "form.wholeNumber");

const days365 = z.string().refine((value) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 365, "form.daysRange");

export const leaveTypeSchema = z.object({
  name: z.string().trim().min(1, "form.nameRequired").max(100, "form.tooLong"),
  paid: z.boolean(),
  annualDays: days365,
  maxConsecutiveDays: optionalWhole(1, 365),
  allowExcess: z.boolean(),
  countsWeeklyOff: z.boolean(),
  conversionTarget: z.boolean(),
  active: z.boolean(),
  sortOrder: optionalWhole(0, 9999),
});

export type LeaveTypeFormValues = z.infer<typeof leaveTypeSchema>;

export function toLeaveTypeForm(type: LeaveType | null): LeaveTypeFormValues {
  return {
    name: type?.name ?? "",
    paid: type?.paid ?? true,
    annualDays: String(type?.annualDays ?? 0),
    maxConsecutiveDays: type?.maxConsecutiveDays ? String(type.maxConsecutiveDays) : "",
    allowExcess: type?.allowExcess ?? false,
    countsWeeklyOff: type?.countsWeeklyOff ?? false,
    conversionTarget: type?.conversionTarget ?? false,
    active: type?.active ?? true,
    sortOrder: type ? String(type.sortOrder) : "",
  };
}

/*
 * POST: everything filled in. PATCH: only
 * what changed (422 NOTHING_TO_UPDATE
 * otherwise). The code is never sent — the
 * server makes it.
 */
export function buildLeaveTypeBody(v: LeaveTypeFormValues, before: LeaveType | null): LeaveTypeRequestDto {
  const next: LeaveTypeRequestDto = {
    name: v.name.trim(),
    is_paid: v.paid,
    annual_days: Number(v.annualDays),
    max_consecutive_days: v.maxConsecutiveDays.trim() ? Number(v.maxConsecutiveDays) : null,
    allow_excess_as_deduction: v.allowExcess,
    counts_weekly_off: v.countsWeeklyOff,
    ...(v.sortOrder.trim() ? { sort_order: Number(v.sortOrder) } : {}),
  };

  if (!before) {
    return next;
  }

  const body: LeaveTypeRequestDto = {};
  const prev = toLeaveTypeForm(before);

  if (v.name.trim() !== prev.name) body.name = next.name;
  if (v.paid !== prev.paid) body.is_paid = v.paid;
  if (Number(v.annualDays) !== Number(prev.annualDays)) body.annual_days = next.annual_days;
  if (v.maxConsecutiveDays.trim() !== prev.maxConsecutiveDays) body.max_consecutive_days = next.max_consecutive_days;
  if (v.allowExcess !== prev.allowExcess) body.allow_excess_as_deduction = v.allowExcess;
  if (v.countsWeeklyOff !== prev.countsWeeklyOff) body.counts_weekly_off = v.countsWeeklyOff;
  if (v.sortOrder.trim() && v.sortOrder.trim() !== prev.sortOrder) body.sort_order = Number(v.sortOrder);
  if (v.conversionTarget !== prev.conversionTarget) body.is_conversion_target = v.conversionTarget;
  if (v.active !== prev.active) body.is_active = v.active;

  return body;
}

const optionalDays = z.string().refine((value) => value.trim() === "" || (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 365), "form.daysRange");

export const allocateSchema = z.object({
  employeeId: z.string().min(1, "form.employeeRequired"),
  typeId: z.string().min(1, "form.typeRequired"),
  year: z.string().regex(/^\d{4}$/, "form.yearRequired"),
  days: optionalDays,
});

export type AllocateFormValues = z.infer<typeof allocateSchema>;

export const bulkAllocateSchema = z.object({
  typeId: z.string().min(1, "form.typeRequired"),
  year: z.string().regex(/^\d{4}$/, "form.yearRequired"),
  branchId: z.string(),
  days: optionalDays,
});

export type BulkAllocateFormValues = z.infer<typeof bulkAllocateSchema>;

export function adjustSchema(used: number) {
  return z
    .object({
      days: days365,
      reason: z.string().trim().min(1, "form.reasonRequired").max(500, "form.tooLong"),
    })
    .superRefine((v, context) => {
      if (Number(v.days) < used) context.addIssue({ code: "custom", path: ["days"], message: "form.belowUsed" });
    });
}

export type AdjustFormValues = z.infer<ReturnType<typeof adjustSchema>>;

export function periodSchema(today: string) {
  return z
    .object({
      branchId: z.string().min(1, "form.branchRequired"),
      period: z.string(),
    })
    .superRefine((v, context) => {
      if (!PERIOD.test(v.period)) context.addIssue({ code: "custom", path: ["period"], message: "form.periodRequired" });
      else if (v.period > today.slice(0, 7)) context.addIssue({ code: "custom", path: ["period"], message: "form.periodFuture" });
    });
}

export type PeriodFormValues = z.infer<ReturnType<typeof periodSchema>>;

/*
 * Absences: today and the future never count.
 */
export function absenceRunSchema(today: string) {
  return z
    .object({
      branchId: z.string().min(1, "form.branchRequired"),
      from: z.string(),
      to: z.string(),
    })
    .superRefine((v, context) => {
      const issue = (path: string, message: string) => context.addIssue({ code: "custom", path: [path], message });

      if (!DAY.test(v.from)) issue("from", "form.dateRequired");
      if (!DAY.test(v.to)) issue("to", "form.dateRequired");
      else if (v.to >= today) issue("to", "form.beforeToday");
      else if (DAY.test(v.from) && v.to < v.from) issue("to", "form.endBeforeStart");
    });
}

export type AbsenceRunFormValues = z.infer<ReturnType<typeof absenceRunSchema>>;

export const tiersSchema = z
  .object({
    tiers: z
      .array(
        z.object({
          minOccurrences: z.string(),
          penaltyType: z.enum(["warning", "written_warning", "salary_deduction"]),
          penaltyDays: z.string(),
        }),
      )
      .min(1, "form.tiersRequired")
      .max(10, "form.tiersMax"),
  })
  .superRefine((v, context) => {
    const seen = new Set<number>();

    v.tiers.forEach((tier, index) => {
      const issue = (field: string, message: string) => context.addIssue({ code: "custom", path: ["tiers", index, field], message });
      const times = Number(tier.minOccurrences);

      if (!/^\d+$/.test(tier.minOccurrences.trim()) || times < 1 || times > 31) issue("minOccurrences", "form.timesRange");
      else if (seen.has(times)) issue("minOccurrences", "form.tierDuplicate");
      else seen.add(times);

      if (tier.penaltyType === "salary_deduction") {
        const days = Number(tier.penaltyDays);

        if (!tier.penaltyDays.trim() || !Number.isFinite(days) || days <= 0 || days > 31) issue("penaltyDays", "form.penaltyDaysRequired");
      }
    });
  });

export type TiersFormValues = z.infer<typeof tiersSchema>;

export function toTiersForm(tiers: readonly LatenessTier[]): TiersFormValues {
  return {
    tiers: [...tiers]
      .sort((a, b) => a.minOccurrences - b.minOccurrences)
      .map((tier) => ({
        minOccurrences: String(tier.minOccurrences),
        penaltyType: tier.penaltyType,
        penaltyDays: tier.penaltyDays === null ? "" : String(tier.penaltyDays),
      })),
  };
}

export function toTiersRequest(v: TiersFormValues): { tiers: LatenessTierDto[] } {
  return {
    tiers: [...v.tiers]
      .sort((a, b) => Number(a.minOccurrences) - Number(b.minOccurrences))
      .map((tier) => ({
        min_occurrences: Number(tier.minOccurrences),
        penalty_type: tier.penaltyType,
        ...(tier.penaltyType === "salary_deduction" ? { penalty_days: Number(tier.penaltyDays) } : {}),
      })),
  };
}

/*
 * Default (contract §7): 3 warning, 5 half a
 * day, 7 a day.
 */
export const DEFAULT_TIERS: LatenessTier[] = [
  { minOccurrences: 3, penaltyType: "warning", penaltyDays: null },
  { minOccurrences: 5, penaltyType: "salary_deduction", penaltyDays: 0.5 },
  { minOccurrences: 7, penaltyType: "salary_deduction", penaltyDays: 1 },
];
