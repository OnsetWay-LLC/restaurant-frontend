/*
 * ==========================================
 * LEAVE, SHORT LEAVE, ABSENCE, LATENESS
 * (HR Contract v1.1 §2–§7)
 * ==========================================
 *
 * Days come as strings ("1.50"), dates as
 * YYYY-MM-DD, times as "HH:MM", periods as
 * YYYY-MM. Mapped to numbers here.
 */

// ---------- §2 leave types ----------
export interface LeaveTypeDto {
  id: string;
  code: string;
  name: string;
  is_paid: boolean;
  annual_days: string;
  max_consecutive_days: number | null;
  allow_excess_as_deduction: boolean;
  is_conversion_target: boolean;
  counts_weekly_off: boolean;
  is_system: boolean;
  is_active: boolean;
  sort_order: number;
  // W3 §6 — carry-over to next year
  carry_over_enabled?: boolean;
  carry_over_max_days?: string | number | null;
  carry_over_expiry_months?: number | null;
}

export interface LeaveType {
  id: string;
  code: string;
  name: string;
  paid: boolean;
  annualDays: number;
  maxConsecutiveDays: number | null;
  allowExcess: boolean;
  conversionTarget: boolean;
  countsWeeklyOff: boolean;
  system: boolean;
  active: boolean;
  sortOrder: number;
  carryOver: {
    enabled: boolean;
    /*
     * null = no cap
     */
    maxDays: number | null;
    expiryMonths: number;
  };
}

export interface LeaveTypeRequestDto {
  name?: string;
  is_paid?: boolean;
  annual_days?: number;
  max_consecutive_days?: number | null;
  allow_excess_as_deduction?: boolean;
  counts_weekly_off?: boolean;
  sort_order?: number;
  is_conversion_target?: boolean;
  is_active?: boolean;
}

// ---------- §3 balances & ledger ----------
export interface LeaveBalanceDto {
  leave_type_id: string;
  leave_type_code: string;
  leave_type_name: string;
  is_paid: boolean;
  entitlement_id: string | null;
  year: number;
  allocated_days: string;
  used_days: string;
  available_days: string;
  pending_days: string;
}

export interface LeaveBalance {
  typeId: string;
  typeCode: string;
  typeName: string;
  paid: boolean;
  entitlementId: string | null;
  year: number;
  allocated: number;
  used: number;
  available: number;
  pending: number;
}

export interface LeaveBalancesDto {
  employee_id: string;
  year: number;
  balances: LeaveBalanceDto[];
}

export const LEDGER_KINDS = [
  "allocation",
  "manual_adjustment",
  "consumption",
  "excess_to_salary_deduction",
  "unpaid_to_salary_deduction",
  "conversion_consumption",
  "conversion_to_salary_deduction",
  "reversal",
  // W3 §6
  "carry_over",
  "carry_over_expiry",
] as const;

export type LedgerKind = (typeof LEDGER_KINDS)[number];

export interface LedgerLineDto {
  id: string;
  leave_type_name: string;
  year: number;
  transaction_type: LedgerKind;
  amount_days: string;
  balance_after: string;
  reference_type: string | null;
  reference_id: string | null;
  reason: string | null;
  occurred_at: string;
}

export interface LedgerLine {
  id: string;
  typeName: string;
  year: number;
  kind: LedgerKind;
  amount: number;
  balanceAfter: number;
  reason: string | null;
  at: string;
}

export interface EntitlementDto {
  id: string;
  employee_id: string;
  leave_type_id: string;
  year: number;
  allocated_days: string;
}

// ---------- §4 leave requests ----------
export const LEAVE_STATUSES = ["pending_hr", "pending_manager", "approved", "rejected", "cancelled"] as const;

export type LeaveStatus = (typeof LEAVE_STATUSES)[number];

export interface LeaveRequestDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  leave_type_id: string;
  leave_type_code: string;
  leave_type_name: string;
  is_paid: boolean;
  start_date: string;
  end_date: string;
  days_count: string;
  covered_days: string;
  excess_days: string;
  status: LeaveStatus;
  reason: string | null;
  rejection_reason: string | null;
  hr_decided_by: string | null;
  hr_decided_at: string | null;
  manager_decided_by: string | null;
  manager_decided_at: string | null;
  created_at?: string;
}

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  typeId: string;
  typeCode: string;
  typeName: string;
  paid: boolean;
  startDate: string;
  endDate: string;
  days: number;
  covered: number;
  excess: number;
  status: LeaveStatus;
  reason: string | null;
  rejectionReason: string | null;
  hrDecidedAt: string | null;
  managerDecidedAt: string | null;
}

export interface CreateLeaveRequestDto {
  leave_type_id: string;
  start_date: string;
  end_date: string;
  reason?: string;
  employee_id?: string;
}

export interface DecisionDto {
  decision: "approve" | "reject";
  reason?: string;
  confirm_excess_deduction?: boolean;
}

// ---------- §5 short leaves ----------
export interface ShortLeaveDto {
  id: string;
  employee_id?: string;
  employee_code: string;
  employee_full_name: string;
  branch_id?: string;
  request_date: string;
  start_time: string;
  end_time: string;
  minutes: number;
  status: LeaveStatus;
  reason?: string | null;
  rejection_reason?: string | null;
  converted_period: string | null;
}

export interface ShortLeave {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  date: string;
  startTime: string;
  endTime: string;
  minutes: number;
  status: LeaveStatus;
  reason: string | null;
  rejectionReason: string | null;
  convertedPeriod: string | null;
}

export interface CreateShortLeaveDto {
  request_date: string;
  start_time: string;
  end_time: string;
  reason?: string;
  employee_id?: string;
}

export interface ConversionResultDto {
  period: string;
  processed: {
    employee_id: string;
    requested_minutes: number;
    carried_in_minutes: number;
    day_minutes: number;
    converted_days: number;
    deducted_from_leave_days: string;
    salary_deduction_days: string;
    carried_out_minutes: number;
  }[];
  skipped: { employee_id: string; code: string }[];
}

// ---------- §6 absences ----------
export interface AbsenceDto {
  id: string;
  employee_id?: string;
  employee_code: string;
  employee_full_name: string;
  branch_id?: string;
  work_date: string;
  deducted_leave_days: string;
  salary_deduction_days: string;
  voided_at: string | null;
  void_reason: string | null;
}

export interface Absence {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  workDate: string;
  leaveDays: number;
  salaryDays: number;
  voidedAt: string | null;
  voidReason: string | null;
}

export interface AbsenceRunResultDto {
  created: number;
  voided: number;
  postponed: { employee_id: string; work_date: string; code: string }[];
  needs_review: { employee_id: string; consecutive_days: number }[];
}

// ---------- §7 lateness ----------
export const PENALTY_TYPES = ["warning", "written_warning", "salary_deduction"] as const;

export type PenaltyType = (typeof PENALTY_TYPES)[number];

export interface LatenessTierDto {
  min_occurrences: number;
  penalty_type: PenaltyType;
  penalty_days?: string | number | null;
}

export interface LatenessTier {
  minOccurrences: number;
  penaltyType: PenaltyType;
  penaltyDays: number | null;
}

export interface LatenessPolicyDto {
  tiers: LatenessTierDto[];
}

export interface EvaluateResultDto {
  created: number;
  cancelled: number;
  employees: { employee_id: string; late_days: number }[];
}
