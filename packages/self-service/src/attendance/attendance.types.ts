/*
 * ==========================================
 * ATTENDANCE (HR & Attendance v1.0 §7–§11)
 * ==========================================
 *
 * Times are UTC timestamps (shown in the
 * branch's zone), minutes are whole numbers,
 * multipliers are strings ("1.50").
 */

// ---------- §7 branch settings ----------
export const CHECK_IN_MODES = ["ip", "gps", "ip_or_gps", "ip_and_gps"] as const;

export type CheckInMode = (typeof CHECK_IN_MODES)[number];

export interface BranchSettingsDto {
  branch_id: string;
  configured: boolean;
  check_in_mode: CheckInMode;
  allowed_ips: string[];
  center_lat: string | null;
  center_lng: string | null;
  radius_meters: number | null;
  accuracy_margin_meters: number | null;
  late_grace_minutes: number;
  early_leave_grace_minutes: number;
  default_standard_minutes: number;
  weekly_off_days: number[];
  overtime_min_threshold_minutes: number;
  normal_day_multiplier: string;
  weekly_off_multiplier: string;
  public_holiday_multiplier: string;
  updated_by: string | null;
  updated_at: string | null;
}

export type UpdateBranchSettingsDto = Partial<{
  check_in_mode: CheckInMode;
  allowed_ips: string[];
  center_lat: number | null;
  center_lng: number | null;
  radius_meters: number | null;
  accuracy_margin_meters: number | null;
  late_grace_minutes: number;
  early_leave_grace_minutes: number;
  default_standard_minutes: number;
  weekly_off_days: number[];
  overtime_min_threshold_minutes: number;
  normal_day_multiplier: number;
  weekly_off_multiplier: number;
  public_holiday_multiplier: number;
}>;

// ---------- §8 shift templates ----------
export type BreakType = "unpaid" | "paid";

export interface ShiftTemplateDto {
  id: string;
  branch_id: string;
  name: string;
  start_time: string;
  end_time: string;
  days_of_week: number[];
  standard_minutes: number;
  break_type: BreakType;
  break_max_minutes: number;
  late_grace_minutes: number | null;
  early_leave_grace_minutes: number | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string | null;
}

export interface ShiftTemplate {
  id: string;
  branchId: string;
  name: string;
  start: string;
  end: string;
  overnight: boolean;
  days: number[];
  standardMinutes: number;
  breakType: BreakType;
  breakMaxMinutes: number;
  lateGrace: number | null;
  earlyLeaveGrace: number | null;
  active: boolean;
}

export interface ShiftTemplateRequestDto {
  branch_id?: string;
  name?: string;
  start_time?: string;
  end_time?: string;
  days_of_week?: number[];
  standard_minutes?: number;
  break_type?: BreakType;
  break_max_minutes?: number;
  late_grace_minutes?: number | null;
  early_leave_grace_minutes?: number | null;
  is_active?: boolean;
}

// ---------- §8 assignments ----------
export interface ShiftAssignmentDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  shift_template_id: string;
  shift_template_name?: string;
  work_date: string;
  planned_start_at: string;
  planned_end_at: string;
  created_by: string;
  created_at: string;
}

export interface ShiftAssignment {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  templateId: string;
  templateName: string;
  workDate: string;
  startAt: string;
  endAt: string;
}

export interface BulkAssignResultDto {
  created: number;
  skipped: { employee_id: string; work_date: string; code: string }[];
}

// ---------- §9 punches ----------
export type PunchDirection = "check_in" | "check_out" | "break_start" | "break_end";

export type PunchState = "out" | "in" | "on_break";

export interface CheckInDto {
  id: string;
  employee_id: string;
  employee_code?: string;
  employee_full_name?: string;
  branch_id: string;
  work_date: string;
  shift_assignment_id: string | null;
  direction: PunchDirection;
  method: "self_service" | "correction";
  occurred_at: string;
  verified_by: "ip" | "gps" | "ip_and_gps" | "correction" | null;
  client_ip: string | null;
  geo_lat: string | number | null;
  geo_lng: string | number | null;
  distance_meters: number | null;
  voided_at: string | null;
}

