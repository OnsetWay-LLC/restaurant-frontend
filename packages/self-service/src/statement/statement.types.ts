/*
 * ==========================================
 * EMPLOYEE ACCOUNT STATEMENT
 * ==========================================
 *
 * Weekly edits v2 §4:
 *   GET /hr/employees/:id/account-statement?from&to   hr.payroll.view + branch
 *   GET /hr/me/account-statement?from&to              the employee themself
 *
 * Two running balances:
 *   salary owed to the employee   (positive = we owe them)
 *   advance owed by the employee  (positive = they owe us)
 *
 * Amounts arrive as text with 4 decimals.
 */
export const STATEMENT_LINE_TYPES = ["payslip", "advance", "voucher"] as const;

export type StatementLineType = (typeof STATEMENT_LINE_TYPES)[number];

export interface StatementBalancesDto {
  salary_owed_to_employee: string;
  advance_owed_by_employee: string;
}

export interface StatementPayslipDto {
  period_month: string;
  net_pay: string;
  gross_pay: string;
  attendance_deduction: string;
  penalty: string;
  employee_social_security: string;
  advance_installment: string;
}

export interface StatementLineDto {
  date: string;
  type: StatementLineType;
  reference: string | null;
  description: string | null;
  salary_change: string;
  advance_change: string;
  salary_balance: string;
  advance_balance: string;

  /*
   * Only on payslip lines.
   */
  payslip?: StatementPayslipDto | null;
  source_id: string | null;
}

export interface AccountStatementDto {
  employee: {
    id: string;
    employee_code: string;
    full_name: string;
    branch_id: string | null;
    employment_status: string;
    currency_code: string;
  };
  from: string | null;
  to: string;
  opening: StatementBalancesDto;
  lines: StatementLineDto[];
  closing: StatementBalancesDto;
  totals: {
    net_salary: string;
    salary_paid: string;
    advances_given: string;
    advances_recovered: string;
  };
}

export interface StatementBalances {
  salaryOwed: number;
  advanceOwed: number;
}

export interface StatementPayslip {
  period: string;
  net: number;
  gross: number;
  attendanceDeduction: number;
  penalty: number;
  socialSecurity: number;
  advanceInstallment: number;
}

export interface StatementLine {
  key: string;
  date: string;
  type: StatementLineType;
  reference: string | null;
  description: string | null;
  salaryChange: number;
  advanceChange: number;
  salaryBalance: number;
  advanceBalance: number;
  payslip: StatementPayslip | null;
}

export interface AccountStatement {
  employeeName: string;
  currency: string;
  from: string | null;
  to: string;
  opening: StatementBalances;
  lines: StatementLine[];
  closing: StatementBalances;
  totals: {
    netSalary: number;
    salaryPaid: number;
    advancesGiven: number;
    advancesRecovered: number;
  };
}

export interface StatementRange {
  /*
   * "" = from the beginning.
   */
  from: string;

  /*
   * "" = today (the server's default).
   */
  to: string;
}
