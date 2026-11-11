import type {
  DailySummary,
  DailySummaryDto,
} from "../attendance/attendance.types";

/*
 * ==========================================
 * MONTHLY ATTENDANCE SHEET (HR v1.1 §9)
 * ==========================================
 *
 * generate ─► draft ─(manager)─► manager_approved ─(HR)─► approved 🔒
 *               ▲                        │
 *               └────────(HR reject)─────┘
 *
 * A rejected sheet is a draft again, with the
 * rejection reason.
 */
export const SHEET_STATUSES = ["draft", "manager_approved", "approved"] as const;

export type SheetStatus = (typeof SHEET_STATUSES)[number];

export interface SheetPendingDto {
  corrections: number;
  overtime: number;
  leaves: number;
  short_leaves: number;
}

export interface MonthlySheetDto {
  id: string;
  employee_id?: string;
  employee_code: string;
  employee_full_name: string;
  branch_id?: string;
  period_month: string;
  status: SheetStatus;
  scheduled_days: number;
  worked_days: number;
  net_minutes: number;
  late_days: number;
  late_minutes: number;
  early_leave_minutes: number;
  approved_overtime_minutes: number;
  approved_overtime_weighted_minutes: string;
  absence_days: number;
  paid_leave_days: string;
  unpaid_leave_days: string;
  short_leave_minutes: number;
  incomplete_days: number;
  manager_approved_by: string | null;
  manager_approved_at?: string | null;
  hr_approved_by: string | null;
  hr_approved_at?: string | null;
  rejection_reason: string | null;
  /*
   * P3 §5: why a month with no worked days was
   * approved anyway.
   */
  zero_work_reason?: string | null;
  days?: DailySummaryDto[];
  pending?: SheetPendingDto;
}

export interface SheetPending {
  corrections: number;
  overtime: number;
  leaves: number;
  shortLeaves: number;
}

export interface MonthlySheet {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  /*
   * "YYYY-MM"
   */
  period: string;
  status: SheetStatus;
  scheduledDays: number;
  workedDays: number;
  net: number;
  lateDays: number;
  late: number;
  earlyLeave: number;
  overtime: number;
  overtimeWeighted: number;
  absenceDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  shortLeave: number;
  incompleteDays: number;
  managerApproved: boolean;
  managerApprovedAt: string | null;
  hrApproved: boolean;
  hrApprovedAt: string | null;
  rejectionReason: string | null;
  zeroWorkReason: string | null;
  /*
   * Only on GET /:id.
   */
  days: DailySummary[];
  pending: SheetPending | null;
}

export interface GenerateResult {
  period: string;
  generated: number;
  keptApproved: number;
}
