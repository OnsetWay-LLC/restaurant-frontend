import { describe, expect, it } from "vitest";

import { assignRoleSchema, buildAssignRoleRequest } from "./assign-role";

import {
  buildUserPatch,
  CREATE_USER_DEFAULTS,
  createUserSchema,
  editUserSchema,
  suggestUsername,
  toCreateUserRequest,
} from "./user-form";

import { availableStatusActions, canDeleteUser, isLockedNow } from "./user-status";

import { mapUserDetail, mapUserListItem } from "./users.mappers";

describe("buildAssignRoleRequest", () => {
  it("tenant scope sends no scope_id at all", () => {
    expect(
      buildAssignRoleRequest({ roleId: "r1", scope: "tenant", branchIds: ["b1"] }),
    ).toEqual({ role_id: "r1", scope_type: "tenant" });
  });

  it("branch scope sends unique branch IDs", () => {
    expect(
      buildAssignRoleRequest({ roleId: "r1", scope: "branch", branchIds: ["b1", "b2", "b1"] }),
    ).toEqual({ role_id: "r1", scope_type: "branch", scope_id: ["b1", "b2"] });
  });
});

describe("assignRoleSchema", () => {
  it("requires a role", () => {
    const result = assignRoleSchema.safeParse({ roleId: "", scope: "tenant", branchIds: [] });
    expect(result.success).toBe(false);
  });

  it("branch scope needs at least one branch", () => {
    const result = assignRoleSchema.safeParse({ roleId: "r1", scope: "branch", branchIds: [] });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["branchIds"]);
  });

  it("tenant scope is valid without branches", () => {
    expect(
      assignRoleSchema.safeParse({ roleId: "r1", scope: "tenant", branchIds: [] }).success,
    ).toBe(true);
  });
});

describe("user status", () => {
  const now = new Date("2026-09-27T10:00:00Z");

  it("locked only while locked_until is in the future", () => {
    expect(isLockedNow({ lockedUntil: "2026-09-27T10:45:00Z" }, now)).toBe(true);
    expect(isLockedNow({ lockedUntil: "2026-09-27T09:00:00Z" }, now)).toBe(false);
    expect(isLockedNow({ lockedUntil: null }, now)).toBe(false);
  });

  it("allowed status actions (ending an account is Delete now)", () => {
    expect(availableStatusActions("active")).toEqual(["suspend"]);
    expect(availableStatusActions("suspended")).toEqual(["reactivate"]);
    expect(availableStatusActions("terminated")).toEqual([]);
  });

  it("delete: anyone but yourself, until already ended", () => {
    expect(canDeleteUser({ id: "u1", status: "active" }, "me")).toBe(true);
    expect(canDeleteUser({ id: "u1", status: "suspended" }, "me")).toBe(true);
    expect(canDeleteUser({ id: "me", status: "active" }, "me")).toBe(false);
    expect(canDeleteUser({ id: "u1", status: "terminated" }, "me")).toBe(false);
  });
});

describe("create user form (v1.2 §2)", () => {
  const valid = {
    ...CREATE_USER_DEFAULTS,
    fullName: "Cashier Two",
    username: "cashier2",
    email: "cashier2@onsetway.local",
    password: "Temp@12345",
  };

  it("accepts a valid user", () => {
    expect(createUserSchema.safeParse(valid).success).toBe(true);
  });

  it("accepts the limits: username 100, full name 200, upper-case username", () => {
    expect(
      createUserSchema.safeParse({
        ...valid,
        username: "A".repeat(100),
        fullName: "x".repeat(200),
      }).success,
    ).toBe(true);
  });

  it.each([
    ["fullName", ""],
    ["fullName", "x".repeat(201)],
    ["username", "ab"],
    ["username", "a".repeat(101)],
    ["username", "cashier two"],
    ["username", "كاشير"],
    ["email", ""],
    ["email", "not-an-email"],
    ["phone", "0".repeat(31)],
    ["password", ""],
    ["password", "temp@12345"],
    ["password", "Temp12345"],
    ["password", "Te@1"],
  ])("rejects bad %s (%s)", (field, value) => {
    expect(createUserSchema.safeParse({ ...valid, [field]: value }).success).toBe(false);
  });

  it("builds the body: trimmed, empty optional fields left out, no locale", () => {
    expect(
      toCreateUserRequest({
        ...valid,
        fullName: "  Cashier Two ",
        email: " cashier2@onsetway.local ",
      }),
    ).toEqual({
      username: "cashier2",
      full_name: "Cashier Two",
      email: "cashier2@onsetway.local",
      password: "Temp@12345",
    });

    expect(
      toCreateUserRequest({ ...valid, phone: "0790000002", defaultBranchId: "b1" }),
    ).toMatchObject({ phone: "0790000002", default_branch_id: "b1" });
  });

  it("suggests a username from a Latin name", () => {
    expect(suggestUsername("  Ahmad  Saleh ")).toBe("ahmad_saleh");
    expect(suggestUsername("Ahmad Mohammad Saleh")).toBe("ahmad_saleh");
    expect(suggestUsername("Rama")).toBe("rama");
    expect(suggestUsername("José Núñez")).toBe("jose_nunez");
    expect(suggestUsername("O'Brien Smith-Jones")).toBe("obrien_smithjones");
    expect(suggestUsername("أحمد صالح")).toBe("");
  });
});

