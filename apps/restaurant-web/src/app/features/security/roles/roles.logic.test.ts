import { describe, expect, it } from "vitest";

import {
  buildPermissionMatrix,
  appAccessState,
  matrixLabels,
  parsePermissionCode,
} from "../permissions/permission-model";

import type { Role } from "../users/users.types";

import {
  applyToDraft,
  applyWithViewRule,
  createRoleSchema,
  CREATE_ROLE_DEFAULTS,
  descendantIds,
  diffDraft,
  draftToPermissions,
  generateRoleCode,
  inheritedFromParents,
  isRoleEditable,
  ROLE_CODE_PATTERN,
  roleDetailsPatch,
  roleLabel,
  suggestedScope,
  suggestRoleCode,
  SYSTEM_ROLES,
  canCopyRole,
} from "./role-logic";

/*
 * Labels without i18n: return the default
 * (or the key's last part).
 */
const labels = matrixLabels((key, options) => options?.defaultValue ?? key);

const catalog = [
  { code: "app.pos.access", name: "Access POS", module: "APP", description: null },
  { code: "org.branch.view", name: "View Branches", module: "ORG", description: null },
  { code: "org.branch.create", name: "Create Branches", module: "ORG", description: null },
  { code: "inv.warehouse.view", name: "View Warehouses", module: "INV", description: null },
  { code: "inv.warehouse.freeze", name: "Freeze Warehouses", module: "INV", description: null },
  { code: "inv.warehouse_supply_link.view", name: "View links", module: "INV", description: null },
];

describe("parsePermissionCode", () => {
  it("reads area.thing.action", () => {
    expect(parsePermissionCode("org.branch.create")).toEqual({
      module: "ORG",
      resource: "org.branch",
      action: "create",
    });
    expect(parsePermissionCode("inv.warehouse_supply_link.view").resource).toBe(
      "inv.warehouse_supply_link",
    );
  });
});

describe("buildPermissionMatrix", () => {
  const values = new Map<string, "allow" | "deny">([
    ["org.branch.view", "allow"],
    ["inv.warehouse.freeze", "deny"],
    ["pos.sale.void", "allow"],
  ]);

  it("rows per thing, standard actions as columns, others as chips; apps left out", () => {
    const groups = buildPermissionMatrix({ catalog, values, labels });

    expect(groups.map((group) => group.key)).toEqual(["ORG", "INV", "POS"]);

    const branches = groups[0].rows[0];
    expect(branches.cells.view).toMatchObject({ id: "org.branch.view", state: "allow" });
    expect(branches.cells.create).toMatchObject({ state: "none" });
    expect(branches.cells.update).toBeUndefined();

    const warehouses = groups[1].rows.find((row) => row.key === "inv.warehouse");
    expect(warehouses?.extra).toEqual([
      expect.objectContaining({ id: "inv.warehouse.freeze", state: "deny", label: "Freeze" }),
    ]);

    expect(
      groups.flatMap((group) => group.rows).some((row) => row.key.startsWith("app")),
    ).toBe(false);
  });

  it("keeps codes the catalog doesn't know (pos.sale.void)", () => {
    const pos = buildPermissionMatrix({ catalog, values, labels }).find((g) => g.key === "POS");
    expect(pos?.rows[0].cells).toEqual({});
    expect(pos?.rows[0].extra[0]).toMatchObject({ id: "pos.sale.void", state: "allow" });
  });

  it("'granted only' hides rows with nothing given", () => {
    const groups = buildPermissionMatrix({ catalog, values, labels, onlyGranted: true });
    const rows = groups.flatMap((group) => group.rows.map((row) => row.key));

    expect(rows).toContain("org.branch");
    expect(rows).not.toContain("inv.warehouse_supply_link");
  });

  it("search matches the thing or the code", () => {
    const groups = buildPermissionMatrix({ catalog, values, labels, search: "supply" });
    expect(groups.flatMap((group) => group.rows.map((row) => row.key))).toEqual([
      "inv.warehouse_supply_link",
    ]);
  });

  it("marks inherited permissions", () => {
    const groups = buildPermissionMatrix({
      catalog,
      values: new Map(),
      inherited: new Map([["org.branch.create", "allow"]]),
      labels,
    });
    expect(groups[0].rows[0].cells.create).toMatchObject({ state: "none", inherited: "allow" });
  });
});

describe("appAccessState", () => {
  it("own > inherited > none", () => {
    expect(appAccessState("pos", new Map([["app.pos.access", "allow"]]))).toBe("allow");
    expect(appAccessState("pos", new Map(), new Map([["app.pos.access", "allow"]]))).toBe(
      "inherited",
    );
    expect(appAccessState("kds", new Map())).toBe("none");
  });
});

