import { describe, expect, it } from "vitest";

import {
  branchesWithoutPolicy,
  canDeferLine,
  canReschedule,
  deferPreview,
  deferSchema,
  isOverdueLine,
  mapDashboard,
  mapOverdueLine,
  mapPlanChanges,
  mapPolicies,
  overdueTone,
  policySchema,
  rescheduleSchema,
  toDeferRequest,
  toPolicyForm,
  toPolicyRequest,
  toRescheduleForm,
  toRescheduleRequest,
} from "./advances/advance-admin-logic";

import type { AdvancePolicyDto } from "./advances/advance-admin.types";

const fieldErrors = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((result.error?.issues ?? []).map((issue) => [String(issue.path[0]), issue.message]));

const policyDto = (over: Partial<AdvancePolicyDto> = {}): AdvancePolicyDto => ({
  id: "p1",
  branch_id: null,
  is_active: true,
  max_amount_type: "percent_of_salary",
  max_amount_value: "50.0000",
  min_service_months: 3,
  max_concurrent: 1,
  max_installments: 12,
  max_percent_of_salary: "25.00",
  percentage_base: "net",
  min_net_salary: "200.0000",
  max_deferrals: null,
  enforcement: "warn",
  ...over,
});

describe("advance policy (W3 §1)", () => {
  it("maps a list or a page, the default first", () => {
    const rows = mapPolicies({ items: [policyDto({ id: "b", branch_id: "b2", branch_name: "Zarqa" }), policyDto(), policyDto({ id: "a", branch_id: "b1", branch_name: "Abdoun" })] });

    expect(rows.map((row) => row.id)).toEqual(["p1", "a", "b"]);
    expect(rows[0]).toMatchObject({ maxAmountValue: 50, maxPercentOfSalary: 25, minNetSalary: 200, maxDeferrals: 2, percentageBase: "net" });
    expect(mapPolicies(null)).toEqual([]);
  });

  it("form → body: empty limits left out, the branch only when given", () => {
    const form = { ...toPolicyForm(null), maxAmountType: "fixed" as const, maxAmountValue: "300", maxInstallments: "6" };

    expect(toPolicyRequest(form)).toEqual({
      is_active: true,
      enforcement: "block",
      max_amount_type: "fixed",
      max_amount_value: 300,
      max_installments: 6,
      percentage_base: "gross",
      max_deferrals: 2,
    });
    expect(toPolicyRequest({ ...form, branchId: "b1", maxAmountType: "none" })).toMatchObject({ branch_id: "b1", max_amount_type: "none" });
    expect(toPolicyRequest({ ...form, maxAmountType: "none" })).not.toHaveProperty("max_amount_value");
  });

  it("round-trips an existing policy", () => {
    const policy = mapPolicies([policyDto()])[0];

    expect(toPolicyRequest(toPolicyForm(policy))).toMatchObject({ max_amount_type: "percent_of_salary", max_amount_value: 50, max_percent_of_salary: 25, min_net_salary: 200, enforcement: "warn" });
  });

  it("validates the limits", () => {
    const base = toPolicyForm(null);

    expect(fieldErrors(policySchema.safeParse({ ...base, maxAmountType: "fixed", maxAmountValue: "" })).maxAmountValue).toBe("form.amountRequired");
    expect(fieldErrors(policySchema.safeParse({ ...base, maxAmountType: "percent_of_salary", maxAmountValue: "120" })).maxAmountValue).toBe("form.percentRange");
    expect(fieldErrors(policySchema.safeParse({ ...base, maxInstallments: "61" })).maxInstallments).toBe("form.countRange");
    expect(fieldErrors(policySchema.safeParse({ ...base, maxConcurrent: "0" })).maxConcurrent).toBe("form.atLeastOne");
    expect(fieldErrors(policySchema.safeParse({ ...base, maxPercentOfSalary: "0" })).maxPercentOfSalary).toBe("form.percentRange");
    expect(policySchema.safeParse(base).success).toBe(true);
  });

  it("branches that can still get their own policy", () => {
    const policies = mapPolicies([policyDto(), policyDto({ id: "x", branch_id: "b1" })]);

    expect(branchesWithoutPolicy([{ id: "b1" }, { id: "b2" }], policies)).toEqual([{ id: "b2" }]);
  });
});

