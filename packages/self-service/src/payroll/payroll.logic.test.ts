import { describe, expect, it } from "vitest";

import {
  componentSource,
  dayAndHour,
  defaultRunPeriod,
  eosBasisAmount,
  eosPreview,
  groupWarnings,
  lineBreakdown,
  mapCalculate,
  mapEndOfService,
  mapLine,
  mapRates,
  mapRun,
  payrollSettingsSchema,
  rateOn,
  recentYears,
  runActions,
  runForPeriod,
  runStage,
  ssRateSchema,
  ssShare,
  toSettingsPatch,
  toSsRateRequest,
} from "./payroll-logic";

import type { PayrollLineDto, PayrollRunDto, PayrollSettings } from "./payroll.types";

const runDto = (over: Partial<PayrollRunDto> = {}): PayrollRunDto => ({
  id: "r1",
  period_month: "2026-09-01",
  branch_id: "hq",
  status: "draft",
  employee_count: 3,
  currency_code: "JOD",
  total_earnings: "1622.3333",
  total_deductions: "23.3333",
  total_gross: "1599.0000",
  total_employee_ss: "112.3000",
  total_employer_ss: "213.3700",
  total_net: "1486.7000",
  total_advance_deductions: "0.0000",
  ss_employee_rate: "7.5000",
  ss_employer_rate: "14.2500",
  day_divisor: 30,
  hours_per_day: "8.00",
  journal_entry_id: null,
  calculated_at: null,
  calculated_by: null,
  submitted_at: null,
  submitted_by: null,
  approved_at: null,
  approved_by: null,
  rejection_reason: null,
  cancelled_at: null,
  cancelled_by: null,
  created_by: "u-hr",
  created_at: "2026-10-01T08:00:00.000Z",
  ...over,
});

const lineDto: PayrollLineDto = {
  id: "l1",
  payroll_run_id: "r1",
  employee_id: "e1",
  branch_id: "b1",
  employee_code: "EMP-00002",
  employee_full_name: "Ahmad Saleh",
  payable_days: "30.00",
  base_salary: "700.0000",
  allowances_amount: "0.0000",
  overtime_amount: "0.0000",
  bonus_amount: "50.0000",
  attendance_deduction_amount: "0.0000",
  penalty_amount: "23.3333",
  advance_deduction_amount: "100.0000",
  gross_pay: "726.6667",
  social_security_base: "700.0000",
  employee_ss: "52.5000",
  employer_ss: "99.7500",
  net_pay: "574.1667",
  day_value: "23.3333",
  hour_value: "2.9167",
  bank_name: "Arab Bank",
  bank_iban: "JO94",
  warnings: ["PARTIAL_MONTH", { code: "MISSING_BANK_IBAN" }],
  components: [
    { code: "base_salary", type: "earning", label: "Base salary", amount: "700.0000" },
    { code: "bonus", type: "earning", label: "مكافأة أداء", amount: "50.0000", source_id: "d1" },
    { code: "penalty", type: "deduction", label: "خصم يوم", amount: "23.3333", days: "1.00", source_id: "d2" },
    { code: "social_security_employee", type: "deduction", label: "SS", amount: "52.5000" },
    { code: "advance_installment", type: "deduction", label: "Advance ADV-000001", amount: "100.0000", source_id: "i1" },
    { code: "social_security_employer", type: "info", label: "SS company", amount: "99.7500" },
  ],
};