describe("role form", () => {
  it("suggests an UPPER_SNAKE code from the name", () => {
    expect(suggestRoleCode("POS Supervisor")).toBe("POS_SUPERVISOR");
    expect(suggestRoleCode("  Café  night-shift ")).toBe("CAFE_NIGHT_SHIFT");
    expect(suggestRoleCode("2nd cook")).toBe("ND_COOK");
    expect(suggestRoleCode("مشرف صالة")).toBe("");
  });

  it("needs a name only (no code field)", () => {
    expect(createRoleSchema.safeParse({ ...CREATE_ROLE_DEFAULTS, name: "" }).success).toBe(false);
    expect(
      createRoleSchema.safeParse({ ...CREATE_ROLE_DEFAULTS, name: "مشرف صالة" }).success,
    ).toBe(true);
  });
});

describe("generateRoleCode (hidden, always valid)", () => {
  it("English name → from the name", () => {
    expect(generateRoleCode("POS Supervisor")).toBe("POS_SUPERVISOR");
  });

  it("Arabic (or too short) name → ROLE_ + random", () => {
    expect(generateRoleCode("مشرف صالة")).toMatch(/^ROLE_[A-Z2-9]{6}$/);
    expect(generateRoleCode("A")).toMatch(/^ROLE_[A-Z2-9]{6}$/);
    expect(generateRoleCode("مشرف صالة")).not.toBe(generateRoleCode("مشرف صالة"));
  });

  it("taken code → random tail on the next attempt", () => {
    expect(generateRoleCode("Cashier", 1)).toMatch(/^CASHIER_[A-Z2-9]{4}$/);
  });

  it("always matches the code rules, even for a very long name", () => {
    for (const name of ["x".repeat(80) + " manager", "مدير", "Café night-shift", "2nd cook"]) {
      for (const attempt of [0, 1]) {
        expect(generateRoleCode(name, attempt)).toMatch(ROLE_CODE_PATTERN);
      }
    }
  });
});

describe("role draft", () => {
  const original = new Map<string, "allow" | "deny">([
    ["org.branch.view", "allow"],
    ["unknown.thing.view", "allow"],
  ]);

  it("applies, diffs and keeps unknown codes in the full set", () => {
    let draft = applyToDraft(original, ["org.branch.create", "app.pos.access"], "allow");
    draft = applyToDraft(draft, ["org.branch.view"], "deny");

    expect(diffDraft(original, draft)).toEqual({
      added: ["app.pos.access", "org.branch.create"],
      removed: [],
      changed: ["org.branch.view"],
      total: 3,
    });

    expect(draftToPermissions(draft)).toEqual([
      { code: "app.pos.access", effect: "allow" },
      { code: "org.branch.create", effect: "allow" },
      { code: "org.branch.view", effect: "deny" },
      { code: "unknown.thing.view", effect: "allow" },
    ]);
  });

  it("'none' removes", () => {
    const draft = applyToDraft(original, ["org.branch.view"], "none");
    expect(diffDraft(original, draft).removed).toEqual(["org.branch.view"]);
  });

  it("no change = nothing to save", () => {
    expect(diffDraft(original, new Map(original)).total).toBe(0);
  });
});

describe("every action needs its view", () => {
  const catalog = new Set(["trf.transfer_request.view", "trf.transfer_request.create", "trf.transfer_request.update", "app.pos.access"]);

  it("allowing an action allows its view", () => {
    const result = applyWithViewRule(new Map(), ["trf.transfer_request.create"], "allow", catalog);
    expect(result.draft.get("trf.transfer_request.view")).toBe("allow");
    expect(result.viewAdded).toEqual(["trf.transfer_request.view"]);
  });

  it("not when a parent role already gives the view, nor for codes without a view", () => {
    const inherited = new Map<string, "allow" | "deny">([["trf.transfer_request.view", "allow"]]);
    expect(applyWithViewRule(new Map(), ["trf.transfer_request.create"], "allow", catalog, inherited).viewAdded).toEqual([]);
    expect(applyWithViewRule(new Map(), ["app.pos.access"], "allow", catalog).viewAdded).toEqual([]);
  });

  it("taking the view away takes the row's allowed actions, keeps denies", () => {
    const draft = new Map<string, "allow" | "deny">([
      ["trf.transfer_request.view", "allow"],
      ["trf.transfer_request.create", "allow"],
      ["trf.transfer_request.update", "deny"],
    ]);
    const result = applyWithViewRule(draft, ["trf.transfer_request.view"], "none", catalog);
    expect([...result.draft]).toEqual([["trf.transfer_request.update", "deny"]]);
    expect(result.actionsRemoved).toEqual(["trf.transfer_request.create"]);
  });
});

function role(id: string, parentRoleId: string | null, permissions: Role["permissions"] = []): Role {
  return {
    id,
    code: id.toUpperCase(),
    name: id,
    description: null,
    isSystemRole: false,
    isActive: true,
    requiresMfa: false,
    parentRoleId,
    permissionCount: permissions.length,
    appCodes: [],
    permissions,
  };
}