describe("follow-up (W3 §3)", () => {
  it("maps the dashboard; due this month as a number or an object", () => {
    const full = mapDashboard({
      outstanding: { advances: 4, debtor_employees: 3, total_balance: "750.5000" },
      by_status: [{ status: "disbursed", count: 4, total_amount: "750.5000" }],
      overdue: { installments: 2, employees: 1, amount: "80.0000" },
      due_this_month: { installments: 3, amount: "120.0000" },
    });

    expect(full).toMatchObject({
      outstanding: { advances: 4, employees: 3, balance: 750.5 },
      byStatus: [{ status: "disbursed", count: 4, amount: 750.5 }],
      overdue: { installments: 2, employees: 1, amount: 80 },
      dueThisMonth: { installments: 3, amount: 120 },
    });
    expect(mapDashboard({ due_this_month: "45.0000" }).dueThisMonth).toEqual({ installments: null, amount: 45 });
    expect(mapDashboard({}).outstanding).toEqual({ advances: 0, employees: 0, balance: 0 });
  });

  it("maps an overdue line; the month as YYYY-MM", () => {
    expect(
      mapOverdueLine({
        line_id: "l1",
        advance_id: "a1",
        request_number: "ADV-000001",
        employee_id: "e1",
        employee_full_name: "Ahmad",
        branch_id: "b1",
        installment_number: 2,
        due_month: "2026-09-01",
        expected_amount: "50.0000",
        paid_amount: "10.0000",
        outstanding: "40.0000",
        months_overdue: 2,
      }),
    ).toMatchObject({ month: "2026-09", expected: 50, paid: 10, outstanding: 40, monthsOverdue: 2 });
  });

  it("late = month passed without a full deduction", () => {
    expect(isOverdueLine({ status: "upcoming", left: 10, month: "2026-10" }, "2026-11")).toBe(true);
    expect(isOverdueLine({ status: "upcoming", left: 10, month: "2026-11" }, "2026-11")).toBe(false);
    expect(isOverdueLine({ status: "paid", left: 0, month: "2026-09" }, "2026-11")).toBe(false);
    expect(isOverdueLine({ status: "upcoming", left: 0, month: "2026-09" }, "2026-11")).toBe(false);
    expect(overdueTone(1)).toBe("warning");
    expect(overdueTone(3)).toBe("danger");
  });
});

