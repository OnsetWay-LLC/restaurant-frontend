import { describe, expect, it } from "vitest";

import { makeAccessProfile } from "../testing";

import { meetsRequirement } from "./permissions";

import { TENANT_SCOPE, resolveScopePermissions } from "./scope";

const profile = makeAccessProfile({
  tenant: ["org.restaurant.view", "!org.branch.create"],
  branches: {
    "branch-a": ["org.branch.view", "org.branch.update"],
  },
});

const codes = (permissions: readonly { code: string }[]) =>
  permissions.map((permission) => permission.code);

describe("resolveScopePermissions", () => {
  it("tenant → tenant permissions only", () => {
    expect(codes(resolveScopePermissions(profile, TENANT_SCOPE))).toEqual([
      "org.restaurant.view",
      "org.branch.create",
    ]);
  });

  it("branch → that branch as is, no tenant merge", () => {
    const permissions = resolveScopePermissions(profile, {
      type: "branch",
      branchId: "branch-a",
    });

    expect(codes(permissions)).toEqual([
      "org.branch.view",
      "org.branch.update",
    ]);

    expect(meetsRequirement(permissions, "org.restaurant.view")).toBe(false);
  });

  it("unknown branch → nothing", () => {
    expect(
      resolveScopePermissions(profile, { type: "branch", branchId: "nope" }),
    ).toEqual([]);
  });
});

describe("meetsRequirement", () => {
  const tenant = resolveScopePermissions(profile, TENANT_SCOPE);

  it("single code: allow only", () => {
    expect(meetsRequirement(tenant, "org.restaurant.view")).toBe(true);
    expect(meetsRequirement(tenant, "org.restaurant.update")).toBe(false);
  });

  it("deny is never allowed", () => {
    expect(meetsRequirement(tenant, "org.branch.create")).toBe(false);
  });

  it("list means any of", () => {
    expect(
      meetsRequirement(tenant, ["org.branch.create", "org.restaurant.view"]),
    ).toBe(true);

    expect(meetsRequirement(tenant, ["org.branch.create", "x.y"])).toBe(false);

    expect(meetsRequirement(tenant, [])).toBe(false);
  });
});
