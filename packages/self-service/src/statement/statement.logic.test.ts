import { describe, expect, it } from "vitest";

import {
  isRangeBackwards,
  mapStatement,
  statementParams,
} from "./statement-logic";

import type { AccountStatementDto } from "./statement.types";

const dto: AccountStatementDto = {
  employee: { id: "e1", employee_code: "EMP-001", full_name: "Sara Nabil", branch_id: "b1", employment_status: "active", currency_code: "JOD" },
  from: null,
  to: "2026-10-28",
  opening: { salary_owed_to_employee: "0.0000", advance_owed_by_employee: "0.0000" },
  lines: [
    {
      date: "2026-09-05",
      type: "advance",
      reference: "ADV-0001",
      description: "Advance",
      salary_change: "0.0000",
      advance_change: "200.0000",
      salary_balance: "0.0000",
      advance_balance: "200.0000",
      source_id: "a1",
    },
    {
      date: "2026-09-30",
      type: "payslip",
      reference: "PR-2026-09",
      description: null,
      salary_change: "450.5000",
      advance_change: "-50.0000",
      salary_balance: "450.5000",
      advance_balance: "150.0000",
      payslip: {
        period_month: "2026-09",
        net_pay: "450.5000",
        gross_pay: "560.0000",
        attendance_deduction: "10.0000",
        penalty: "0.0000",
        employee_social_security: "49.5000",
        advance_installment: "50.0000",
      },
      source_id: "p1",
    },
    {
      date: "2026-10-01",
      type: "voucher",
      reference: "PV-1",
      description: "Paid",
      salary_change: "-450.5000",
      advance_change: "0.0000",
      salary_balance: "0.0000",
      advance_balance: "150.0000",
      // a voucher never carries a payslip
      payslip: null,
      source_id: "v1",
    },
  ],
  closing: { salary_owed_to_employee: "0.0000", advance_owed_by_employee: "150.0000" },
  totals: { net_salary: "450.5000", salary_paid: "450.5000", advances_given: "200.0000", advances_recovered: "50.0000" },
};

describe("account statement (weekly edits v2 §4)", () => {
  it("reads both balances, every line and the payslip breakdown", () => {
    const statement = mapStatement(dto);

    expect(statement.closing).toEqual({ salaryOwed: 0, advanceOwed: 150 });
    expect(statement.lines.map((line) => line.type)).toEqual(["advance", "payslip", "voucher"]);
    expect(statement.lines[1].payslip).toMatchObject({ period: "2026-09", net: 450.5, gross: 560, socialSecurity: 49.5, advanceInstallment: 50 });
    expect(statement.lines[0].payslip).toBeNull();
    expect(statement.lines[2].salaryChange).toBe(-450.5);
    expect(statement.totals).toEqual({ netSalary: 450.5, salaryPaid: 450.5, advancesGiven: 200, advancesRecovered: 50 });
    expect(new Set(statement.lines.map((line) => line.key)).size).toBe(3);
  });

  it("sends only the ends that are set, and catches a backwards range", () => {
    expect(statementParams({ from: "", to: "" })).toEqual({});
    expect(statementParams({ from: "2026-01-01", to: "" })).toEqual({ from: "2026-01-01" });
    expect(isRangeBackwards({ from: "2026-10-01", to: "2026-09-01" })).toBe(true);
    expect(isRangeBackwards({ from: "2026-09-01", to: "" })).toBe(false);
  });
});
