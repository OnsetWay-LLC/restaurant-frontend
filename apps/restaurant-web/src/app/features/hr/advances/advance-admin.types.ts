import type {
  AdvanceStatus,
  PercentageBase,
} from "@onsetway/self-service";

/*
 * ==========================================
 * ADVANCES — POLICY, FOLLOW-UP, PLAN CHANGES
 * (W3 HR §1, §3, §4)
 * ==========================================
 *
 * Money comes as strings with 4 decimals,
 * months as their first day ("2026-10-01").
 * Mapped to numbers and "YYYY-MM" here.
 */

// ---------- §1 policy ----------
export const MAX_AMOUNT_TYPES = ["none", "fixed", "percent_of_salary"] as const;

export type MaxAmountType = (typeof MAX_AMOUNT_TYPES)[number];

export const ENFORCEMENTS = ["block", "warn"] as const;

export type Enforcement = (typeof ENFORCEMENTS)[number];

export const PERCENTAGE_BASES = ["gross", "net"] as const;

type Num = string | number | null | undefined;

export interface AdvancePolicyDto {
  id: string;
  /*
   * null = the restaurant's default policy
   */
  branch_id: string | null;
  branch_name?: string | null;
  is_active: boolean;
  max_amount_type: MaxAmountType;
  max_amount_value?: Num;
  min_service_months?: number | null;
  max_concurrent?: number | null;
  max_installments?: number | null;
  max_percent_of_salary?: Num;
  percentage_base?: PercentageBase | null;
  min_net_salary?: Num;
  max_deferrals?: number | null;
  enforcement: Enforcement;
  updated_at?: string | null;
}

export interface AdvancePolicy {
  id: string;
  branchId: string | null;
  branchName: string | null;
  active: boolean;
  maxAmountType: MaxAmountType;
  maxAmountValue: number | null;
  minServiceMonths: number | null;
  maxConcurrent: number | null;
  maxInstallments: number | null;
  maxPercentOfSalary: number | null;
  percentageBase: PercentageBase;
  minNetSalary: number | null;
  maxDeferrals: number;
  enforcement: Enforcement;
  updatedAt: string | null;
}

export interface AdvancePolicyRequestDto {
  branch_id?: string;
  is_active: boolean;
  max_amount_type: MaxAmountType;
  max_amount_value?: number;
  min_service_months?: number;
  max_concurrent?: number;
  max_installments?: number;
  max_percent_of_salary?: number;
  percentage_base: PercentageBase;
  min_net_salary?: number;
  max_deferrals: number;
  enforcement: Enforcement;
}

export interface SavePolicyResultDto {
  policy: AdvancePolicyDto;
  existing_over_limit?: number | null;
}

// ---------- §3 follow-up ----------
export interface AdvanceDashboardDto {
  outstanding?: {
    advances?: number | null;
    debtor_employees?: number | null;
    total_balance?: Num;
  } | null;
  by_status?: {
    status: AdvanceStatus;
    count?: number | null;
    total_amount?: Num;
    amount?: Num;
  }[] | null;
  overdue?: {
    installments?: number | null;
    employees?: number | null;
    amount?: Num;
  } | null;
  due_this_month?:
    | Num
    | {
        installments?: number | null;
        count?: number | null;
        amount?: Num;
        total?: Num;
      };
}

export interface AdvanceDashboard {
  outstanding: {
    advances: number;
    employees: number;
    balance: number;
  };
  byStatus: {
    status: AdvanceStatus;
    count: number;
    amount: number | null;
  }[];
  overdue: {
    installments: number;
    employees: number;
    amount: number;
  };
  dueThisMonth: {
    installments: number | null;
    amount: number;
  };
}

export interface OverdueLineDto {
  line_id: string;
  advance_id: string;
  request_number: string;
  employee_id: string;
  employee_code?: string | null;
  employee_full_name: string;
  branch_id: string;
  installment_number: number;
  due_month: string;
  expected_amount: Num;
  paid_amount: Num;
  outstanding: Num;
  months_overdue: number;
}

export interface OverdueLine {
  lineId: string;
  advanceId: string;
  number: string;
  employeeId: string;
  employeeName: string;
  branchId: string;
  installmentNumber: number;
  /*
   * "YYYY-MM"
   */
  month: string;
  expected: number;
  paid: number;
  outstanding: number;
  monthsOverdue: number;
}

// ---------- §4 plan change & deferral ----------
export const RESCHEDULE_PLAN_TYPES = ["installments", "single_payment", "percent_salary"] as const;

export type ReschedulePlanType = (typeof RESCHEDULE_PLAN_TYPES)[number];

export interface RescheduleDto {
  plan_type: ReschedulePlanType;
  installments_count?: number;
  percent_of_salary?: number;
  /*
   * "YYYY-MM"
   */
  first_due_month: string;
  reason: string;
}

export interface DeferDto {
  months?: number;
  reason: string;
}

/*
 * The plan before / after a change. Only the
 * fields we show are read; anything missing
 * is left out.
 */
export interface PlanSnapshotDto {
  plan_type?: string | null;
  installments_count?: number | null;
  percent_of_salary?: Num;
  first_due_month?: string | null;
  due_month?: string | null;
  months?: number | null;
}

export interface PlanChangeDto {
  id: string;
  change_type?: string | null;
  action?: string | null;
  old_plan?: PlanSnapshotDto | null;
  new_plan?: PlanSnapshotDto | null;
  old_value?: PlanSnapshotDto | null;
  new_value?: PlanSnapshotDto | null;
  reason?: string | null;
  changed_by_name?: string | null;
  created_by_name?: string | null;
  user_name?: string | null;
  created_at?: string | null;
  changed_at?: string | null;
}

export interface PlanSnapshot {
  planType: string | null;
  installmentsCount: number | null;
  percentOfSalary: number | null;
  /*
   * "YYYY-MM"
   */
  firstMonth: string | null;
  months: number | null;
}

export interface PlanChange {
  id: string;
  kind: "reschedule" | "defer" | "other";
  before: PlanSnapshot | null;
  after: PlanSnapshot | null;
  reason: string | null;
  by: string | null;
  at: string | null;
}
