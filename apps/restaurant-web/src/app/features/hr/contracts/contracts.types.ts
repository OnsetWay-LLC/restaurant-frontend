/*
 * ==========================================
 * CONTRACTS (HR & Attendance v1.0 §6)
 * ==========================================
 *
 * One active contract per employee. Its
 * salary is copied to the employee.
 */
export const CONTRACT_TYPES = ["permanent", "fixed_term", "probation", "part_time"] as const;

export type ContractType = (typeof CONTRACT_TYPES)[number];

export type ContractStatus = "active" | "expired" | "terminated";

export interface ContractDto {
  id: string;
  employee_id: string;
  contract_type: ContractType;
  start_date: string;
  end_date: string | null;
  base_salary: string;
  currency_code: string | null;
  allowances: Record<string, number | string> | null;
  allowances_total: string | null;
  status: ContractStatus;
  previous_contract_id: string | null;
  renewed_by_contract_id: string | null;
  termination_date: string | null;
  termination_reason: string | null;
  notes: string | null;
  days_to_end: number | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string | null;
  /*
   * Only on GET /hr/contracts/expiring.
   */
  employee_code?: string;
  employee_full_name?: string;
  branch_id?: string;
}

export interface Allowance {
  name: string;
  amount: string;
}

export interface Contract {
  id: string;
  employeeId: string;
  type: ContractType;
  startDate: string;
  endDate: string | null;
  baseSalary: string;
  currencyCode: string | null;
  allowances: Allowance[];
  allowancesTotal: string;
  status: ContractStatus;
  previousId: string | null;
  renewedById: string | null;
  terminationDate: string | null;
  terminationReason: string | null;
  notes: string | null;
  daysToEnd: number | null;
  createdAt: string;
  employeeCode: string | null;
  employeeName: string | null;
  branchId: string | null;
}

export interface CreateContractRequestDto {
  contract_type: ContractType;
  start_date: string;
  end_date?: string;
  base_salary: number;
  allowances?: Record<string, number>;
  notes?: string;
}

export type RenewContractRequestDto = Omit<Partial<CreateContractRequestDto>, "start_date"> & {
  start_date: string;
};

export interface TerminateContractRequestDto {
  termination_date: string;
  reason: string;
}

export interface ExpiringContractsParams {
  withinDays: number;
  branchId?: string;
  page: number;
  limit: number;
}
