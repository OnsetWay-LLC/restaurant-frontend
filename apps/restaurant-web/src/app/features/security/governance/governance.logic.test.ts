import { describe, expect, it } from "vitest";

import { EMPTY_SOD, accessAllowed, filterMatrix, findField, groupFields, humanizeField, resourceKey, roleTotals, ruleRequests, documentOfAction, sodBody, sodCodeFromName, sodProblems, sodRuleBroken, sodRuleName, toSodDocuments, type SodRule, toConflicts, toFieldResources, type FieldRule, type RoleMatrix } from "./governance-logic";

describe("field permissions — catalog (2026-11-15)", () => {
  const catalog = toFieldResources([
    {
      resource: "hr.employee",
      label_ar: "الموظف",
      label_en: "Employee",
      fields: [
        { field_name: "base_salary", label_ar: "الراتب الأساسي", label_en: "Basic salary", group: "financial", type: "money", sensitive: true, maskable: false },
        { field_name: "bank_iban", label_ar: "رقم الآيبان", label_en: "IBAN", group: "financial", type: "string", sensitive: true, maskable: true },
        { field_name: "birth_date", label_en: "Birth date", group: "personal", type: "date", sensitive: false, maskable: false },
        { field_name: "allowance_note", label_en: "Allowance note", group: "financial", type: "string", sensitive: false, maskable: true },
      ],
    },
    "sec.user",
  ]);

  it("reads the catalog with labels, types and maskable", () => {
    expect(catalog.map((entry) => entry.key)).toEqual(["hr.employee", "sec.user"]);
    expect(findField(catalog, "hr.employee", "bank_iban")).toMatchObject({ labelAr: "رقم الآيبان", type: "string", maskable: true, sensitive: true });
    expect(findField(catalog, "hr.employee", "salary")).toBeNull();
    expect(toFieldResources(null)).toEqual([]);
  });

  it("allows masked on text fields only", () => {
    const salary = findField(catalog, "hr.employee", "base_salary");
    const iban = findField(catalog, "hr.employee", "bank_iban");

    expect(accessAllowed("masked", [iban])).toBe(true);
    expect(accessAllowed("masked", [iban, salary])).toBe(false);
    expect(accessAllowed("hidden", [salary])).toBe(true);
  });

  it("groups fields, sensitive first", () => {
    const groups = groupFields(catalog[0].fields);

    expect(groups.map((group) => group.group)).toEqual(["financial", "personal"]);
    expect(groups[0].fields.map((field) => field.name)).toEqual(["base_salary", "bank_iban", "allowance_note"]);
  });

  it("one rule per field × role, skipping pairs that exist", () => {
    const existing = [{ id: "1", resource: "hr.employee", field_name: "base_salary", role_id: "r1", role_code: null, access: "hidden", note: null }] as FieldRule[];
    const { bodies, skipped } = ruleRequests("hr.employee", ["base_salary", "bank_iban"], ["r1", "r2"], "hidden", " ", existing);

    expect(skipped).toBe(1);
    expect(bodies).toHaveLength(3);
    expect(bodies[0]).toEqual({ resource: "hr.employee", field_name: "base_salary", role_id: "r2", access: "hidden" });
  });

  it("names unknown fields and keys", () => {
    expect(resourceKey("hr.employee")).toBe("hr_employee");
    expect(humanizeField("bank_account.iban")).toBe("Bank account › Iban");
  });
});

describe("separation of duties — step catalog (2026-11-15)", () => {
  const documents = toSodDocuments([
    {
      document: "accounting.journal_entry",
      label_ar: "قيد يومية",
      label_en: "Journal entry",
      actions: [
        { action: "POST /accounting/journal-entries/:id/actions/approve", stage: "approve", label_ar: "الموافقة على القيد" },
        { action: "POST /accounting/journal-entries", stage: "create", label_ar: "إنشاء القيد", label_en: "Create the entry" },
      ],
    },
    { document: "empty.doc", actions: [] },
  ]);

  it("reads documents with their steps in stage order", () => {
    expect(documents.map((doc) => doc.key)).toEqual(["accounting.journal_entry"]);
    expect(documents[0].actions.map((item) => item.stage)).toEqual(["create", "approve"]);
    expect(documentOfAction(documents, "POST /accounting/journal-entries/:id/actions/approve")?.document.labelAr).toBe("قيد يومية");
    expect(documentOfAction(documents, "POST /nope")).toBeNull();
  });

  it("names rules in the reader's language and flags broken ones", () => {
    const rule = { id: "1", code: "JE_CREATE_APPROVE", name: "Journal entry: creator cannot approve", description: null, rule_type: "same_document", permission_a: null, permission_b: null, action_a: null, action_b: null, mode: "block", is_active: false, name_ar: "قيد اليومية: من أنشأ القيد لا يوافق عليه", name_en: null } as SodRule;

    expect(sodRuleName(rule, "ar")).toBe("قيد اليومية: من أنشأ القيد لا يوافق عليه");
    expect(sodRuleName({ ...rule, name_ar: null }, "ar")).toBe("Journal entry: creator cannot approve");
    expect(sodRuleBroken(rule)).toBeNull();
    expect(sodRuleBroken({ ...rule, actions_known: false })).toBe("actions");
    expect(sodRuleBroken({ ...rule, permissions_known: false })).toBe("permissions");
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
    expect(sodProblems({ ...EMPTY_SOD, name: "Rule", ruleType: "same_document" })).toEqual({ actionA: "sod.errors.actionRequired", actionB: "sod.errors.actionRequired" });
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