describe("mapping (HR v1.1 §10.3)", () => {
  it("a run: month as YYYY-MM, money as numbers, v1.2 advance total", () => {
    const run = mapRun(runDto({ total_advance_deductions: "40.5000" }));

    expect(run.period).toBe("2026-09");
    expect(run.totalNet).toBe(1486.7);
    expect(run.totalAdvances).toBe(40.5);
    expect(run.ssEmployeeRate).toBe(7.5);
    expect(run.hoursPerDay).toBe(8);
  });

  it("a run without the v1.2 field counts no advances", () => {
    const { total_advance_deductions: _omit, ...old } = runDto();

    expect(mapRun(old as PayrollRunDto).totalAdvances).toBe(0);
  });

  it("a line: numbers, components, warnings as codes (strings or objects)", () => {
    const line = mapLine(lineDto);

    expect(line.net).toBe(574.1667);
    expect(line.advances).toBe(100);
    expect(line.warnings).toEqual(["PARTIAL_MONTH", "MISSING_BANK_IBAN"]);
    expect(line.components[2]).toEqual({ code: "penalty", type: "deduction", label: "خصم يوم", amount: 23.3333, days: 1, sourceId: "d2" });
    expect(line.period).toBeNull();
    expect(mapLine({ ...lineDto, period_month: "2026-09-01" }).period).toBe("2026-09");
  });

  it("rates: newest first", () => {
    const rates = mapRates({
      current: { id: "b", effective_from: "2026-01-01", employee_rate: "7.5000", employer_rate: "14.2500", notes: null },
      history: [
        { id: "a", effective_from: "2025-01-01", employee_rate: "7.0000", employer_rate: "14.0000", notes: null },
        { id: "b", effective_from: "2026-01-01", employee_rate: "7.5000", employer_rate: "14.2500", notes: null },
      ],
    });

    expect(rates.current?.employeeRate).toBe(7.5);
    expect(rates.history.map((r) => r.id)).toEqual(["b", "a"]);
  });
});

describe("a payslip, explained", () => {
  it("earnings, deductions (incl. social security and the advance) and what the company pays", () => {
    const parts = lineBreakdown(mapLine(lineDto));

    expect(parts.earnings.map((c) => c.code)).toEqual(["base_salary", "bonus"]);
    expect(parts.deductions.map((c) => c.code)).toEqual(["penalty", "social_security_employee", "advance_installment"]);
    expect(parts.info.map((c) => c.code)).toEqual(["social_security_employer"]);
    expect(parts.totalEarnings).toBe(750);
    expect(parts.totalDeductions).toBe(175.8333);
  });

  it("what a component opens", () => {
    expect(componentSource("bonus")).toBe("discipline");
    expect(componentSource("recurring_bonus")).toBe("discipline");
    expect(componentSource("penalty")).toBe("discipline");
    expect(componentSource("advance_installment")).toBe("advance");
    expect(componentSource("overtime")).toBeNull();
  });
});

describe("a run's buttons", () => {
  const all = { create: true, calculate: true, approve: true, bankFile: true };

  it("draft, never calculated: calculate and cancel, no submit", () => {
    expect(runActions(mapRun(runDto()), all, "u-hr")).toMatchObject({ calculate: true, submit: false, approve: false, cancel: true });
  });

  it("draft, calculated: submit appears", () => {
    expect(runActions(mapRun(runDto({ calculated_at: "x" })), all, "u-hr").submit).toBe(true);
  });

  it("waiting: whoever submitted can't approve or send back (CANNOT_APPROVE_OWN_SUBMISSION)", () => {
    const run = mapRun(runDto({ status: "pending_approval", calculated_at: "x", submitted_by: "u-hr" }));

    expect(runActions(run, all, "u-hr")).toMatchObject({ approve: false, reject: false, ownSubmission: true, cancel: true });
    expect(runActions(run, all, "u-acc")).toMatchObject({ approve: true, reject: true, ownSubmission: false });
  });

  it("the accountant (approve only) can't calculate or cancel", () => {
    const perms = { create: false, calculate: false, approve: true, bankFile: true };

    expect(runActions(mapRun(runDto({ calculated_at: "x" })), perms, "u-acc")).toMatchObject({ calculate: false, submit: false, cancel: false });
  });

  it("approved: only the bank file; cancelled: nothing", () => {
    expect(runActions(mapRun(runDto({ status: "posted" })), all, "u")).toEqual({
      calculate: false, submit: false, approve: false, reject: false, cancel: false, bankFile: true, ownSubmission: false,
    });
    expect(Object.values(runActions(mapRun(runDto({ status: "cancelled" })), all, "u")).some(Boolean)).toBe(false);
  });

  it("the steps bar", () => {
    expect(runStage(mapRun(runDto()))).toBe("created");
    expect(runStage(mapRun(runDto({ calculated_at: "x" })))).toBe("calculated");
    expect(runStage(mapRun(runDto({ status: "pending_approval" })))).toBe("submitted");
    expect(runStage(mapRun(runDto({ status: "posted" })))).toBe("posted");
    expect(runStage(mapRun(runDto({ status: "cancelled" })))).toBe("cancelled");
  });
});

