import { describe, expect, it } from "vitest";

import { makeAccessProfile } from "@onsetway/access-control/testing";

import { selfServiceScope } from "./self-scope";

describe("selfServiceScope", () => {
  it("tenant access anywhere → tenant scope", () => {
    const profile = makeAccessProfile({ apps: ["pos"] });

    profile.applications[0].tenantAccess = true;

    expect(selfServiceScope(profile, "branch-a")).toEqual({ type: "tenant" });
  });

  it("branch-only user → their branch", () => {
    const profile = makeAccessProfile({ apps: ["pos"] });

    profile.applications[0].tenantAccess = false;
    profile.scopes.branches = [{ branchId: "branch-a", permissions: [] }];

    expect(selfServiceScope(profile, "branch-a")).toEqual({ type: "branch", branchId: "branch-a" });
  });

  it("branch not in the profile, or no branch yet → tenant", () => {
    const profile = makeAccessProfile({ apps: [] });

    expect(selfServiceScope(profile, "branch-x")).toEqual({ type: "tenant" });
    expect(selfServiceScope(profile, null)).toEqual({ type: "tenant" });
    expect(selfServiceScope(null, "branch-a")).toEqual({ type: "tenant" });
  });
});
