/*
 * ==========================================
 * PAYROLL (HR v1.1 §10 + v1.2 §0, §3)
 * ==========================================
 *
 * One run per month, made at the head office,
 * for the employees of every branch:
 *
 *   create ─► draft ─calculate (again and again)─► draft ─submit─► pending_approval ─approve─► posted 🔒
 *               ▲                                                       │
 *               └───────────────────reject { reason }───────────────────┘
 *   draft / pending_approval ─cancel─► cancelled
 *
 * gross = base + allowances + overtime + bonuses − attendance deductions − penalties
 * social security base = base + allowances + recurring bonuses (v1.2)
 * net = gross − employee social security − advance installments (v1.2)
 *
 * Money and decimal days come back as strings
 * ("700.0000"); the models hold numbers.
 */
export const RUN_STATUSES = ["draft", "pending_approval", "posted", "cancelled"] as const;

export type RunStatus = (typeof RUN_STATUSES)[number];

export const PAYROLL_WARNINGS = [
  "NEGATIVE_NET_PAY",
  "MISSING_BANK_IBAN",
  "ADVANCE_PARTIALLY_DEDUCTED",
  "PARTIAL_MONTH",
  "ZERO_BASE_SALARY",
] as const;

export type PayrollWarning = (typeof PAYROLL_WARNINGS)[number];

// ---------- settings (§10.1 + v1.2 §3) ----------
export type EosBasis = "base_salary" | "base_plus_allowances";

export interface PayrollSettingsDto {
  id: number;
  day_divisor: number;
  hours_per_day: string;
  eos_basis?: EosBasis;
  eos_days_per_year?: string;
  eos_min_service_months?: number;
  eos_prorate_partial_year?: boolean;
  updated_by: string | null;
  updated_at: string | null;
}

export interface PayrollSettings {
  dayDivisor: number;
  hoursPerDay: number;
  eosBasis: EosBasis;
  eosDaysPerYear: number;
  eosMinServiceMonths: number;
  eosProrate: boolean;
  updatedAt: string | null;
}

export interface UpdatePayrollSettingsDto {
  day_divisor?: number;
  hours_per_day?: number;
  eos_basis?: EosBasis;
  eos_days_per_year?: number;
  eos_min_service_months?: number;
  eos_prorate_partial_year?: boolean;
}

// ---------- social security rates (§10.2) ----------
export interface SsRateDto {
  id: string;
  effective_from: string;
  employee_rate: string;
  employer_rate: string;
  notes: string | null;
}

export interface SsRatesDto {
  current: SsRateDto | null;
  history: SsRateDto[];
}

export interface SsRate {
  id: string;
  effectiveFrom: string;
  employeeRate: number;
  employerRate: number;
  notes: string | null;
}

export interface SsRates {
  current: SsRate | null;
  history: SsRate[];
}

export interface CreateSsRateDto {
  effective_from: string;
  employee_rate: number;
  employer_rate: number;
  notes?: string;
}

