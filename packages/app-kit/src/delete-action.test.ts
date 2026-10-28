import { describe, expect, it } from "vitest";

import { deleteBlockersOf, deleteOutcomeOf } from "./delete-action";

function httpError(status: number, data: Record<string, unknown> = {}) {
  return { isAxiosError: true, response: { status, data } };
}

describe("deleteOutcomeOf", () => {
  it("archived when the server kept it", () => {
    expect(deleteOutcomeOf({ archived: true })).toBe("archived");
  });

  it("deleted otherwise", () => {
    expect(deleteOutcomeOf({ deleted: true })).toBe("deleted");
    expect(deleteOutcomeOf(undefined)).toBe("deleted");
  });
});

describe("deleteBlockersOf", () => {
  it("lists only the non-zero counts", () => {
    expect(
      deleteBlockersOf(
        httpError(409, { code: "BRANCH_IN_USE", child_branches: 0, warehouses: 2, active_employees: 5 }),
      ),
    ).toEqual([
      { key: "warehouses", count: 2 },
      { key: "employees", count: 5 },
    ]);
  });

  it("role in use: users and inheriting roles", () => {
    expect(
      deleteBlockersOf(httpError(409, { code: "ROLE_IN_USE", active_assignments: 3, child_roles: 1 })),
    ).toEqual([
      { key: "assignments", count: 3 },
      { key: "childRoles", count: 1 },
    ]);
  });

  it("in use without counts still says so", () => {
    expect(deleteBlockersOf(httpError(409, { code: "DEPARTMENT_IN_USE" }))).toEqual([{ key: "inUse" }]);
  });

  it("stock left, with its quantity", () => {
    expect(deleteBlockersOf(httpError(409, { code: "LOCATION_HAS_STOCK", qty_on_hand: "12.5000" }))).toEqual([
      { key: "stockQty", values: { qty: "12.5" } },
    ]);
    expect(deleteBlockersOf(httpError(409, { code: "WAREHOUSE_HAS_STOCK" }))).toEqual([{ key: "stock" }]);
  });

  it("simple reasons", () => {
    expect(deleteBlockersOf(httpError(409, { code: "LAST_OWNER" }))).toEqual([{ key: "lastOwner" }]);
    expect(deleteBlockersOf(httpError(403, { code: "SEC_SELF_DELETE_DENIED" }))).toEqual([{ key: "self" }]);
    expect(deleteBlockersOf(httpError(409, { code: "HEAD_OFFICE_CANNOT_BE_DELETED" }))).toEqual([
      { key: "headOffice" },
    ]);
  });

  it("anything else is a normal error", () => {
    expect(deleteBlockersOf(httpError(500, { code: "INTERNAL" }))).toBeNull();
    expect(deleteBlockersOf(httpError(404))).toBeNull();
  });
});