describe("plan change and deferral (W3 §4)", () => {
  const perms = { planAmend: true, installmentDefer: true };
  const advance = { status: "disbursed" as const, remaining: 60 };

  it("only a paid-out advance with a balance, never your own", () => {
    expect(canReschedule(advance, perms, false)).toBe(true);
    expect(canReschedule(advance, perms, true)).toBe(false);
    expect(canReschedule({ ...advance, remaining: 0 }, perms, false)).toBe(false);
    expect(canReschedule({ ...advance, status: "approved" }, perms, false)).toBe(false);
    expect(canReschedule(advance, { ...perms, planAmend: false }, false)).toBe(false);
  });

  it("defer only a line nothing was taken from", () => {
    expect(canDeferLine(advance, { status: "upcoming", paid: 0 }, perms, false)).toBe(true);
    expect(canDeferLine(advance, { status: "upcoming", paid: 5 }, perms, false)).toBe(false);
    expect(canDeferLine(advance, { status: "paid", paid: 20 }, perms, false)).toBe(false);
    expect(canDeferLine(advance, { status: "upcoming", paid: 0 }, { ...perms, installmentDefer: false }, false)).toBe(false);
  });

  it("reschedule form: defaults from the advance, body per plan", () => {
    const form = toRescheduleForm(
      {
        planType: "installments",
        installmentsCount: 3,
        percentOfSalary: null,
        lines: [
          { id: "l1", number: 1, month: "2026-10", expected: 20, paid: 20, left: 0, status: "paid", payrollRunId: null },
          { id: "l2", number: 2, month: "2026-11", expected: 20, paid: 0, left: 20, status: "upcoming", payrollRunId: null },
        ],
      },
      "2026-11-09",
    );

    expect(form).toEqual({ planType: "installments", count: "1", percent: "", firstMonth: "2026-11", reason: "" });
    expect(toRescheduleRequest({ ...form, count: "4", reason: " hardship " })).toEqual({ plan_type: "installments", installments_count: 4, first_due_month: "2026-11", reason: "hardship" });
    expect(toRescheduleRequest({ ...form, planType: "percent_salary", percent: "12.5", reason: "x" })).toEqual({ plan_type: "percent_salary", percent_of_salary: 12.5, first_due_month: "2026-11", reason: "x" });
    expect(toRescheduleRequest({ ...form, planType: "single_payment", reason: "x" })).toEqual({ plan_type: "single_payment", first_due_month: "2026-11", reason: "x" });
  });

  it("reschedule rules", () => {
    const schema = rescheduleSchema("2026-11-09");
    const v = { planType: "installments" as const, count: "3", percent: "", firstMonth: "2026-11", reason: "ok" };

    expect(schema.safeParse(v).success).toBe(true);
    expect(fieldErrors(schema.safeParse({ ...v, reason: " " })).reason).toBe("form.reasonRequired");
    expect(fieldErrors(schema.safeParse({ ...v, firstMonth: "2026-10" })).firstMonth).toBe("form.firstMonthPast");
    expect(fieldErrors(schema.safeParse({ ...v, planType: "percent_salary", percent: "0" })).percent).toBe("form.percentRange");
    expect(fieldErrors(schema.safeParse({ ...v, planType: "percent_salary", percent: "" })).percent).toBe("form.percentRequired");
  });

  it("defer: 1–6 months and a reason; the line and those after it move", () => {
    expect(fieldErrors(deferSchema.safeParse({ months: "7", reason: "x" })).months).toBe("form.deferRange");
    expect(fieldErrors(deferSchema.safeParse({ months: "2", reason: "" })).reason).toBe("form.reasonRequired");
    expect(toDeferRequest({ months: "2", reason: " sick " })).toEqual({ months: 2, reason: "sick" });

    const lines = [
      { id: "l1", number: 1, month: "2026-10", status: "paid" as const },
      { id: "l2", number: 2, month: "2026-11", status: "upcoming" as const },
      { id: "l3", number: 3, month: "2026-12", status: "upcoming" as const },
    ];

    expect(deferPreview(lines, "l2", 2)).toEqual([
      { number: 2, from: "2026-11", to: "2027-01" },
      { number: 3, from: "2026-12", to: "2027-02" },
    ]);
    expect(deferPreview(lines, "nope", 1)).toEqual([]);
  });

  it("history: newest first, kind from the change type", () => {
    const rows = mapPlanChanges([
      { id: "c1", change_type: "reschedule", old_plan: { plan_type: "installments", installments_count: 3, first_due_month: "2026-10-01" }, new_plan: { plan_type: "percent_salary", percent_of_salary: "10.00", first_due_month: "2026-12-01" }, reason: "r", changed_by_name: "HR", created_at: "2026-11-01T10:00:00Z" },
      { id: "c2", action: "defer", new_plan: { months: 2 }, reason: "d", created_at: "2026-11-05T10:00:00Z" },
    ]);

    expect(rows.map((row) => row.id)).toEqual(["c2", "c1"]);
    expect(rows[0]).toMatchObject({ kind: "defer", after: { months: 2 } });
    expect(rows[1]).toMatchObject({ kind: "reschedule", by: "HR", before: { installmentsCount: 3, firstMonth: "2026-10" }, after: { planType: "percent_salary", percentOfSalary: 10 } });
  });
});