describe("edit user form (v1.2 §3)", () => {
  const user = mapUserDetail({
    id: "u1",
    employee_id: null,
    username: "cashier2",
    email: "c@x.com",
    phone: null,
    full_name: "Cashier Two",
    status: "active",
    default_branch_id: "b1",
    locale_code: null,
    mfa_enabled: false,
    must_change_password: true,
    last_login_at: null,
    locked_until: null,
    deactivated_at: null,
    deactivated_reason: null,
    created_at: "2026-09-27T13:08:28Z",
    updated_at: null,
  });

  it("has only the name and the default branch", () => {
    expect(Object.keys(editUserSchema.shape).sort()).toEqual(["defaultBranchId", "fullName"]);
  });

  it("sends only what changed", () => {
    expect(buildUserPatch(user, { fullName: "Cashier Two", defaultBranchId: "b1" })).toEqual({});
    expect(buildUserPatch(user, { fullName: " Cashier 2 ", defaultBranchId: "b1" })).toEqual({
      full_name: "Cashier 2",
    });
    expect(buildUserPatch(user, { fullName: "Cashier Two", defaultBranchId: "b2" })).toEqual({
      default_branch_id: "b2",
    });
  });

  it("sends null to remove the default branch", () => {
    expect(buildUserPatch(user, { fullName: "Cashier Two", defaultBranchId: "" })).toEqual({
      default_branch_id: null,
    });
  });
});

describe("users mappers", () => {
  it("falls back to the username when there is no full name", () => {
    expect(
      mapUserListItem({
        id: "u1",
        username: "cashier1",
        email: null,
        phone: null,
        full_name: null,
        status: "active",
        default_branch_id: null,
        mfa_enabled: false,
        last_login_at: null,
        created_at: "2026-09-10T08:00:00Z",
        roles: ["CASHIER"],
      }),
    ).toMatchObject({ fullName: "cashier1", roleCodes: ["CASHIER"] });
  });

  it("maps the profile fields", () => {
    expect(
      mapUserDetail({
        id: "u1",
        employee_id: null,
        username: "cashier1",
        email: "c@x.com",
        phone: null,
        full_name: "Cashier User",
        status: "suspended",
        default_branch_id: "b1",
        locale_code: "ar",
        mfa_enabled: true,
        must_change_password: true,
        last_login_at: null,
        locked_until: null,
        deactivated_at: "2026-09-20T08:00:00Z",
        deactivated_reason: "Left",
        created_at: "2026-09-10T08:00:00Z",
        updated_at: null,
      }),
    ).toMatchObject({
      fullName: "Cashier User",
      mustChangePassword: true,
      deactivatedReason: "Left",
    });
  });
});

describe("email verification (v1.3)", () => {
  const base = {
    id: "u1",
    username: "cashier2",
    email: "c@x.com",
    phone: null,
    full_name: "Cashier Two",
    status: "active" as const,
    default_branch_id: null,
    mfa_enabled: false,
    last_login_at: null,
    created_at: "2026-09-28T09:00:00Z",
    roles: [],
  };

  it("null = pending, a date = verified", () => {
    expect(mapUserListItem({ ...base, email_verified_at: null })).toMatchObject({
      emailVerified: false,
      emailVerifiedAt: null,
    });
    expect(
      mapUserListItem({ ...base, email_verified_at: "2026-09-28T09:10:00Z" }),
    ).toMatchObject({ emailVerified: true, emailVerifiedAt: "2026-09-28T09:10:00Z" });
  });

  it("an older server without the field never shows 'pending'", () => {
    expect(mapUserListItem(base)).toMatchObject({ emailVerified: true });
  });
});
