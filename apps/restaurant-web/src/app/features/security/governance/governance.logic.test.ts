import { describe, expect, it } from "vitest";

import { EMPTY_SOD, fieldNameProblem, filterMatrix, humanizeField, resourceKey, roleTotals, sodBody, sodCodeFromName, sodProblems, toConflicts, toFieldResources, type RoleMatrix } from "./governance-logic";

describe("field permissions", () => {
  it("reads resources as keys or objects", () => {
    expect(toFieldResources(["hr.employee"])).toEqual([{ key: "hr.employee", fields: [] }]);
    expect(toFieldResources({ items: [{ resource: "sec.user", fields: ["email", { name: "phone" }] }] })).toEqual([{ key: "sec.user", fields: ["email", "phone"] }]);
    expect(toFieldResources(null)).toEqual([]);
  });

  it("names fields and keys", () => {
    expect(resourceKey("hr.employee")).toBe("hr_employee");
    expect(humanizeField("bank_account.iban")).toBe("Bank account › Iban");
    expect(fieldNameProblem("")).toBe("fields.errors.fieldRequired");
    expect(fieldNameProblem("1abc")).toBe("fields.errors.fieldFormat");
    expect(fieldNameProblem("salary")).toBeNull();
  });
});

describe("separation of duties", () => {
  it("makes the code from the name", () => {
    expect(sodCodeFromName("Create & approve entries", "ab12cd")).toBe("CREATE_APPROVE_ENTRIES_AB12CD");
    expect(sodCodeFromName("قيد وموافقة", "ab12cd")).toBe("SOD_AB12CD");
  });

  it("checks each rule type", () => {
    expect(sodProblems(EMPTY_SOD)).toEqual({ name: "sod.errors.name", permissionA: "sod.errors.permission", permissionB: "sod.errors.permission" });
    expect(sodProblems({ ...EMPTY_SOD, name: "Rule", permissionA: "a.b.view", permissionB: "a.b.view" }).permissionB).toBe("sod.errors.samePermission");
    expect(sodProblems({ ...EMPTY_SOD, name: "Rule", ruleType: "same_document", actionA: "POST /a", actionB: "post /b" })).toEqual({ actionB: "sod.errors.action" });
    expect(sodProblems({ ...EMPTY_SOD, name: "Rule", ruleType: "same_document", actionA: "POST /a", actionB: "POST /a" })).toEqual({ actionB: "sod.errors.sameAction" });
  });

  it("sends only the fields of the type", () => {
    expect(sodBody({ ...EMPTY_SOD, name: " Rule ", permissionA: "a", permissionB: "b" }, "R_1")).toEqual({ code: "R_1", name: "Rule", rule_type: "permission_pair", mode: "block", permission_a: "a", permission_b: "b" });
    expect(sodBody({ ...EMPTY_SOD, name: "Rule", ruleType: "same_document", actionA: "POST /a ", actionB: "POST /b", mode: "warn" }, "R_2")).toEqual({ code: "R_2", name: "Rule", rule_type: "same_document", mode: "warn", action_a: "POST /a", action_b: "POST /b" });
  });

  it("reads conflicts in either shape", () => {
    expect(toConflicts([{ user: { id: "u1", full_name: "Aisha" }, rule_code: "JE", permission_a: "a", permission_b: "b" }])).toEqual([{ userId: "u1", userName: "Aisha", ruleCode: "JE", ruleName: null, permissionA: "a", permissionB: "b" }]);
  });
});

describe("role matrix", () => {
  const matrix: RoleMatrix = {
    roles: [{ code: "OWNER", name: "Owner" }, { code: "CASHIER", name: "Cashier" }],
    rows: [
      { permission: "sec.user.view", name: "View users", module: "SEC", grants: { OWNER: "allow", CASHIER: "deny" } },
      { permission: "pos.sale.create", name: "Sell", module: "POS", grants: { CASHIER: "allow" } },
    ],
  };

  it("filters and counts", () => {
    expect(filterMatrix(matrix, "POS", "").map((row) => row.permission)).toEqual(["pos.sale.create"]);
    expect(filterMatrix(matrix, undefined, "users").map((row) => row.permission)).toEqual(["sec.user.view"]);
    expect(roleTotals(matrix)).toEqual({ OWNER: { allow: 1, deny: 0 }, CASHIER: { allow: 1, deny: 1 } });
  });
});
