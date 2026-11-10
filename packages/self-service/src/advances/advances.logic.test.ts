import { describe, expect, it } from "vitest";

import {
  addMonths,
  advanceActions,
  advanceRequestSchema,
  canCancelMyAdvance,
  defaultAdvanceTab,
  eligibilityFromError,
  eligibilityReasonKey,
  hrApproveSchema,
  isValidSalaryPercent,
  mapEligibilityCheck,
  mapMyAdvanceSummary,
  overrideReasonProblem,
  isOpenAdvance,
  mapAdvance,
  planPreview,
  previewInstallments,
  repaidPercent,
  repaymentSchema,
  tabStatus,
  toAdvanceRequest,
  toDisburseRequest,
  toHrApproveRequest,
  toRepaymentRequest,
  toUnits,
  type AdvancePermissions,
} from "./advance-logic";
import type { AdvanceDto } from "./advances.types";

const dto: AdvanceDto = {
  id: "a1",
  request_number: "ADV-000001",
  employee_id: "e1",
  employee_code: "EMP-00002",
  employee_full_name: "Ahmad Saleh",
  branch_id: "b1",
  amount: "100.0000",
  reason: "ظرف طارئ",
  needed_by: null,
  status: "disbursed",
  plan_type: "installments",
  installments_count: 3,
  first_due_month: "2026-10-01",
  remaining_balance: "60.0000",
  manager_decided_by: "u1",
  manager_decided_at: "2026-09-20T10:00:00Z",
  manager_note: "موافق",
  hr_decided_by: "u2",
  hr_decided_at: "2026-09-21T10:00:00Z",
  hr_note: null,
  rejection_reason: null,
  rejected_by: null,
  cancelled_by: null,
  cancelled_at: null,
  disbursement_account_id: "acc1",
  disbursement_reference: "صندوق الفرع",
  disbursement_journal_entry_id: "je1",
  disbursed_by: "u3",
  disbursed_at: "2026-09-22T10:00:00Z",
  settled_at: null,
  created_by: "u0",
  created_at: "2026-09-19T10:00:00Z",
  lines: [
    { id: "l3", installment_number: 3, due_month: "2026-12-01", expected_amount: "33.3334", paid_amount: "0.0000", status: "upcoming", payroll_run_id: null },
    { id: "l1", installment_number: 1, due_month: "2026-10-01", expected_amount: "33.3333", paid_amount: "33.3333", status: "paid", payroll_run_id: null },
    { id: "l2", installment_number: 2, due_month: "2026-11-01", expected_amount: "33.3333", paid_amount: "6.6667", status: "upcoming", payroll_run_id: null },
  ],
  transactions: [
    { id: "t1", line_id: null, amount: "40.0000", source: "manual_cash", payroll_run_id: null, account_id: "acc1", reference: null, journal_entry_id: "je2", recorded_by: "u3", created_at: "2026-10-05T10:00:00Z" },
  ],
};

const none: AdvancePermissions = { managerApprove: false, hrApprove: false, disburse: false, repay: false };
const all: AdvancePermissions = { managerApprove: true, hrApprove: true, disburse: true, repay: true };

const fieldErrors = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  result.success ? {} : Object.fromEntries((result.error?.issues ?? []).map((issue) => [issue.path[0], issue.message]));

describe("mapAdvance", () => {
  it("numbers, months as YYYY-MM, installments in order with what's left", () => {
    const advance = mapAdvance(dto);

    expect(advance.amount).toBe(100);
    expect(advance.remaining).toBe(60);
    expect(advance.firstDueMonth).toBe("2026-10");
    expect(advance.lines.map((line) => line.number)).toEqual([1, 2, 3]);
    expect(advance.lines[1]).toMatchObject({ month: "2026-11", expected: 33.3333, paid: 6.6667, left: 26.6666 });
    expect(advance.lines[0]?.left).toBe(0);
    expect(advance.transactions[0]).toMatchObject({ amount: 40, source: "manual_cash", journalEntryId: "je2" });
  });

  it("a list row without lines or transactions", () => {
    const advance = mapAdvance({ ...dto, lines: undefined, transactions: undefined, first_due_month: null });

    expect(advance.lines).toEqual([]);
    expect(advance.transactions).toEqual([]);
    expect(advance.firstDueMonth).toBeNull();
  });
});

