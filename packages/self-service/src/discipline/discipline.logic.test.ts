import { describe, expect, it } from "vitest";

import {
  carriesValue,
  CATEGORY_TYPE,
  disciplineActions,
  disciplineSchema,
  emptyDisciplineForm,
  mapDiscipline,
  toDisciplineRequest,
  type DisciplineFormValues,
} from "./discipline-logic";
import type { DisciplineDto } from "./discipline.types";

const dto: DisciplineDto = {
  id: "d1",
  employee_id: "e1",
  employee_code: "EMP-00002",
  employee_full_name: "Ahmad Saleh",
  branch_id: "b1",
  action_type: "incentive",
  category: "bonus",
  reason: "مكافأة أداء",
  amount: "50.0000",
  days: null,
  period_month: "2026-10-01",
  original_period_month: "2026-09-01",
  is_recurring: true,
  source: "manual",
  lateness_tier_level: null,
  lateness_count: null,
  status: "approved",
  decided_by: "u1",
  decided_at: "2026-10-02T10:00:00Z",
  rejection_reason: null,
};

const form = (patch: Partial<DisciplineFormValues>): DisciplineFormValues => ({
  ...emptyDisciplineForm("2026-10", "e1"),
  reason: "Late again",
  ...patch,
});

const errors = (values: DisciplineFormValues, withEmployee = true) => {
  const result = disciplineSchema(withEmployee).safeParse(values);

  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
};

describe("mapDiscipline", () => {
  it("turns strings into numbers and months into YYYY-MM", () => {
    const row = mapDiscipline(dto);

    expect(row.amount).toBe(50);
    expect(row.days).toBeNull();
    expect(row.period).toBe("2026-10");
    expect(row.movedFrom).toBe("2026-09");
    expect(row.recurring).toBe(true);
  });

  it("no move badge when the original month is missing or the same", () => {
    expect(mapDiscipline({ ...dto, original_period_month: null }).movedFrom).toBeNull();
    expect(mapDiscipline({ ...dto, original_period_month: "2026-10-01" }).movedFrom).toBeNull();
    expect(mapDiscipline({ ...dto, original_period_month: undefined, is_recurring: undefined }).recurring).toBe(false);
  });

  it("days come as numbers too", () => {
    expect(mapDiscipline({ ...dto, amount: null, days: "0.50" }).days).toBe(0.5);
  });
});

describe("categories", () => {
  it("only a deduction or a bonus carries a value", () => {
    expect(carriesValue("warning")).toBe(false);
    expect(carriesValue("written_warning")).toBe(false);
    expect(carriesValue("deduction")).toBe(true);
    expect(carriesValue("bonus")).toBe(true);
    expect(carriesValue("")).toBe(false);
  });

  it("a bonus is the only incentive", () => {
    expect(CATEGORY_TYPE.bonus).toBe("incentive");
    expect(CATEGORY_TYPE.deduction).toBe("penalty");
    expect(CATEGORY_TYPE.warning).toBe("penalty");
  });
});

describe("disciplineActions", () => {
  const all = { approve: true, create: true };

  it("waiting: HR decides, the recorder can withdraw", () => {
    expect(disciplineActions({ status: "pending_approval", employeeId: "e1" }, all)).toEqual({ decide: true, cancel: true });
    expect(disciplineActions({ status: "pending_approval", employeeId: "e1" }, { approve: false, create: true })).toEqual({ decide: false, cancel: true });
  });

  it("decided or withdrawn: no buttons", () => {
    for (const status of ["approved", "rejected", "cancelled"] as const) {
      expect(disciplineActions({ status, employeeId: "e1" }, all)).toEqual({ decide: false, cancel: false });
    }
  });

  it("nobody acts on their own record", () => {
    expect(disciplineActions({ status: "pending_approval", employeeId: "e1" }, all, "e1")).toEqual({ decide: false, cancel: false });
    expect(disciplineActions({ status: "pending_approval", employeeId: "e1" }, all, "e2")).toEqual({ decide: true, cancel: true });
  });
});

describe("disciplineSchema", () => {
  it("employee, category, reason and month are required", () => {
    const e = errors({ ...emptyDisciplineForm(""), reason: "  " });

    expect(e.employeeId).toBe("form.employeeRequired");
    expect(e.category).toBe("form.categoryRequired");
    expect(e.reason).toBe("form.reasonRequired");
    expect(e.period).toBe("form.periodRequired");
  });

  it("the employee isn't asked when the form is for one already", () => {
    expect(errors(form({ employeeId: "", category: "warning" }), false)).toEqual({});
  });

  it("a warning needs no value (even if one was typed before switching)", () => {
    expect(errors(form({ category: "warning", amount: "abc" }))).toEqual({});
  });

  it("a deduction needs an amount above zero, up to 4 decimals", () => {
    expect(errors(form({ category: "deduction" })).amount).toBe("form.amountRequired");
    expect(errors(form({ category: "deduction", amount: "0" })).amount).toBe("form.amountPositive");
    expect(errors(form({ category: "deduction", amount: "1.12345" })).amount).toBe("form.amountPositive");
    expect(errors(form({ category: "deduction", amount: "20.5" }))).toEqual({});
  });

  it("or days: above zero, 2 decimals, at most a month", () => {
    expect(errors(form({ category: "bonus", valueMode: "days" })).days).toBe("form.daysRequired");
    expect(errors(form({ category: "bonus", valueMode: "days", days: "-1" })).days).toBe("form.daysPositive");
    expect(errors(form({ category: "bonus", valueMode: "days", days: "32" })).days).toBe("form.daysTooMany");
    expect(errors(form({ category: "bonus", valueMode: "days", days: "0.5" }))).toEqual({});
  });
});

describe("toDisciplineRequest", () => {
  it("a warning is sent without a value or 'recurring'", () => {
    expect(toDisciplineRequest(form({ category: "warning", amount: "10", recurring: true }))).toEqual({
      employee_id: "e1",
      category: "warning",
      reason: "Late again",
      period: "2026-10",
    });
  });

  it("a deduction sends the amount or the days, never both", () => {
    expect(toDisciplineRequest(form({ category: "deduction", amount: "20", days: "1" })).amount).toBe(20);
    expect(toDisciplineRequest(form({ category: "deduction", amount: "20", days: "1" })).days).toBeUndefined();
    expect(toDisciplineRequest(form({ category: "deduction", valueMode: "days", amount: "20", days: "0.5" }))).toMatchObject({ days: 0.5 });
    expect(toDisciplineRequest(form({ category: "deduction", recurring: true })).is_recurring).toBeUndefined();
  });

  it("a recurring bonus says so", () => {
    expect(toDisciplineRequest(form({ category: "bonus", amount: "40", recurring: true }))).toMatchObject({ amount: 40, is_recurring: true });
  });
});
