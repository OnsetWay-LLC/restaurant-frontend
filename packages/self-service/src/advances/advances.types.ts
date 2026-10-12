/*
 * ==========================================
 * EMPLOYEE ADVANCES (HR v1.2 §2)
 * ==========================================
 *
 * pending_manager ─(manager)→ pending_hr ─(HR + repayment plan)→ approved
 *   ─(accountant pays out)→ disbursed ─(payroll / cash)→ settled
 * pending_* ──reject──► rejected
 * pending_* (owner) / approved (HR) ──cancel──► cancelled
 *
 * Money comes as strings with 4 decimals
 * ("100.0000"), months as their first day
 * ("2026-10-01"). Mapped to numbers and
 * "YYYY-MM" here.
 */
export const ADVANCE_STATUSES = [
  "pending_manager",
  "pending_hr",
  "approved",
  "disbursed",
  "settled",
  "rejected",
  "cancelled",
] as const;

export type AdvanceStatus = (typeof ADVANCE_STATUSES)[number];

export const PLAN_TYPES = ["installments", "single_payment", "manual_cash"] as const;

export type PlanType = (typeof PLAN_TYPES)[number];

export type InstallmentStatus = "upcoming" | "paid" | "cancelled";

export type RepaymentSource = "payroll_deduction" | "manual_cash";

export interface InstallmentDto {
  id: string;
  installment_number: number;
  due_month: string;
  expected_amount: string;
  paid_amount: string;
  status: InstallmentStatus;
  payroll_run_id: string | null;
}

export interface AdvanceTransactionDto {
  id: string;
  line_id: string | null;
  amount: string;
  source: RepaymentSource;
  payroll_run_id: string | null;
  account_id: string | null;
  reference: string | null;
  journal_entry_id: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface AdvanceDto {
  id: string;
  request_number: string;
  employee_id: string;
  employee_code: string;
  employee_full_name: string;
  branch_id: string;
  amount: string;
  reason: string;
  needed_by: string | null;
  status: AdvanceStatus;
  plan_type: PlanType | null;
  installments_count: number | null;
  first_due_month: string | null;
  remaining_balance: string;
  manager_decided_by: string | null;
  manager_decided_at: string | null;
  manager_note: string | null;
  hr_decided_by: string | null;
  hr_decided_at: string | null;
  hr_note: string | null;
  rejection_reason: string | null;
  rejected_by: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
  disbursement_account_id: string | null;
  disbursement_reference: string | null;
  disbursement_journal_entry_id: string | null;
  disbursed_by: string | null;
  disbursed_at: string | null;
  settled_at: string | null;
  created_by: string | null;
  created_at: string;
  lines?: InstallmentDto[];
  transactions?: AdvanceTransactionDto[];
}

export interface Installment {
  id: string;
  number: number;
  /*
   * "YYYY-MM"
   */
  month: string;
  expected: number;
  paid: number;
  left: number;
  status: InstallmentStatus;
  payrollRunId: string | null;
}

export interface AdvanceTransaction {
  id: string;
  amount: number;
  source: RepaymentSource;
  payrollRunId: string | null;
  reference: string | null;
  journalEntryId: string | null;
  at: string;
}

export interface Advance {
  id: string;
  number: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  branchId: string;
  amount: number;
  reason: string;
  neededBy: string | null;
  status: AdvanceStatus;
  planType: PlanType | null;
  installmentsCount: number | null;
  /*
   * "YYYY-MM"
   */
  firstDueMonth: string | null;
  remaining: number;
  managerDecidedAt: string | null;
  managerNote: string | null;
  hrDecidedAt: string | null;
  hrNote: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  disbursementReference: string | null;
  disbursementEntryId: string | null;
  disbursedAt: string | null;
  settledAt: string | null;
  createdAt: string;
  lines: Installment[];
  transactions: AdvanceTransaction[];
}

export interface CreateAdvanceDto {
  amount: number;
  reason: string;
  needed_by?: string;
  employee_id?: string;
}

export interface HrApproveDto {
  plan_type: PlanType;
  installments_count?: number;
  /*
   * "YYYY-MM"
   */
  first_due_month?: string;
  note?: string;
}

export interface DisburseDto {
  account_id: string;
  reference?: string;
}

export interface RepaymentDto {
  amount: number;
  account_id: string;
  reference?: string;
}