// ---------- runs (§10.3) ----------
export interface PayrollRunDto {
  id: string;
  period_month: string;
  branch_id: string;
  status: RunStatus;
  employee_count: number;
  currency_code: string;
  total_earnings: string;
  total_deductions: string;
  total_gross: string;
  total_employee_ss: string;
  total_employer_ss: string;
  total_net: string;
  total_advance_deductions?: string;
  ss_employee_rate: string | null;
  ss_employer_rate: string | null;
  day_divisor: number | null;
  hours_per_day: string | null;
  journal_entry_id: string | null;
  calculated_at: string | null;
  calculated_by: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
  rejection_reason: string | null;
  cancelled_at: string | null;
  cancelled_by: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PayrollRun {
  id: string;
  /*
   * "YYYY-MM"
   */
  period: string;
  branchId: string;
  status: RunStatus;
  employeeCount: number;
  currency: string;
  totalEarnings: number;
  totalDeductions: number;
  totalGross: number;
  totalEmployeeSs: number;
  totalEmployerSs: number;
  totalAdvances: number;
  totalNet: number;
  ssEmployeeRate: number | null;
  ssEmployerRate: number | null;
  dayDivisor: number | null;
  hoursPerDay: number | null;
  journalEntryId: string | null;
  calculatedAt: string | null;
  submittedAt: string | null;
  submittedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface RunWarningDto {
  employee_id: string;
  employee_code: string;
  code: string;
}

/*
 * P3 §5: an employee without an approved
 * monthly sheet is skipped; the rest are
 * calculated.
 */
export interface SkippedEmployeeDto {
  employee_id: string;
  employee_code?: string | null;
  full_name?: string | null;
  branch_id?: string | null;
  sheet_status?: string | null;
  reason: string;
}

export interface CalculateResultDto {
  run: PayrollRunDto;
  lines_calculated: number;
  warnings: RunWarningDto[];
  skipped?: SkippedEmployeeDto[];
}

export interface RunWarning {
  employeeId: string;
  employeeCode: string;
  code: string;
}

export interface SkippedEmployee {
  employeeId: string;
  employeeCode: string;
  fullName: string;
  branchId: string | null;
  sheetStatus: string | null;
  reason: string;
}

export interface CalculateResult {
  run: PayrollRun;
  linesCalculated: number;
  warnings: RunWarning[];
  skipped: SkippedEmployee[];
}

// ---------- lines (§10.3) ----------
export type ComponentType = "earning" | "deduction" | "info";

export interface PayComponentDto {
  code: string;
  type: ComponentType;
  label: string;
  amount: string;
  days?: string;
  source_id?: string;
}

export interface PayComponent {
  code: string;
  type: ComponentType;
  label: string;
  amount: number;
  days: number | null;
  sourceId: string | null;
}

export interface PayrollLineDto {
  id: string;
  payroll_run_id: string;
  employee_id: string;
  branch_id: string;
  employee_code: string;
  employee_full_name: string;
  payable_days: string;
  base_salary: string;
  allowances_amount: string;
  overtime_amount: string;
  bonus_amount: string;
  attendance_deduction_amount: string;
  penalty_amount: string;
  advance_deduction_amount?: string;
  gross_pay: string;
  social_security_base: string;
  employee_ss: string;
  employer_ss: string;
  net_pay: string;
  day_value: string;
  hour_value: string;
  bank_name: string | null;
  bank_iban: string | null;
  warnings?: (string | { code: string })[];
  components?: PayComponentDto[];
  /*
   * Only on GET /hr/me/payslips.
   */
  period_month?: string;
}

export interface PayrollLine {
  id: string;
  runId: string;
  employeeId: string;
  branchId: string;
  employeeCode: string;
  employeeName: string;
  /*
   * "YYYY-MM" — payslips only.
   */
  period: string | null;
  payableDays: number;
  baseSalary: number;
  allowances: number;
  overtime: number;
  bonuses: number;
  attendanceDeductions: number;
  penalties: number;
  advances: number;
  gross: number;
  ssBase: number;
  employeeSs: number;
  employerSs: number;
  net: number;
  dayValue: number;
  hourValue: number;
  bankName: string | null;
  bankIban: string | null;
  warnings: string[];
  components: PayComponent[];
}

// ---------- bank file (§10.4) ----------
export interface BankSummaryDto {
  filename: string;
  included: number;
  total_amount: string;
  exceptions: { employee_id: string; employee_code: string; full_name: string; net_pay: string }[];
}

export interface BankSummary {
  filename: string;
  included: number;
  total: number;
  exceptions: { employeeId: string; employeeCode: string; name: string; net: number }[];
}

// ---------- end of service (v1.2 §3) ----------
export interface EndOfServiceDto {
  employee_id: string;
  employee_code: string;
  full_name: string;
  employment_status: string;
  hire_date: string;
  end_date: string;
  service_days: number;
  service_months: number;
  service_years: string;
  counted_years: string;
  basis: EosBasis;
  base_salary: string;
  allowances: string;
  basis_amount: string;
  day_value: string;
  days_per_year: string;
  min_service_months: number;
  prorate_partial_year: boolean;
  entitled: boolean;
  amount: string;
  currency_code: string;
}

export interface EndOfService {
  employeeId: string;
  status: string;
  hireDate: string;
  endDate: string;
  serviceDays: number;
  serviceMonths: number;
  serviceYears: number;
  countedYears: number;
  basis: EosBasis;
  baseSalary: number;
  allowances: number;
  basisAmount: number;
  dayValue: number;
  daysPerYear: number;
  minServiceMonths: number;
  prorate: boolean;
  entitled: boolean;
  amount: number;
  currency: string;
}