describe("one run a month", () => {
  const runs = [mapRun(runDto({ id: "old", status: "cancelled" })), mapRun(runDto({ id: "live" }))];

  it("a cancelled run doesn't count (PAYROLL_RUN_EXISTS)", () => {
    expect(runForPeriod(runs, "2026-09")?.id).toBe("live");
    expect(runForPeriod([runs[0]], "2026-09")).toBeUndefined();
    expect(runForPeriod(runs, "2026-08")).toBeUndefined();
  });

  it("last month by default, across the year", () => {
    expect(defaultRunPeriod("2026-10-12")).toBe("2026-09");
    expect(defaultRunPeriod("2026-01-05")).toBe("2025-12");
  });

  it("recent years for the filters", () => {
    expect(recentYears("2026-10-12")).toEqual([2026, 2025, 2024, 2023]);
  });
});

describe("warnings", () => {
  it("grouped, a negative net (blocks submission) first", () => {
    const groups = groupWarnings([
      { employeeId: "a", employeeCode: "E1", code: "MISSING_BANK_IBAN" },
      { employeeId: "b", employeeCode: "E2", code: "NEGATIVE_NET_PAY" },
      { employeeId: "c", employeeCode: "E3", code: "MISSING_BANK_IBAN" },
    ]);

    expect(groups.map((g) => [g.code, g.blocking, g.employees.length])).toEqual([
      ["NEGATIVE_NET_PAY", true, 1],
      ["MISSING_BANK_IBAN", false, 2],
    ]);
  });
});

describe("day / hour value and end of service (v1.2 §3)", () => {
  it("day = salary ÷ divisor, hour = day ÷ hours", () => {
    expect(dayAndHour(600, 30, 8)).toEqual({ day: 20, hour: 2.5 });
    expect(dayAndHour(700, 30, 8)).toEqual({ day: 23.3333, hour: 2.9167 });
    expect(dayAndHour(600, 0, 8)).toEqual({ day: 0, hour: 0 });
  });

  it("the contract's example: 520 on base salary, 644 days → 917.4795", () => {
    expect(eosPreview({ basisAmount: 520, dayDivisor: 30, daysPerYear: 30, serviceDays: 644, serviceMonths: 21, minServiceMonths: 12, prorate: true })).toEqual({
      years: 1.7644,
      dayValue: 17.3333,
      amount: 917.4795,
      entitled: true,
    });
  });

  it("whole years only when not prorated", () => {
    expect(eosPreview({ basisAmount: 520, dayDivisor: 30, daysPerYear: 30, serviceDays: 644, serviceMonths: 21, minServiceMonths: 12, prorate: false }).amount).toBe(520);
  });

  it("under the minimum service: nothing", () => {
    expect(eosPreview({ basisAmount: 520, dayDivisor: 30, daysPerYear: 30, serviceDays: 200, serviceMonths: 6, minServiceMonths: 12, prorate: true })).toMatchObject({ amount: 0, entitled: false });
  });

  it("the basis", () => {
    expect(eosBasisAmount("base_salary", 520, 75)).toBe(520);
    expect(eosBasisAmount("base_plus_allowances", 520, 75)).toBe(595);
  });

  it("maps the server's answer", () => {
    const eos = mapEndOfService({
      employee_id: "e", employee_code: "EMP-00003", full_name: "Omar", employment_status: "terminated", hire_date: "2025-01-01", end_date: "2026-10-06",
      service_days: 644, service_months: 21, service_years: "1.7644", counted_years: "1.7644", basis: "base_salary", base_salary: "520.0000", allowances: "75.0000",
      basis_amount: "520.0000", day_value: "17.3333", days_per_year: "30.00", min_service_months: 12, prorate_partial_year: true, entitled: true, amount: "917.4795", currency_code: "JOD",
    });

    expect(eos).toMatchObject({ amount: 917.4795, countedYears: 1.7644, allowances: 75, entitled: true });
  });
});

