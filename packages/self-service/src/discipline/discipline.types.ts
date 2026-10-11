/*
 * ==========================================
 * PENALTIES & INCENTIVES
 * (HR v1.1 §8 + v1.2 §0)
 * ==========================================
 *
 * Money comes as strings ("50.0000"), days
 * as strings ("0.50"), the payroll month as
 * the first day ("2026-09-01"). Mapped to
 * numbers and "YYYY-MM" here.
 */
export const DISCIPLINE_CATEGORIES = ["warning", "written_warning", "deduction", "bonus"] as const;

export type DisciplineCategory = (typeof DISCIPLINE_CATEGORIES)[number];

export type DisciplineType = "penalty" | "incentive";

export const DISCIPLINE_STATUSES = ["pending_approval", "approved", "rejected", "cancelled"] as const;

export type DisciplineStatus = (typeof DISCIPLINE_STATUSES)[number];

export type DisciplineSource = "manual" | "lateness_policy";

export interface DisciplineDto {
  id: string;
  employee_id?: string;
  employee_code: string;
  employee_full_name: string;
  branch_id?: string;
  action_type: DisciplineType;
  category: DisciplineCategory;
  reason: string;
  amount: string | null;
  days: string | null;
  period_month: string;
  original_period_month?: string | null;
  is_recurring?: boolean;
  source: DisciplineSource;
  lateness_tier_level: number | null;
  lateness_count: number | null;
  status: DisciplineStatus;
  decided_by: string | null;
  decided_at: string | null;
  rejection_reason: string | null;
  created_at?: string;
}

export interface Discipline {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  type: DisciplineType;
  category: DisciplineCategory;
  reason: string;
  amount: number | null;
  days: number | null;
  /*
   * "YYYY-MM"
   */
  period: string;
  /*
   * The closed month it was moved from
   * ("YYYY-MM"), or null.
   */
  movedFrom: string | null;
  recurring: boolean;
  source: DisciplineSource;
  latenessLevel: number | null;
  latenessCount: number | null;
  status: DisciplineStatus;
  decidedAt: string | null;
  rejectionReason: string | null;
  createdAt: string | null;
}

export interface CreateDisciplineDto {
  employee_id: string;
  category: DisciplineCategory;
  reason: string;
  amount?: number;
  days?: number;
  /*
   * "YYYY-MM"
   */
  period?: string;
  is_recurring?: boolean;
}

export interface DisciplineDecisionDto {
  decision: "approve" | "reject";
  reason?: string;
}