describe("inheritance", () => {
  const roles = [
    role("waiter", null, [{ code: "pos.sale.create", effect: "allow" }]),
    role("supervisor", "waiter", [{ code: "pos.refund.approve", effect: "allow" }]),
    role("lead", "supervisor", [{ code: "pos.sale.create", effect: "deny" }]),
    role("other", null),
  ];

  it("walks the parent chain; deny wins", () => {
    expect(inheritedFromParents(roles[2], roles)).toEqual(
      new Map([
        ["pos.refund.approve", "allow"],
        ["pos.sale.create", "allow"],
      ]),
    );

    expect(
      inheritedFromParents({ id: "x", parentRoleId: "lead" }, roles).get("pos.sale.create"),
    ).toBe("deny");
  });

  it("stops on a loop", () => {
    const loop = [role("a", "b"), role("b", "a")];
    expect(() => inheritedFromParents(loop[0], loop)).not.toThrow();
  });

  it("descendants can't be picked as parent", () => {
    expect(descendantIds("waiter", roles)).toEqual(new Set(["supervisor", "lead"]));
    expect(descendantIds("other", roles).size).toBe(0);
  });
});

describe("isRoleEditable", () => {
  it("custom roles with sec.role.update only", () => {
    expect(isRoleEditable({ isSystemRole: false }, true)).toBe(true);
    expect(isRoleEditable({ isSystemRole: true }, true)).toBe(false);
    expect(isRoleEditable({ isSystemRole: false }, false)).toBe(false);
  });
});

describe("section names (owner_module)", () => {
  const texts: Record<string, string> = { "modules.HR": "Employees", "modules.ATT": "Attendance" };

  const named = matrixLabels((key, options) => texts[key] ?? options?.defaultValue ?? key);

  it("uses the section's own text when there is one", () => {
    expect(named.module("ATT", "att")).toBe("Attendance");
  });

  it("falls back to the code prefix (Backend sends HRM for hr.* codes)", () => {
    expect(named.module("HRM", "hr")).toBe("Employees");
  });

  it("never shows a raw code: unknown section → readable word", () => {
    expect(named.module("TEST", "test")).toBe("Test");
    expect(named.module("XYZ")).toBe("Xyz");
  });

  it("groups HRM codes under one translated section", () => {
    const groups = buildPermissionMatrix({
      catalog: [
        { code: "hr.employee.view", name: "View Employees", module: "HRM", description: null },
        { code: "hr.employee.create", name: "Create Employees", module: "HRM", description: null },
      ],
      values: new Map(),
      labels: named,
    });

    expect(groups.map((group) => group.label)).toEqual(["Employees"]);
  });

  it("HR and HRM from the Backend show as one section", () => {
    const groups = buildPermissionMatrix({
      catalog: [
        { code: "hr.salary.view", name: "View Salaries", module: "HR", description: null },
        { code: "hr.employee.view", name: "View Employees", module: "HRM", description: null },
      ],
      values: new Map(),
      labels: named,
    });

    expect(groups).toHaveLength(1);
    expect(groups[0].label).toBe("Employees");
    expect(groups[0].rows.map((row) => row.key).sort()).toEqual(["hr.employee", "hr.salary"]);
  });
});

describe("system roles (after-test contract §F)", () => {
  it("the 22 fixed roles, each with a usual scope", () => {
    // X2 §1: FINANCE_MANAGER merged into CFO
    expect(Object.keys(SYSTEM_ROLES)).toHaveLength(22);
    expect(Object.hasOwn(SYSTEM_ROLES, "FINANCE_MANAGER")).toBe(false);
    expect(canCopyRole({ code: "CFO" })).toBe(false);
    expect(canCopyRole({ code: "ACCOUNTANT" })).toBe(true);
    // Accounting v4.0 §2
    expect(suggestedScope({ code: "CFO", isSystemRole: true })).toBe("tenant");
    expect(suggestedScope({ code: "ACCOUNTANT", isSystemRole: true })).toBe("branch");
    expect(suggestedScope({ code: "OWNER", isSystemRole: true })).toBe("tenant");
    expect(suggestedScope({ code: "STOREKEEPER", isSystemRole: true })).toBe("branch");
    expect(suggestedScope({ code: "HR_MANAGER" })).toBe("tenant");
  });

  it("the owner's own roles keep their own name and get no suggestion", () => {
    expect(roleLabel({ code: "FLOOR_SUPERVISOR", name: "مشرف صالة", isSystemRole: false })).toBe("مشرف صالة");
    expect(suggestedScope({ code: "ACCOUNTANT", isSystemRole: false })).toBeNull();
  });

  it("a system role is always named (never blank)", () => {
    expect(roleLabel({ code: "CASHIER", name: "Cashier", isSystemRole: true })).not.toBe("");
  });
});

describe("roleDetailsPatch", () => {
  const role = { name: "Floor", description: null, requiresMfa: false };

  it("sends only what changed", () => {
    expect(roleDetailsPatch(role, { name: " Floor ", description: "", requiresMfa: false })).toEqual({});
    expect(roleDetailsPatch(role, { name: "Hall", description: "Evenings", requiresMfa: true })).toEqual({
      name: "Hall",
      description: "Evenings",
      requires_mfa: true,
    });
  });
});