export interface Punch {
  id: string;
  employeeId: string;
  employeeCode: string | null;
  employeeName: string | null;
  branchId: string;
  workDate: string;
  direction: PunchDirection;
  method: "self_service" | "correction";
  at: string;
  verifiedBy: CheckInDto["verified_by"];
  distance: number | null;
  voided: boolean;
}

// ---------- §11 daily summary ----------
export type DayType = "normal_day" | "weekly_off" | "public_holiday";

export type SummaryFlag = "absent" | "missing_check_out" | "break_auto_closed" | "unpaired_punch";

export interface DailySummaryDto {
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  work_date: string;
  shift_assignment_id: string | null;
  planned_start_at: string | null;
  planned_end_at: string | null;
  first_check_in_at: string | null;
  last_check_out_at: string | null;
  standard_minutes: number;
  worked_minutes: number;
  break_minutes: number;
  deducted_break_minutes: number;
  net_minutes: number;
  late_minutes: number;
  early_leave_minutes: number;
  overtime_minutes: number;
  day_type: DayType;
  status: "computed" | "flagged_for_review";
  flags: SummaryFlag[];
  computed_at: string;
}

export interface DailySummary {
  key: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  workDate: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  firstIn: string | null;
  lastOut: string | null;
  standard: number;
  worked: number;
  breaks: number;
  net: number;
  late: number;
  earlyLeave: number;
  overtime: number;
  dayType: DayType;
  flagged: boolean;
  flags: SummaryFlag[];
}

// ---------- §9 me/today ----------
export interface MeTodayDto {
  employee: { id: string; employee_code: string; full_name: string; branch_id: string };
  work_date: string;
  state: PunchState;
  allowed: PunchDirection[];
  check_in_mode: CheckInMode;
  assignment: ShiftAssignmentDto | null;
  punches: CheckInDto[];
  summary: DailySummaryDto | null;
}

export interface MeToday {
  employee: { id: string; code: string; name: string; branchId: string };
  workDate: string;
  state: PunchState;
  allowed: PunchDirection[];
  mode: CheckInMode;
  assignment: ShiftAssignment | null;
  punches: Punch[];
  summary: DailySummary | null;
}

export interface PunchRequestDto {
  direction: PunchDirection;
  geo_lat?: number;
  geo_lng?: number;
  geo_accuracy_meters?: number;
  client_generated_id: string;
  client_occurred_at: string;
}

// ---------- §10 corrections ----------
export type DecisionStatus = "pending_approval" | "approved" | "rejected";

export interface CorrectionDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  check_in_id: string | null;
  work_date: string;
  requested_direction: PunchDirection;
  requested_time: string;
  reason: string;
  status: DecisionStatus;
  approver_id: string | null;
  decided_at: string | null;
  rejection_reason: string | null;
  created_check_in_id: string | null;
  created_by: string;
  created_at: string;
}

export interface Correction {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  checkInId: string | null;
  workDate: string;
  direction: PunchDirection;
  requestedTime: string;
  reason: string;
  status: DecisionStatus;
  decidedAt: string | null;
  rejectionReason: string | null;
  createdBy: string;
  createdAt: string;
}

export interface CorrectionRequestDto {
  work_date: string;
  requested_direction: PunchDirection;
  requested_time: string;
  reason: string;
  check_in_id?: string;
}

// ---------- §11 overtime ----------
export interface OvertimeDto {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  work_date: string;
  overtime_minutes: number;
  day_type: DayType;
  multiplier: string;
  status: DecisionStatus;
  approver_id: string | null;
  decided_at: string | null;
  rejection_reason: string | null;
}

export interface Overtime {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  workDate: string;
  minutes: number;
  dayType: DayType;
  multiplier: string;
  status: DecisionStatus;
  decidedAt: string | null;
  rejectionReason: string | null;
}

export interface PageDto<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
}