describe("payroll settings form", () => {
  const saved: PayrollSettings = { dayDivisor: 30, hoursPerDay: 8, eosBasis: "base_salary", eosDaysPerYear: 30, eosMinServiceMonths: 12, eosProrate: true, updatedAt: null };
  const values = { dayDivisor: "30", hoursPerDay: "8", eosBasis: "base_salary" as const, eosDaysPerYear: "30", eosMinServiceMonths: "12", eosProrate: true };
  const issues = (over: Partial<typeof values>) => {
    const result = payrollSettingsSchema.safeParse({ ...values, ...over });

    return result.success ? [] : result.error.issues.map((i) => `${i.path[0]}:${i.message}`);
  };

  it("ranges from the contract", () => {
    expect(issues({})).toEqual([]);
    expect(issues({ dayDivisor: "32" })).toEqual(["dayDivisor:form.dayDivisorRange"]);
    expect(issues({ dayDivisor: "0" })).toEqual(["dayDivisor:form.dayDivisorRange"]);
    expect(issues({ hoursPerDay: "24.5" })).toEqual(["hoursPerDay:form.hoursRange"]);
    expect(issues({ hoursPerDay: "7.555" })).toEqual(["hoursPerDay:form.hoursRange"]);
    expect(issues({ eosDaysPerYear: "366" })).toEqual(["eosDaysPerYear:form.daysPerYearRange"]);
    expect(issues({ eosMinServiceMonths: "601" })).toEqual(["eosMinServiceMonths:form.minMonthsRange"]);
    expect(issues({ eosMinServiceMonths: "" })).toEqual(["eosMinServiceMonths:form.required"]);
  });

  it("only what changed is sent", () => {
    expect(toSettingsPatch(saved, values)).toEqual({});
    expect(toSettingsPatch(saved, { ...values, hoursPerDay: "7.5", eosProrate: false })).toEqual({ hours_per_day: 7.5, eos_prorate_partial_year: false });
    expect(toSettingsPatch(saved, { ...values, eosBasis: "base_plus_allowances", eosDaysPerYear: "21" })).toEqual({ eos_basis: "base_plus_allowances", eos_days_per_year: 21 });
  });
});

describe("social security rates (§10.2)", () => {
  it("a rate is 0–100 with up to 4 decimals; notes optional", () => {
    const ok = ssRateSchema.safeParse({ effectiveFrom: "2027-01-01", employeeRate: "7.5", employerRate: "14.25", notes: "" });

    expect(ok.success).toBe(true);
    expect(ssRateSchema.safeParse({ effectiveFrom: "2027-01-01", employeeRate: "101", employerRate: "14.25", notes: "" }).success).toBe(false);
    expect(ssRateSchema.safeParse({ effectiveFrom: "", employeeRate: "7", employerRate: "14", notes: "" }).success).toBe(false);
    expect(toSsRateRequest({ effectiveFrom: "2027-01-01", employeeRate: "7.5", employerRate: "14.25", notes: "  " })).toEqual({ effective_from: "2027-01-01", employee_rate: 7.5, employer_rate: 14.25 });
  });

  it("shares and the rate in force on a day", () => {
    expect(ssShare(500, 7.5)).toBe(37.5);
    expect(ssShare(700, 14.25)).toBe(99.75);

    const history = [
      { id: "a", effectiveFrom: "2025-01-01", employeeRate: 7, employerRate: 14, notes: null },
      { id: "b", effectiveFrom: "2026-01-01", employeeRate: 7.5, employerRate: 14.25, notes: null },
    ];

    expect(rateOn(history, "2026-09-30")?.id).toBe("b");
    expect(rateOn(history, "2025-06-30")?.id).toBe("a");
    expect(rateOn(history, "2024-12-31")).toBeNull();
  });
});

describe("mapCalculate (P3 §5 skipped)", () => {
  it("lists the employees skipped for an unapproved sheet", () => {
    const result = mapCalculate({
      run: runDto(),
      lines_calculated: 3,
      warnings: [],
      skipped: [{ employee_id: "e1", employee_code: "E-1", full_name: "Sara Ali", branch_id: "b1", sheet_status: "draft", reason: "ATTENDANCE_NOT_APPROVED" }],
    });

    expect(result.skipped).toEqual([{ employeeId: "e1", employeeCode: "E-1", fullName: "Sara Ali", branchId: "b1", sheetStatus: "draft", reason: "ATTENDANCE_NOT_APPROVED" }]);
    expect(mapCalculate({ run: runDto(), lines_calculated: 0, warnings: [] }).skipped).toEqual([]);
  });
});
