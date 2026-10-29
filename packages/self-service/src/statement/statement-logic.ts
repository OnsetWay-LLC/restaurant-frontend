import type {
  AccountStatement,
  AccountStatementDto,
  StatementBalances,
  StatementBalancesDto,
  StatementLine,
  StatementPayslipDto,
  StatementRange,
} from "./statement.types";

const amount = (value: string | number | null | undefined): number => {
  const number = Number(value ?? 0);

  return Number.isFinite(number) ? number : 0;
};

function mapBalances(dto: StatementBalancesDto | null | undefined): StatementBalances {
  return {
    salaryOwed: amount(dto?.salary_owed_to_employee),
    advanceOwed: amount(dto?.advance_owed_by_employee),
  };
}

function mapPayslip(dto: StatementPayslipDto) {
  return {
    period: dto.period_month,
    net: amount(dto.net_pay),
    gross: amount(dto.gross_pay),
    attendanceDeduction: amount(dto.attendance_deduction),
    penalty: amount(dto.penalty),
    socialSecurity: amount(dto.employee_social_security),
    advanceInstallment: amount(dto.advance_installment),
  };
}

export function mapStatement(dto: AccountStatementDto): AccountStatement {
  return {
    employeeName: dto.employee.full_name,
    currency: dto.employee.currency_code || "JOD",
    from: dto.from,
    to: dto.to,
    opening: mapBalances(dto.opening),
    closing: mapBalances(dto.closing),
    lines: dto.lines.map(
      (line, index): StatementLine => ({
        key: `${line.date}-${line.type}-${line.source_id ?? index}-${index}`,
        date: line.date,
        type: line.type,
        reference: line.reference,
        description: line.description,
        salaryChange: amount(line.salary_change),
        advanceChange: amount(line.advance_change),
        salaryBalance: amount(line.salary_balance),
        advanceBalance: amount(line.advance_balance),
        // the breakdown only belongs to payslips
        payslip: line.type === "payslip" && line.payslip ? mapPayslip(line.payslip) : null,
      }),
    ),
    totals: {
      netSalary: amount(dto.totals.net_salary),
      salaryPaid: amount(dto.totals.salary_paid),
      advancesGiven: amount(dto.totals.advances_given),
      advancesRecovered: amount(dto.totals.advances_recovered),
    },
  };
}

/*
 * Query string: an empty end is left out.
 */
export function statementParams(range: StatementRange): Record<string, string> {
  const params: Record<string, string> = {};

  if (range.from) {
    params.from = range.from;
  }

  if (range.to) {
    params.to = range.to;
  }

  return params;
}

/*
 * "To" before "from" (the server answers
 * INVALID_DATE_RANGE): caught before asking.
 */
export function isRangeBackwards(range: StatementRange): boolean {
  return Boolean(range.from && range.to && range.to < range.from);
}
