import { describe, expect, it } from "vitest";

import { grantsTenantOnly, isTenantOnlyCode, tenantOnlyGranted } from "./tenant-only";

describe("head-office-only permissions", () => {
  it("accounting codes are head office only", () => {
    expect(isTenantOnlyCode("acc.journal-entry.view")).toBe(true);
    expect(isTenantOnlyCode("acc.period.approve")).toBe(true);
    expect(isTenantOnlyCode("inv.voucher.view")).toBe(false);
    expect(isTenantOnlyCode("hr.payroll.view")).toBe(false);
  });

  it("the shared catalogues too: units, items, voucher types, inventory settings, reorder levels", () => {
    expect(isTenantOnlyCode("uom.category.view")).toBe(true);
    expect(isTenantOnlyCode("uom.unit.create")).toBe(true);
    expect(isTenantOnlyCode("inv.item.configure")).toBe(true);
    expect(isTenantOnlyCode("inv.voucher_type.manage")).toBe(true);
    expect(isTenantOnlyCode("inv.settings.configure")).toBe(true);
    expect(isTenantOnlyCode("inv.reorder_policy.configure")).toBe(true);
    // Branch work stays branch work.
    expect(isTenantOnlyCode("inv.warehouse.view")).toBe(false);
    expect(isTenantOnlyCode("inv.balance.view")).toBe(false);
    expect(isTenantOnlyCode("trf.transfer_request.create")).toBe(false);
    expect(
      tenantOnlyGranted([
        { code: "inv.item.configure", effect: "allow" },
        { code: "uom.unit.view", effect: "deny" },
        { code: "inv.voucher.view", effect: "allow" },
      ]),
    ).toEqual(["inv.item.configure"]);
  });

  it("a role grants them only when allowed (a deny doesn't count)", () => {
    expect(grantsTenantOnly([{ code: "inv.item.view", effect: "allow" }, { code: "acc.trial-balance.view", effect: "allow" }])).toBe(true);
    expect(grantsTenantOnly([{ code: "acc.trial-balance.view", effect: "deny" }])).toBe(false);
    expect(grantsTenantOnly([])).toBe(false);
  });
});
