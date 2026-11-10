import {
  describe,
  expect,
  it,
} from "vitest";

import {
  fieldProblem,
  formBody,
  formProblems,
  formValues,
  pct,
  qty,
  rowsOf,
  type FieldSpec,
} from "./form-logic";

const specs: FieldSpec[] = [
  { key: "name", label: "Name", kind: "text", required: true },
  { key: "qty", label: "Qty", kind: "number", required: true, min: 0 },
  { key: "count", label: "Count", kind: "int", min: 1, max: 5 },
  { key: "on", label: "On", kind: "switch" },
  { key: "note", label: "Note", kind: "textarea", minLength: 3 },
  { key: "employee_id", label: "Employee", kind: "employee", required: true, when: (values) => values.kind === "staff_meal" },
];

describe("production form rules", () => {
  it("checks required, numbers, ranges and lengths", () => {
    expect(fieldProblem(specs[0], " ")).toBe("required");
    expect(fieldProblem(specs[1], "abc")).toBe("number");
    expect(fieldProblem(specs[1], "-1")).toBe("min");
    expect(fieldProblem(specs[2], "2.5")).toBe("integer");
    expect(fieldProblem(specs[2], "9")).toBe("max");
    expect(fieldProblem(specs[4], "ab")).toBe("minLength");
    expect(fieldProblem(specs[3], "")).toBeNull();
  });

  it("checks dates and conditional requirements", () => {
    expect(fieldProblem({ key: "d", label: "D", kind: "date", minDate: "2026-11-10" }, "2026-11-09")).toBe("past");
    expect(formProblems([{ key: "note", label: "N", kind: "textarea", requiredWhen: (values) => values.decision === "rejected" }], { decision: "rejected" })).toEqual({ note: "required" });
  });

  it("skips hidden fields", () => {
    expect(formProblems(specs, { name: "x", qty: "1", kind: "hospitality" })).toEqual({});
    expect(formProblems(specs, { name: "x", qty: "1", kind: "staff_meal" })).toEqual({ employee_id: "required" });
  });

  it("builds a create body", () => {
    expect(formBody(specs, { name: " Sauce ", qty: "1,5", count: "", on: "true", note: "" })).toEqual({ name: "Sauce", qty: 1.5, on: true });
  });

  it("builds an edit body with only changes and nulls for cleared fields", () => {
    const initial = { name: "A", qty: "2", count: "3", on: "false", note: "old" };

    expect(formBody(specs, { ...initial, qty: "4", note: "" }, initial)).toEqual({ qty: 4, note: null });
  });

  it("reads server values into strings", () => {
    expect(formValues(specs, { name: "A", qty: "2.5000", count: 3, on: true, note: null })).toMatchObject({ name: "A", qty: "2.5", count: "3", on: "true", note: "" });
  });

  it("reads lists in any shape", () => {
    expect(rowsOf([1])).toEqual([1]);
    expect(rowsOf({ items: [2] })).toEqual([2]);
    expect(rowsOf({ data: [3] })).toEqual([3]);
    expect(rowsOf(null)).toEqual([]);
  });

  it("formats quantities", () => {
    expect(qty("100.0000")).toBe("100");
    expect(qty("12.3456")).toBe("12.3456");
    expect(qty(null)).toBe("—");
    expect(pct("5.5000")).toBe("5.5%");
  });
});
