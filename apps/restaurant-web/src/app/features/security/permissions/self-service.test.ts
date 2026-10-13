import { describe, expect, it } from "vitest";

import { isSelfServiceResource } from "./self-service";

describe("self-service permissions (HR Self-Service §1)", () => {
  it("knows the six resources an employee no longer needs for themselves", () => {
    for (const resource of ["att.check_in", "att.correction", "att.leave_request", "att.short_leave", "hr.shift_swap", "hr.advance"]) {
      expect(isSelfServiceResource(resource)).toBe(true);
    }
  });

  it("leaves the approvals and everything else alone", () => {
    expect(isSelfServiceResource("att.check_in_view")).toBe(false);
    expect(isSelfServiceResource("hr.payroll")).toBe(false);
    expect(isSelfServiceResource("acc.journal-entry")).toBe(false);
  });
});