describe("money", () => {
  it("keeps 4 decimals exact", () => {
    expect(toUnits("33.3333")).toBe(333333);
    expect(toUnits(0.1 + 0.2)).toBe(3000);
    expect(toUnits(null)).toBe(0);
  });

  it("repaid share of the advance", () => {
    expect(repaidPercent({ amount: 100, remaining: 60 })).toBe(40);
    expect(repaidPercent({ amount: 100, remaining: 0 })).toBe(100);
    expect(repaidPercent({ amount: 0, remaining: 0 })).toBe(0);
  });
});

describe("previewInstallments", () => {
  it("the contract's example: 100 ÷ 3 = 33.3333 + 33.3333 + 33.3334", () => {
    expect(previewInstallments(100, 3, "2026-10")).toEqual([
      { number: 1, month: "2026-10", amount: 33.3333 },
      { number: 2, month: "2026-11", amount: 33.3333 },
      { number: 3, month: "2026-12", amount: 33.3334 },
    ]);
  });

  it("crosses the year and always adds up to the amount", () => {
    const plan = previewInstallments(250.5, 7, "2026-11");

    expect(plan.at(-1)?.month).toBe("2027-05");
    expect(plan.reduce((sum, line) => sum + toUnits(line.amount), 0)).toBe(toUnits(250.5));
  });

  it("nothing for a bad count, month or amount", () => {
    expect(previewInstallments(100, 0, "2026-10")).toEqual([]);
    expect(previewInstallments(100, 2.5, "2026-10")).toEqual([]);
    expect(previewInstallments(100, 3, "2026-13")).toEqual([]);
    expect(previewInstallments(0, 3, "2026-10")).toEqual([]);
  });

  it("by plan: one payment, or nothing for cash", () => {
    expect(planPreview(80, { planType: "single_payment", count: "", firstMonth: "2026-10" })).toEqual([{ number: 1, month: "2026-10", amount: 80 }]);
    expect(planPreview(80, { planType: "manual_cash", count: "", firstMonth: "" })).toEqual([]);
    expect(planPreview(80, { planType: "installments", count: "4", firstMonth: "2026-10" })).toHaveLength(4);
  });

  it("addMonths", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("statuses and buttons", () => {
  it("open = waiting or approved (one at a time)", () => {
    expect(isOpenAdvance("pending_manager")).toBe(true);
    expect(isOpenAdvance("approved")).toBe(true);
    expect(isOpenAdvance("disbursed")).toBe(false);
    expect(isOpenAdvance("rejected")).toBe(false);
  });

  it("each step has its approver", () => {
    expect(advanceActions({ status: "pending_manager" }, all, false)).toMatchObject({ managerApprove: true, hrApprove: false, reject: true });
    expect(advanceActions({ status: "pending_hr" }, all, false)).toMatchObject({ managerApprove: false, hrApprove: true, reject: true });
    expect(advanceActions({ status: "pending_hr" }, { ...none, managerApprove: true }, false).reject).toBe(false);
    expect(advanceActions({ status: "approved" }, all, false)).toMatchObject({ disburse: true, cancel: true });
    expect(advanceActions({ status: "disbursed" }, all, false)).toMatchObject({ repay: true, disburse: false });
    expect(advanceActions({ status: "settled" }, all, false)).toEqual({ managerApprove: false, hrApprove: false, reject: false, disburse: false, cancel: false, repay: false });
  });

  it("nobody approves, rejects or pays out their own advance", () => {
    expect(advanceActions({ status: "pending_manager" }, all, true)).toMatchObject({ managerApprove: false, reject: false });
    expect(advanceActions({ status: "approved" }, all, true).disburse).toBe(false);
  });

  it("the employee may withdraw while it waits", () => {
    expect(canCancelMyAdvance("pending_manager")).toBe(true);
    expect(canCancelMyAdvance("pending_hr")).toBe(true);
    expect(canCancelMyAdvance("approved")).toBe(false);
  });

  it("tabs: one per status, then all", () => {
    expect(tabStatus("all")).toBeUndefined();
    expect(tabStatus("pending_hr")).toBe("pending_hr");
  });

  it("each role opens on what waits for them", () => {
    expect(defaultAdvanceTab({ ...none, managerApprove: true })).toBe("pending_manager");
    expect(defaultAdvanceTab({ ...none, managerApprove: true, hrApprove: true })).toBe("pending_hr");
    expect(defaultAdvanceTab({ ...none, disburse: true })).toBe("approved");
    expect(defaultAdvanceTab({ ...none, repay: true })).toBe("disbursed");
    expect(defaultAdvanceTab(none)).toBe("all");
  });
});

describe("request form", () => {
  const today = "2026-10-11";
  const base = { employeeId: "", amount: "150", reason: "Car repair", neededBy: "" };

  it("amount above zero (4 decimals), reason required", () => {
    expect(fieldErrors(advanceRequestSchema(false, today).safeParse({ ...base, amount: "", reason: " " }))).toEqual({ amount: "form.amountRequired", reason: "form.reasonRequired" });
    expect(fieldErrors(advanceRequestSchema(false, today).safeParse({ ...base, amount: "-5" })).amount).toBe("form.amountPositive");
    expect(fieldErrors(advanceRequestSchema(false, today).safeParse({ ...base, amount: "1.12345" })).amount).toBe("form.amountPositive");
  });

  it("'needed by' is optional, never in the past", () => {
    expect(fieldErrors(advanceRequestSchema(false, today).safeParse({ ...base, neededBy: "2026-10-01" })).neededBy).toBe("form.neededByPast");
    expect(advanceRequestSchema(false, today).safeParse({ ...base, neededBy: "2026-10-20" }).success).toBe(true);
  });

  it("on behalf: the employee is required and sent", () => {
    expect(fieldErrors(advanceRequestSchema(true, today).safeParse(base)).employeeId).toBe("form.employeeRequired");
    expect(toAdvanceRequest({ ...base, employeeId: "e9", neededBy: "2026-10-20" })).toEqual({ amount: 150, reason: "Car repair", needed_by: "2026-10-20", employee_id: "e9" });
    expect(toAdvanceRequest(base)).toEqual({ amount: 150, reason: "Car repair" });
  });
});

describe("HR approval (repayment plan)", () => {
  const schema = hrApproveSchema("2026-10-11");
  const v = { planType: "installments" as const, count: "3", firstMonth: "2026-10", note: "" };

  it("a plan is required", () => {
    expect(fieldErrors(schema.safeParse({ ...v, planType: "" })).planType).toBe("form.planRequired");
  });

  it("installments: 1–60 and a first month not in the past", () => {
    expect(fieldErrors(schema.safeParse({ ...v, count: "" })).count).toBe("form.countRequired");
    expect(fieldErrors(schema.safeParse({ ...v, count: "61" })).count).toBe("form.countRange");
    expect(fieldErrors(schema.safeParse({ ...v, count: "0" })).count).toBe("form.countRange");
    expect(fieldErrors(schema.safeParse({ ...v, firstMonth: "2026-09" })).firstMonth).toBe("form.firstMonthPast");
    expect(schema.safeParse(v).success).toBe(true);
  });

  it("one payment needs the month; cash needs nothing", () => {
    expect(fieldErrors(schema.safeParse({ ...v, planType: "single_payment", count: "", firstMonth: "" })).firstMonth).toBe("form.firstMonthRequired");
    expect(schema.safeParse({ ...v, planType: "manual_cash", count: "", firstMonth: "" }).success).toBe(true);
  });

  it("sends only what the plan uses", () => {
    expect(toHrApproveRequest({ ...v, note: " ok " })).toEqual({ plan_type: "installments", installments_count: 3, first_due_month: "2026-10", note: "ok" });
    expect(toHrApproveRequest({ ...v, planType: "single_payment" })).toEqual({ plan_type: "single_payment", first_due_month: "2026-10" });
    expect(toHrApproveRequest({ ...v, planType: "manual_cash" })).toEqual({ plan_type: "manual_cash" });
  });
});

describe("paying out and repaying", () => {
  it("pay out: an account, the reference only when written", () => {
    expect(toDisburseRequest({ accountId: "acc1", reference: " " })).toEqual({ account_id: "acc1" });
    expect(toDisburseRequest({ accountId: "acc1", reference: "Till 2" })).toEqual({ account_id: "acc1", reference: "Till 2" });
  });

  it("a repayment never goes above what's left", () => {
    const schema = repaymentSchema(60);

    expect(fieldErrors(schema.safeParse({ amount: "60.0001", accountId: "acc1", reference: "" })).amount).toBe("form.amountAboveRemaining");
    expect(fieldErrors(schema.safeParse({ amount: "0", accountId: "acc1", reference: "" })).amount).toBe("form.amountPositive");
    expect(fieldErrors(schema.safeParse({ amount: "20", accountId: "", reference: "" })).accountId).toBe("form.accountRequired");
    expect(schema.safeParse({ amount: "60", accountId: "acc1", reference: "" }).success).toBe(true);
    expect(toRepaymentRequest({ amount: "20.5", accountId: "acc1", reference: "" })).toEqual({ amount: 20.5, account_id: "acc1" });
  });
});

describe("W3 — policy, percent plan, my summary", () => {
  it("maps eligibility on the request (default: not checked)", () => {
    expect(mapAdvance(dto).eligibility).toEqual({ status: "not_checked", reasons: [], overrideReason: null, overrideAt: null });
    expect(
      mapAdvance({ ...dto, eligibility_status: "overridden", eligibility_reasons: ["service_too_short", { code: "net_salary_below_minimum", suggested_installments: 6 }], eligibility_override_reason: "long-serving" }).eligibility,
    ).toMatchObject({
      status: "overridden",
      reasons: [
        { code: "service_too_short", suggestedInstallments: null },
        { code: "net_salary_below_minimum", suggestedInstallments: 6 },
      ],
      overrideReason: "long-serving",
    });
    expect(mapAdvance({ ...dto, plan_type: "percent_salary", percent_of_salary: "12.50", percentage_base: "net" })).toMatchObject({ percentOfSalary: 12.5, percentageBase: "net" });
  });

  it("eligibility check and the 422 body", () => {
    expect(mapEligibilityCheck({ status: "not_eligible", enforcement: "block", reasons: ["max_amount_exceeded"], max_allowed_amount: "150.0000", policy_id: "p1" })).toEqual({
      eligible: false,
      checked: true,
      enforcement: "block",
      reasons: [{ code: "max_amount_exceeded", suggestedInstallments: null }],
      maxAllowed: 150,
    });
    expect(mapEligibilityCheck({ status: "not_checked", enforcement: null, reasons: [], max_allowed_amount: null, policy_id: null })).toMatchObject({ eligible: true, checked: false });
    expect(eligibilityFromError({ reasons: ["max_concurrent_exceeded"], max_allowed_amount: 90 })).toEqual({ reasons: [{ code: "max_concurrent_exceeded", suggestedInstallments: null }], maxAllowed: 90 });
    expect(eligibilityFromError(undefined)).toEqual({ reasons: [], maxAllowed: null });
    expect(eligibilityReasonKey("service_too_short")).toBe("eligibility.reasons.service_too_short");
    expect(eligibilityReasonKey("whatever")).toBe("eligibility.reasons.other");
  });

  it("override reason: 10–500 characters", () => {
    expect(overrideReasonProblem(" ")).toBe("form.overrideRequired");
    expect(overrideReasonProblem("too short")).toBe("form.overrideTooShort");
    expect(overrideReasonProblem("a long enough reason")).toBeNull();
    expect(overrideReasonProblem("x".repeat(501))).toBe("form.tooLong");
  });

  it("percent of salary: 0.01–100, two decimals", () => {
    expect(isValidSalaryPercent("0.01")).toBe(true);
    expect(isValidSalaryPercent("100")).toBe(true);
    expect(isValidSalaryPercent("0")).toBe(false);
    expect(isValidSalaryPercent("100.5")).toBe(false);
    expect(isValidSalaryPercent("12.345")).toBe(false);

    const schema = hrApproveSchema("2026-10-11");
    const v = { planType: "percent_salary" as const, count: "", percent: "15", firstMonth: "2026-11", note: "" };

    expect(schema.safeParse(v).success).toBe(true);
    expect(schema.safeParse({ ...v, percent: "" }).success).toBe(false);
    expect(toHrApproveRequest(v)).toEqual({ plan_type: "percent_salary", percent_of_salary: 15, first_due_month: "2026-11" });
    expect(planPreview(80, { planType: "percent_salary", count: "", firstMonth: "2026-11" })).toEqual([]);
  });

  it("my summary", () => {
    expect(mapMyAdvanceSummary({ open_advances: 1, remaining_balance: "60.0000", next_installment: { due_month: "2026-12-01", expected_amount: "20.0000" } })).toEqual({
      openAdvances: 1,
      remaining: 60,
      next: { month: "2026-12", amount: 20 },
    });
    expect(mapMyAdvanceSummary({ open_advances: 0, remaining_balance: "0", next_installment: null }).next).toBeNull();
  });
});
