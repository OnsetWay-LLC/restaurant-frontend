import { describe, expect, it } from "vitest";

import {
  accountingScopeProblem,
  actorCanManageRole,
  cfoBlocksRole,
  cfoConflict,
  fixedScopeOf,
  isCfoActor,
} from "./assign-role";

describe("CFO is a role on its own", () => {
  it("blocks any other role for a CFO", () => {
    expect(cfoConflict("ACCOUNTANT", ["CFO"])).toBe("cfoHasOnlyCfo");
    expect(cfoBlocksRole("CASHIER", ["CFO"])).toBe(true);
  });

  it("blocks CFO for someone who already has another role", () => {
    expect(cfoConflict("CFO", ["CASHIER"])).toBe("cfoNeedsNoOtherRoles");
    expect(cfoBlocksRole("CFO", ["BRANCH_MANAGER", "CFO"])).toBe(true);
  });

  it("allows CFO alone, and other roles together", () => {
    expect(cfoConflict("CFO", [])).toBeNull();
    expect(cfoConflict("CFO", ["CFO"])).toBeNull();
    expect(cfoConflict("CASHIER", ["WAITER"])).toBeNull();
    expect(cfoConflict(null, ["CFO"])).toBeNull();
  });
});

describe("the CFO adds accountants (X2 §3)", () => {
  it("a CFO who isn't the owner manages the two accountant roles only", () => {
    expect(isCfoActor(["CFO"])).toBe(true);
    expect(isCfoActor(["CFO", "OWNER"])).toBe(false);
    expect(isCfoActor(["OWNER"])).toBe(false);
    expect(isCfoActor(undefined)).toBe(false);

    expect(actorCanManageRole("ACCOUNTANT", ["CFO"])).toBe(true);
    expect(actorCanManageRole("HQ_ACCOUNTANT", ["CFO"])).toBe(true);
    expect(actorCanManageRole("CASHIER", ["CFO"])).toBe(false);
    expect(actorCanManageRole("CFO", ["CFO"])).toBe(false);
    expect(actorCanManageRole("CASHIER", ["OWNER"])).toBe(true);
  });

  it("fixes the scope of the accounting roles", () => {
    expect(fixedScopeOf("ACCOUNTANT")).toBe("branch");
    expect(fixedScopeOf("HQ_ACCOUNTANT")).toBe("tenant");
    expect(fixedScopeOf("CASHIER")).toBeNull();
  });

  it("a branch accountant gets exactly one branch; the HQ accountant the whole restaurant", () => {
    expect(accountingScopeProblem("ACCOUNTANT", { scope: "branch", branchIds: ["b1"] })).toBeNull();
    expect(accountingScopeProblem("ACCOUNTANT", { scope: "branch", branchIds: ["b1", "b1"] })).toBeNull();
    expect(accountingScopeProblem("ACCOUNTANT", { scope: "branch", branchIds: ["b1", "b2"] })).toBe("accountantOneBranch");
    expect(accountingScopeProblem("ACCOUNTANT", { scope: "tenant", branchIds: [] })).toBe("accountantOneBranch");
    expect(accountingScopeProblem("HQ_ACCOUNTANT", { scope: "branch", branchIds: ["b1"] })).toBe("hqAccountantWholeRestaurant");
    expect(accountingScopeProblem("HQ_ACCOUNTANT", { scope: "tenant", branchIds: [] })).toBeNull();
    expect(accountingScopeProblem("CASHIER", { scope: "branch", branchIds: ["b1", "b2"] })).toBeNull();
  });
});
