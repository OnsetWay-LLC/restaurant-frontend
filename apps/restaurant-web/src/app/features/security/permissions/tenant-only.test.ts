import { describe, expect, it } from "vitest";

import { grantsTenantOnly, isTenantOnlyCode } from "./tenant-only";

describe("head-office-only permissions", () => {
  it("accounting codes are head office only", () => {
    expect(isTenantOnlyCode("acc.journal-entry.view")).toBe(true);
    expect(isTenantOnlyCode("acc.period.approve")).toBe(true);
    expect(isTenantOnlyCode("inv.voucher.view")).toBe(false);
    expect(isTenantOnlyCode("hr.payroll.view")).toBe(false);
  });

  it("a role grants them only when allowed (a deny doesn't count)", () => {
    expect(grantsTenantOnly([{ code: "inv.item.view", effect: "allow" }, { code: "acc.trial-balance.view", effect: "allow" }])).toBe(true);
    expect(grantsTenantOnly([{ code: "acc.trial-balance.view", effect: "deny" }])).toBe(false);
    expect(grantsTenantOnly([])).toBe(false);
  });
});
