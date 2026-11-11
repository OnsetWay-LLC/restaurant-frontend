import { describe, expect, it } from "vitest";

import { cfoBlocksRole, cfoConflict } from "./assign-role";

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
