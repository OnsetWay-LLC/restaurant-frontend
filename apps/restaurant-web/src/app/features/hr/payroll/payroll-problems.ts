import {
  toApiError,
} from "@onsetway/api-client";

/*
 * ==========================================
 * PAYROLL — WHAT STOPPED IT, AND WHERE TO FIX
 * ==========================================
 *
 * Some refusals carry who / what is in the
 * way (HR v1.1 §10.3). Instead of a toast,
 * the run page shows them with a link to the
 * screen that settles them:
 *
 * - ATTENDANCE_NOT_APPROVED → the employees
 *   whose monthly sheet isn't approved (or is
 *   missing) → the monthly sheets of that month
 * - NEGATIVE_NET_PAY → the employees whose net
 *   is below zero → their file
 * - STATUTORY_CONFIG_MISSING → social security
 *   rates
 * - HEAD_OFFICE_NOT_FOUND → branches
 * - ACCOUNT_MAPPING_MISSING → account mappings
 *   (which key)
 * - PERIOD_CLOSED / FISCAL_YEAR_NOT_CONFIGURED
 *   → fiscal periods
 */
export interface ProblemEmployee {
  id: string;
  code: string;
  name: string | null;
  sheetStatus: string | null;
  net: number | null;
}

export interface PayrollProblem {
  code: string;
  employees: ProblemEmployee[];
  mappingKey: string | null;
  /*
   * Where it's fixed (Restaurant app path).
   */
  fixHref: string | null;
}

const FIX: Record<string, (period: string) => string> = {
  ATTENDANCE_NOT_APPROVED: (period) => `/attendance/monthly-sheets?period=${period}`,
  STATUTORY_CONFIG_MISSING: () => "/settings/social-security",
  HEAD_OFFICE_NOT_FOUND: () => "/organization/branches",
  ACCOUNT_MAPPING_MISSING: () => "/accounting/mappings",
  PERIOD_CLOSED: () => "/accounting/periods",
  FISCAL_YEAR_NOT_CONFIGURED: () => "/accounting/periods",
  NEGATIVE_NET_PAY: () => "",
};

export const PROBLEM_CODES = Object.keys(FIX);

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

export function payrollProblem(error: unknown, period: string): PayrollProblem | null {
  const apiError = toApiError(error);
  const code = apiError.code;

  if (!code || !(code in FIX)) return null;

  const data = (apiError.data ?? {}) as Record<string, unknown>;
  const list = Array.isArray(data.employees) ? (data.employees as Record<string, unknown>[]) : [];

  return {
    code,
    employees: list.map((row) => ({
      id: String(row.employee_id ?? ""),
      code: String(row.employee_code ?? ""),
      name: text(row.full_name),
      sheetStatus: text(row.sheet_status),
      net: row.net_pay === undefined || row.net_pay === null ? null : Number(row.net_pay),
    })),
    mappingKey: text(data.mapping_key),
    fixHref: FIX[code](period) || null,
  };
}
