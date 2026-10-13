import { AxiosError, AxiosHeaders } from "axios";
import { describe, expect, it } from "vitest";

import { payrollProblem } from "./payroll-problems";

const refusal = (status: number, body: Record<string, unknown>) =>
  new AxiosError("refused", "ERR", undefined, undefined, {
    status,
    statusText: "",
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: body,
  });

describe("payroll refusals → what's in the way and where to fix it", () => {
  it("unapproved sheets list the employees and open that month's sheets", () => {
    const problem = payrollProblem(
      refusal(422, {
        code: "ATTENDANCE_NOT_APPROVED",
        message: "x",
        employees: [
          { employee_id: "e1", employee_code: "EMP-00001", full_name: "Sara", branch_id: "b", sheet_status: "draft" },
          { employee_id: "e2", employee_code: "EMP-00002", full_name: "Omar", branch_id: "b", sheet_status: "missing" },
        ],
      }),
      "2026-09",
    );

    expect(problem).toEqual({
      code: "ATTENDANCE_NOT_APPROVED",
      employees: [
        { id: "e1", code: "EMP-00001", name: "Sara", sheetStatus: "draft", net: null },
        { id: "e2", code: "EMP-00002", name: "Omar", sheetStatus: "missing", net: null },
      ],
      mappingKey: null,
      fixHref: "/attendance/monthly-sheets?period=2026-09",
    });
  });

  it("a negative net lists who and by how much", () => {
    const problem = payrollProblem(refusal(422, { code: "NEGATIVE_NET_PAY", employees: [{ employee_id: "e3", employee_code: "EMP-00003", net_pay: "-12.5000" }] }), "2026-09");

    expect(problem?.employees).toEqual([{ id: "e3", code: "EMP-00003", name: null, sheetStatus: null, net: -12.5 }]);
    expect(problem?.fixHref).toBeNull();
  });

  it("settings that are missing open their screen", () => {
    expect(payrollProblem(refusal(422, { code: "ACCOUNT_MAPPING_MISSING", mapping_key: "salaries_payable" }), "2026-09")).toMatchObject({
      mappingKey: "salaries_payable",
      fixHref: "/accounting/mappings",
    });
    expect(payrollProblem(refusal(422, { code: "STATUTORY_CONFIG_MISSING" }), "2026-09")?.fixHref).toBe("/settings/social-security");
    expect(payrollProblem(refusal(422, { code: "HEAD_OFFICE_NOT_FOUND" }), "2026-09")?.fixHref).toBe("/organization/branches");
    expect(payrollProblem(refusal(422, { code: "PERIOD_CLOSED" }), "2026-09")?.fixHref).toBe("/accounting/periods");
  });

  it("anything else stays a normal error message", () => {
    expect(payrollProblem(refusal(403, { code: "CANNOT_APPROVE_OWN_SUBMISSION" }), "2026-09")).toBeNull();
    expect(payrollProblem(new Error("boom"), "2026-09")).toBeNull();
  });
});
